const licenseRepo = require('./license.repository');
const licenseBetRepo = require('./licenseBet.repository');
const operatorRepo = require('../operator/operator.repository');
const safezoneService = require('../world/safezone.service');
const licenseService = require('./license.service');
const { formatCurrency } = require('../../utils/currency.util');
const { t } = require('../../utils/language.util');

const BETTING_LOCK_THRESHOLD = 70; // Khóa kèo sớm ở 70% chống xả kho phút chót
const MIN_ACTIVE_RACERS = 2; // Phải có ít nhất 2 người đang đua mới mở kèo
const MIN_BET_AMOUNT = 10; // Tối thiểu 10 Đồng
const MAX_BET_PER_ROUND = 204800; // Trần 50 Vàng (204,800 Đồng) / người / kỳ
const BET_COOLDOWN_MS = 15000; // Cooldown 15s giữa 2 lần đặt trên cùng 1 mặt hàng
const MAX_PAYOUT_MULTIPLIER = 5; // Trần ăn tối đa x5.0 vốn (phần vượt trần bị tiêu hủy)
const NO_WINNER_REFUND_RATE = 0.95; // Hoàn 95% (đốt 5% phí vận hành) nếu không ai đoán trúng
const SETTLEMENT_GRACE_MS = 6000;
const WORKER_INTERVAL_MS = 15000;

const FALLBACK_MESSAGES = {
  BET_SELF_NOT_ALLOWED: {
    vi: 'Không thể tự đặt cược cho chính mình để tránh thao túng tiến độ.',
    en: 'Self-betting is prohibited to prevent race manipulation.',
  },
  BET_INSUFFICIENT_RACERS: {
    vi: 'Mặt hàng cần có ít nhất 2 người chơi đang góp vốn để mở kèo dự đoán.',
    en: 'At least 2 active racers are required to open a betting pool.',
  },
  BET_OPPOSITE_SIDE_LOCKED: {
    vi: 'Bạn đã đặt cược cho một ứng viên khác trong kỳ này. Không thể đặt chéo 2 cửa.',
    en: 'You already backed another candidate in this round. Cross-side hedging is locked.',
  },
  BET_MAX_CAP_EXCEEDED: {
    vi: 'Vượt quá hạn mức cược tối đa 50 Vàng (204,800 Đồng) cho mỗi người trong một kỳ.',
    en: 'Exceeds maximum stake cap of 50 Gold (204,800 Copper) per player per round.',
  },
  BET_COOLDOWN_ACTIVE: {
    vi: 'Vui lòng chờ 15 giây giữa các lần đặt cược trên cùng một giấy phép.',
    en: 'Please wait 15 seconds between bets on the same license pool.',
  },
};

const createHttpError = (statusCode, messageKey, lang = 'vi') => {
  const translated = t(messageKey, lang);
  const fallback = FALLBACK_MESSAGES[messageKey]?.[lang] || FALLBACK_MESSAGES[messageKey]?.vi;
  const finalMessage =
    translated && translated !== messageKey ? translated : fallback || messageKey;

  const err = new Error(finalMessage);
  err.statusCode = statusCode;
  err.messageKey = messageKey;
  return err;
};

const formatCurrencyText = (amount) => {
  const res = formatCurrency(amount);
  return typeof res === 'string' ? res : res?.formatted || `${amount} Đồng`;
};

function calculateProgressiveTaxRate(totalPool) {
  const pool = Number(totalPool || 0);
  if (pool >= 204800) return 0.12; // >= 50 Vàng: tiêu hủy 12%
  if (pool >= 40960) return 0.08; // 10V -> <50V: tiêu hủy 8%
  return 0.05; // < 10 Vàng: tiêu hủy 5%
}

class LicenseBetService {
  constructor() {
    this.workerTimer = null;
    this.isSettling = false;
  }

