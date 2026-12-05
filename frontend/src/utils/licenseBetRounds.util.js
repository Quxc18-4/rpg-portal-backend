const ACTIVE_STATUSES = new Set(['CONFIRMED', 'PENDING_DEBIT']);
const SETTLED_STATUSES = new Set(['WON', 'LOST', 'REFUNDED']);
const SETTLEMENT_BATCH_WINDOW_MS = 60 * 1000; // Cùng 1 đợt settleSingleHistory chạy trong vài ms

export function partitionLicenseBetRounds(tickets = []) {
  const list = Array.isArray(tickets) ? tickets : [];

  const activeTickets = [];
  const settledTickets = [];
  const failedTickets = [];

  for (const tk of list) {
    const st = String(tk.status || '').toUpperCase();
    if (ACTIVE_STATUSES.has(st)) {
      activeTickets.push(tk);
    } else if (SETTLED_STATUSES.has(st)) {
      settledTickets.push(tk);
    } else {
      failedTickets.push(tk);
    }
  }

  // Gom các phiếu đã chốt (WON / LOST / REFUNDED) thành từng gói kỳ theo (winnerUsername + settledAt)
  const settledSortedAsc = [...settledTickets].sort((a, b) => {
    const tA = Date.parse(a.settledAt || a.createdAt || 0);
    const tB = Date.parse(b.settledAt || b.createdAt || 0);
    return tA - tB;
  });

  const chronologicalBatches = [];
  for (const tk of settledSortedAsc) {
    const winner = tk.winnerUsername || 'Unknown';
    const settledMs = Date.parse(tk.settledAt || tk.createdAt || 0);

    const existingBatch = chronologicalBatches.find(
      (b) =>
        b.winnerUsername === winner &&
        Math.abs(b.settledMs - settledMs) <= SETTLEMENT_BATCH_WINDOW_MS
    );

    if (existingBatch) {
      existingBatch.tickets.push(tk);
      if (settledMs > existingBatch.settledMs) {
        existingBatch.settledMs = settledMs;
        existingBatch.settledAt = tk.settledAt || existingBatch.settledAt;
      }
    } else {
      chronologicalBatches.push({
        winnerUsername: winner,
        settledAt: tk.settledAt || tk.createdAt || null,
        settledMs,
        tickets: [tk],
      });
    }
  }

  const latestSettledMs =
    chronologicalBatches.length > 0
      ? chronologicalBatches[chronologicalBatches.length - 1].settledMs
      : 0;

  // Phân luồng phiếu FAILED: nếu tạo sau lần chốt cuối -> thuộc phiên hiện tại; ngược lại -> gắn vào kỳ đã chốt tương ứng
  for (const fTk of failedTickets) {
    const createdMs = Date.parse(fTk.createdAt || 0);
    if (latestSettledMs === 0 || createdMs > latestSettledMs) {
      activeTickets.push(fTk);
    } else {
      const ownerBatch =
        chronologicalBatches.find((b) => createdMs <= b.settledMs) ||
        chronologicalBatches[chronologicalBatches.length - 1];
      if (ownerBatch) {
        ownerBatch.tickets.push(fTk);
      } else {
        activeTickets.push(fTk);
      }
    }
  }

  // Đánh số thứ tự kỳ (Kỳ #1 cũ nhất -> Kỳ #N mới nhất) và tính tổng quỹ từng kỳ đã đóng gói
  const archivedRounds = chronologicalBatches
    .map((batch, index) => {
      const validStake = batch.tickets.reduce((sum, t) => {
        const st = String(t.status || '').toUpperCase();
        return SETTLED_STATUSES.has(st) ? sum + Number(t.amount || 0) : sum;
      }, 0);
      const totalPayout = batch.tickets.reduce(
        (sum, t) => sum + Number(t.payoutAmount || 0),
        0
      );

      return {
        roundKey: `ROUND_${index + 1}`,
        roundNumber: index + 1,
        winnerUsername: batch.winnerUsername,
        settledAt: batch.settledAt,
        settledMs: batch.settledMs,
        validStake,
        totalPayout,
        tickets: batch.tickets.sort(
          (a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0)
        ),
      };
    })
    .reverse(); // Đưa kỳ mới chốt gần nhất lên đầu danh sách lịch sử

  const activeValidStake = activeTickets.reduce((sum, t) => {
    const st = String(t.status || '').toUpperCase();
    return ACTIVE_STATUSES.has(st) ? sum + Number(t.amount || 0) : sum;
  }, 0);

  return {
    activeRound: {
      roundKey: 'ACTIVE',
      validStake: activeValidStake,
      tickets: activeTickets.sort(
        (a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0)
      ),
    },
    archivedRounds,
  };
}