  // ==========================================
  // BƯỚC 1: ĐẶT CƯỢC TỪ WEB (CÓ CHỐT CHẶN CHỐNG GIAN LẬN)
  // ==========================================
  async placeBet({ bettorUuid, bettorUsername, itemId, candidateUuid, amount, lang = 'vi' }) {
    const numericAmount = Math.floor(Number(amount));
    if (!Number.isFinite(numericAmount) || numericAmount < MIN_BET_AMOUNT) {
      throw createHttpError(400, 'BET_INVALID_AMOUNT', lang);
    }

    if (!candidateUuid || typeof candidateUuid !== 'string') {
      throw createHttpError(400, 'BET_INVALID_CANDIDATE', lang);
    }

    // Chặn tự đặt cược cho chính mình
    if (bettorUuid === candidateUuid) {
      throw createHttpError(400, 'BET_SELF_NOT_ALLOWED', lang);
    }

    // Chặn spam tạo nhiều phiếu khi giao dịch trước chưa được server MC trừ tiền xong
    const hasPending = await licenseBetRepo.hasPendingDebitBet(bettorUuid);
    if (hasPending) {
      throw createHttpError(429, 'BET_PENDING_IN_PROGRESS', lang);
    }

    // 1. Kiểm tra mặt hàng có đang chờ chốt kèo vừa hoàn thành không
    const hasPendingWinner = await licenseBetRepo.hasUnsettledHistoryForItem(itemId);
    if (hasPendingWinner) {
      throw createHttpError(400, 'BET_LOCKED_THRESHOLD', lang);
    }

    // 2. Kiểm tra lịch sử cược của người chơi trong kỳ hiện tại (cooldown, đánh 2 đầu, trần 50V)
    const bettorSummary = await licenseBetRepo.getBettorActiveRoundSummary(itemId, bettorUuid);

    if (
      bettorSummary.lastBetAt &&
      Date.now() - bettorSummary.lastBetAt.getTime() < BET_COOLDOWN_MS
    ) {
      throw createHttpError(429, 'BET_COOLDOWN_ACTIVE', lang);
    }

    if (
      bettorSummary.candidateUuids.length > 0 &&
      !bettorSummary.candidateUuids.includes(candidateUuid)
    ) {
      throw createHttpError(400, 'BET_OPPOSITE_SIDE_LOCKED', lang);
    }

    if (bettorSummary.totalStaked + numericAmount > MAX_BET_PER_ROUND) {
      throw createHttpError(400, 'BET_MAX_CAP_EXCEEDED', lang);
    }

    // 3. Lấy dữ liệu quỹ đầu tư hiện tại của mặt hàng
    const doc = await licenseRepo.findByItemId(itemId);
    if (!doc) {
      throw createHttpError(404, 'NOT_FOUND', lang);
    }

    const baseTargetAmount = Number(doc.target_amount ?? 1000);
    const contributorsObj =
      doc.contributors && typeof doc.contributors === 'object' ? doc.contributors : {};

    const activeRacers = [];
    for (const [uuid, rawEntry] of Object.entries(contributorsObj)) {
      const { current, target, completed } = licenseService.parsePlayerProgress(
        rawEntry,
        baseTargetAmount
      );
      if (current > 0) {
        const progressPercent =
          target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 100;
        activeRacers.push({ uuid, current, target, completed, progressPercent });
      }
    }

    if (activeRacers.length === 0) {
      throw createHttpError(400, 'BET_NO_ACTIVE_RACERS', lang);
    }

    if (activeRacers.length < MIN_ACTIVE_RACERS) {
      throw createHttpError(400, 'BET_INSUFFICIENT_RACERS', lang);
    }

    // 4. Khóa kèo nếu người dẫn đầu đã đạt >= 70%
    const leaderProgressPercent = Math.max(...activeRacers.map((r) => r.progressPercent));
    if (leaderProgressPercent >= BETTING_LOCK_THRESHOLD) {
      throw createHttpError(400, 'BET_LOCKED_THRESHOLD', lang);
    }

    // 5. Ứng viên được đặt cược phải đang thực sự góp vốn (> 0) ở mặt hàng này
    const candidateRacer = activeRacers.find((r) => r.uuid === candidateUuid);
    if (!candidateRacer) {
      throw createHttpError(400, 'BET_INVALID_CANDIDATE', lang);
    }

    const usernameMap = await operatorRepo.buildUsernameMap([bettorUuid, candidateUuid]);
    const resolvedBettorName = usernameMap.get(bettorUuid) || bettorUsername || 'Unknown';
    const resolvedCandidateName = usernameMap.get(candidateUuid) || 'Unknown';
    const displayName = doc.display_name || safezoneService.formatMinecraftName(itemId);

    // 6. Tạo phiếu cược PENDING_DEBIT + đẩy lệnh trừ tiền LICENSE_BET_DEBIT sang plugin
    const createdBet = await licenseBetRepo.createBetWithDebitAction(
      {
        bettorUuid,
        bettorUsername: resolvedBettorName,
        itemId,
        itemDisplayName: displayName,
        candidateUuid,
        candidateUsername: resolvedCandidateName,
        amount: numericAmount,
        baselineCompleted: candidateRacer.completed,
        snapshotProgressPercent: candidateRacer.progressPercent,
      },
      {
        targetUsername: resolvedBettorName,
        reason: `Đặt cược ${numericAmount} Đồng vào ${resolvedCandidateName} (${itemId})`,
      }
    );

    return {
      betId: String(createdBet._id),
      itemId,
      itemDisplayName: displayName,
      candidateUuid,
      candidateUsername: resolvedCandidateName,
      amount: numericAmount,
      formattedAmount: formatCurrency(numericAmount),
      status: createdBet.status,
      createdAt: createdBet.createdAt,
    };
  }

  // ==========================================
  // XEM TỶ LỆ & TỔNG QUỸ CƯỢC CỦA 1 MẶT HÀNG
  // ==========================================
  async getItemBettingPool(itemId, lang = 'vi') {
    const doc = await licenseRepo.findByItemId(itemId);
    if (!doc) {
      throw createHttpError(404, 'NOT_FOUND', lang);
    }

    const baseTargetAmount = Number(doc.target_amount ?? 1000);
    const contributorsObj =
      doc.contributors && typeof doc.contributors === 'object' ? doc.contributors : {};

    const racers = Object.entries(contributorsObj)
      .map(([uuid, rawEntry]) => {
        const { current, target, completed } = licenseService.parsePlayerProgress(
          rawEntry,
          baseTargetAmount
        );
        const progressPercent =
          target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 100;
        return { uuid, current, target, completed, progressPercent };
      })
      .filter((r) => r.current > 0)
      .sort((a, b) => b.progressPercent - a.progressPercent || b.current - a.current);

    const [usernameMap, { totalPool, byCandidate }, hasPendingWinner] = await Promise.all([
      operatorRepo.buildUsernameMap(racers.map((r) => r.uuid)),
      licenseBetRepo.getConfirmedPoolBreakdown(itemId),
      licenseBetRepo.hasUnsettledHistoryForItem(itemId),
    ]);

    const leaderProgressPercent = racers.length > 0 ? racers[0].progressPercent : 0;
    const isBettingOpen =
      !hasPendingWinner &&
      racers.length >= MIN_ACTIVE_RACERS &&
      leaderProgressPercent < BETTING_LOCK_THRESHOLD;

    const currentTaxRate = calculateProgressiveTaxRate(totalPool);

    const candidates = racers.map((r) => {
      const poolInfo = byCandidate.get(r.uuid) || { totalAmount: 0, ticketCount: 0 };
      const losePool = Math.max(0, totalPool - poolInfo.totalAmount);
      const rawMultiplier =
        poolInfo.totalAmount > 0
          ? 1 + (losePool * (1 - currentTaxRate)) / poolInfo.totalAmount
          : null;
      const estimatedMultiplier =
        rawMultiplier !== null
          ? Math.min(MAX_PAYOUT_MULTIPLIER, Math.round(rawMultiplier * 100) / 100)
          : null;

      return {
        candidateUuid: r.uuid,
        candidateUsername: usernameMap.get(r.uuid) || 'Unknown',
        currentAmount: r.current,
        targetAmount: r.target,
        progressPercent: r.progressPercent,
        completedCount: r.completed,
        poolStaked: poolInfo.totalAmount,
        ticketCount: poolInfo.ticketCount,
        estimatedMultiplier,
        isMultiplierCapped: rawMultiplier !== null && rawMultiplier > MAX_PAYOUT_MULTIPLIER,
      };
    });

    return {
      itemId,
      displayName: doc.display_name || safezoneService.formatMinecraftName(itemId),
      isBettingOpen,
      minActiveRacers: MIN_ACTIVE_RACERS,
      lockThresholdPercent: BETTING_LOCK_THRESHOLD,
      maxBetPerRound: MAX_BET_PER_ROUND,
      maxPayoutMultiplier: MAX_PAYOUT_MULTIPLIER,
      noWinnerRefundPercent: Math.round(NO_WINNER_REFUND_RATE * 100),
      leaderProgressPercent,
      houseTaxPercent: Math.round(currentTaxRate * 100),
      totalPool,
      formattedTotalPool: formatCurrency(totalPool),
      candidates,
    };
  }

  // ==========================================
  // BƯỚC 2 & 3: WORKER 15S CHỐT KÈO, ÁP TRẦN & TIÊU HỦY TIỀN LẠM PHÁT
  // ==========================================
  startSettlementWorker() {
    if (this.workerTimer) return;
    this.workerTimer = setInterval(() => {
      this.processPendingSettlements().catch((err) => {
        console.error('[LicenseBetWorker] Lỗi chu kỳ chốt kèo:', err.message);
      });
    }, WORKER_INTERVAL_MS);
    console.log('[LicenseBetWorker] Đã kích hoạt worker chốt kèo Giấy Phép (chu kỳ 15s).');
  }

  stopSettlementWorker() {
    if (this.workerTimer) {
      clearInterval(this.workerTimer);
      this.workerTimer = null;
    }
  }

  async processPendingSettlements() {
    if (this.isSettling) return { processedCount: 0, skipped: true };
    this.isSettling = true;

    try {
      const unsettledHistories = await licenseBetRepo.findUnsettledHistories();
      const now = Date.now();
      let processedCount = 0;

      for (const history of unsettledHistories) {
        const completedAtMs = Number(history.completed_at || 0);
        if (completedAtMs > 0 && now - completedAtMs < SETTLEMENT_GRACE_MS) {
          continue;
        }

        await this.settleSingleHistory(history);
        processedCount += 1;
      }

      return { processedCount };
    } finally {
      this.isSettling = false;
    }
  }

  async settleSingleHistory(history) {
    const itemId = history.item_id;
    const winnerUuid = history.winner_uuid;
    const winnerName = history.winner_name || 'Unknown';
    const completedAtDate = history.completed_at
      ? new Date(Number(history.completed_at))
      : new Date();
    const licenseDoc = await licenseRepo.findByItemId(itemId);
    const displayName = licenseDoc?.display_name || safezoneService.formatMinecraftName(itemId);

    const allConfirmed = await licenseBetRepo.findConfirmedBetsByItem(itemId);
    const eligibleBets = [];
    const lateBets = [];

    for (const bet of allConfirmed) {
      if (!bet.createdAt || new Date(bet.createdAt) <= completedAtDate) {
        eligibleBets.push(bet);
      } else {
        lateBets.push(bet);
      }
    }

    const payoutActions = [];

    // Hoàn 100% các phiếu đặt trễ sau giây người dẫn đầu cán đích 100%
    for (const lateBet of lateBets) {
      const refund = Number(lateBet.amount || 0);
      await licenseBetRepo.markBetSettled(lateBet._id, {
        status: 'REFUNDED',
        payoutAmount: refund,
        burnedAmount: 0,
        winnerUuid,
        winnerName,
      });

      payoutActions.push({
        betId: String(lateBet._id),
        targetUuid: lateBet.bettorUuid,
        targetUsername: lateBet.bettorUsername,
        amount: refund,
        itemId,
        reason: `Hoàn cược đặt trễ sau giờ chốt kèo ${itemId}`,
        message: `§e[Dự Đoán] §fKèo §a${displayName} §fđã kết thúc trước khi phiếu khớp lệnh. Hoàn 100%: §e${formatCurrencyText(refund)}§f.`,
      });
    }

    if (eligibleBets.length === 0) {
      await licenseBetRepo.enqueuePayoutActions(payoutActions);
      await licenseBetRepo.markHistorySettled(history._id);
      return;
    }

    const totalPool = eligibleBets.reduce((sum, b) => sum + Number(b.amount || 0), 0);
    const winningBets = eligibleBets.filter((b) => b.candidateUuid === winnerUuid);
    const losingBets = eligibleBets.filter((b) => b.candidateUuid !== winnerUuid);

    // Trường hợp A: Không ai đặt cược trúng người về nhất -> Hoàn 95%, tiêu hủy 5% phí vận hành
    if (winningBets.length === 0) {
      const refundByBettor = new Map();

      for (const bet of eligibleBets) {
        const stake = Number(bet.amount || 0);
        const refund = Math.floor(stake * NO_WINNER_REFUND_RATE);
        const burned = Math.max(0, stake - refund);

        await licenseBetRepo.markBetSettled(bet._id, {
          status: 'REFUNDED',
          payoutAmount: refund,
          burnedAmount: burned,
          winnerUuid,
          winnerName,
        });

        const existing = refundByBettor.get(bet.bettorUuid);
        if (existing) {
          existing.amount += refund;
          existing.ticketCount += 1;
        } else {
          refundByBettor.set(bet.bettorUuid, {
            betId: String(bet._id),
            targetUuid: bet.bettorUuid,
            targetUsername: bet.bettorUsername,
            amount: refund,
            ticketCount: 1,
          });
        }
      }

      for (const entry of refundByBettor.values()) {
        const ticketNote = entry.ticketCount > 1 ? ` (${entry.ticketCount} phiếu)` : '';
        payoutActions.push({
          betId: entry.betId,
          targetUuid: entry.targetUuid,
          targetUsername: entry.targetUsername,
          amount: entry.amount,
          itemId,
          reason: `Hoàn 95% cược kèo ${itemId}${ticketNote} (không có người đoán trúng ${winnerName})`,
          message: `§e[Dự Đoán] §fKhông ai đoán trúng §b${winnerName} §fở kèo §a${displayName}§f. Hoàn 95% cược (5% phí sàn): §e${formatCurrencyText(entry.amount)}§f${ticketNote}!`,
        });
      }
    }
    // Trường hợp B: Có người đoán trúng -> Chia quỹ Parimutuel (thuế lũy tiến + trần x5.0, phần dư tiêu hủy)
    else {
      const taxRate = calculateProgressiveTaxRate(totalPool);
      const totalWinStake = winningBets.reduce((sum, b) => sum + Number(b.amount || 0), 0);
      const totalLoseStake = losingBets.reduce((sum, b) => sum + Number(b.amount || 0), 0);
      const distributableLosePool = Math.floor(totalLoseStake * (1 - taxRate));
      const payoutByBettor = new Map();

      for (const bet of winningBets) {
        const stake = Number(bet.amount || 0);
        const rawProfit =
          totalWinStake > 0 ? Math.floor((stake / totalWinStake) * distributableLosePool) : 0;
        const maxProfit = stake * (MAX_PAYOUT_MULTIPLIER - 1);
        const actualProfit = Math.min(rawProfit, maxProfit);
        const burnedExcess = Math.max(0, rawProfit - actualProfit);
        const payout = stake + actualProfit;

        await licenseBetRepo.markBetSettled(bet._id, {
          status: 'WON',
          payoutAmount: payout,
          burnedAmount: burnedExcess,
          winnerUuid,
          winnerName,
        });

        const existing = payoutByBettor.get(bet.bettorUuid);
        if (existing) {
          existing.amount += payout;
          existing.ticketCount += 1;
        } else {
          payoutByBettor.set(bet.bettorUuid, {
            betId: String(bet._id),
            targetUuid: bet.bettorUuid,
            targetUsername: bet.bettorUsername,
            amount: payout,
            ticketCount: 1,
          });
        }
      }

      for (const entry of payoutByBettor.values()) {
        const ticketNote = entry.ticketCount > 1 ? ` (${entry.ticketCount} phiếu)` : '';
        payoutActions.push({
          betId: entry.betId,
          targetUuid: entry.targetUuid,
          targetUsername: entry.targetUsername,
          amount: entry.amount,
          itemId,
          reason: `Trả thưởng thắng cược ${itemId}${ticketNote} (Winner: ${winnerName})`,
          message: `§a§l[Thắng Cược] §fChúc mừng! §b${winnerName} §fđã về nhất kèo §e${displayName}§f. Bạn nhận được §6${formatCurrencyText(entry.amount)}§f${ticketNote}!`,
        });
      }

      for (const bet of losingBets) {
        await licenseBetRepo.markBetSettled(bet._id, {
          status: 'LOST',
          payoutAmount: 0,
          burnedAmount: 0,
          winnerUuid,
          winnerName,
        });
      }
    }

    await licenseBetRepo.enqueuePayoutActions(payoutActions);
    await licenseBetRepo.markHistorySettled(history._id);
  }

  // ==========================================
  // LỊCH SỬ CƯỢC CÁ NHÂN & ADMIN
  // ==========================================
  async getMyBets(bettorUuid, { page = 1, limit = 20 } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const { items, totalItems } = await licenseBetRepo.findBetsByBettor(bettorUuid, {
      page: safePage,
      limit: safeLimit,
    });

    return {
      items: items.map((b) => ({
        betId: String(b._id),
        itemId: b.itemId,
        itemDisplayName: b.itemDisplayName || safezoneService.formatMinecraftName(b.itemId),
        candidateUuid: b.candidateUuid,
        candidateUsername: b.candidateUsername,
        amount: b.amount,
        formattedAmount: formatCurrency(b.amount),
        status: b.status,
        payoutAmount: b.payoutAmount || 0,
        formattedPayoutAmount: formatCurrency(b.payoutAmount || 0),
        burnedAmount: b.burnedAmount || 0,
        winnerName: b.winnerName || null,
        failReason: b.failReason || null,
        createdAt: b.createdAt,
        settledAt: b.settledAt || null,
      })),
      pagination: {
        page: safePage,
        limit: safeLimit,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / safeLimit)),
      },
    };
  }

  async getAllBetsAdmin({ status, itemId, page = 1, limit = 20 } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const { items, totalItems } = await licenseBetRepo.findAllBetsAdmin({
      status,
      itemId,
      page: safePage,
      limit: safeLimit,
    });

    return {
      items: items.map((b) => ({
        betId: String(b._id),
        bettorUuid: b.bettorUuid,
        bettorUsername: b.bettorUsername,
        itemId: b.itemId,
        itemDisplayName: b.itemDisplayName || safezoneService.formatMinecraftName(b.itemId),
        candidateUuid: b.candidateUuid,
        candidateUsername: b.candidateUsername,
        amount: b.amount,
        status: b.status,
        payoutAmount: b.payoutAmount || 0,
        burnedAmount: b.burnedAmount || 0,
        winnerUsername: b.winnerName || null,
        failReason: b.failReason || null,
        createdAt: b.createdAt,
        settledAt: b.settledAt || null,
      })),
      pagination: {
        page: safePage,
        limit: safeLimit,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / safeLimit)),
      },
    };
  }
}

module.exports = new LicenseBetService();