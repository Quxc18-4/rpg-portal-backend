import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { operatorApi } from '../../api/services/operator.api';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useLanguage } from '../../hooks/useLanguage';
import PlayerDossierCard from '../../components/rpg/dossier/PlayerDossierCard';
import PlayerInventoryViewer from '../../components/rpg/dossier/PlayerInventoryViewer';
import PlayerWorldAssetsPanel from '../../components/rpg/dossier/PlayerWorldAssetsPanel';
import PlayerMarketHistoryPanel from '../../components/rpg/dossier/PlayerMarketHistoryPanel';
import OperatorCommandQueue from './components/OperatorCommandQueue';

function PlayerInspectWorkspace({ initialUsername, onSelectNewTarget, lang }) {
  const [searchInput, setSearchInput] = useState(initialUsername);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [detailTab, setDetailTab] = useState('INVENTORY');

  const [tradeQuery, setTradeQuery] = useState({
    q: '',
    sortBy: 'newest',
    page: 1,
    limit: 10,
  });

  const [auctionQuery, setAuctionQuery] = useState({
    status: 'ALL',
    q: '',
    sortBy: 'newest',
    page: 1,
    limit: 10,
  });

  const targetUsername = initialUsername;

  const {
    data: inspectData,
    loading: inspectLoading,
    error: inspectError,
    reload: reloadInspect,
  } = useAsyncData(
    () =>
      operatorApi.inspectPlayer(
        targetUsername,
        selectedSlot ? { slot: selectedSlot } : {}
      ),
    [targetUsername, selectedSlot],
    { immediate: Boolean(targetUsername) }
  );

  const { data: extraWorldData, loading: extraWorldLoading } = useAsyncData(
    async () => {
      const [quests, rewards] = await Promise.all([
        operatorApi.inspectPlayerQuests(targetUsername).catch(() => null),
        operatorApi.inspectPlayerRewards(targetUsername).catch(() => null),
      ]);
      return { quests, rewards };
    },
    [targetUsername],
    { immediate: Boolean(targetUsername && inspectData && detailTab === 'WORLD') }
  );

  const {
    data: marketData,
    loading: marketLoading,
    error: marketError,
  } = useAsyncData(
    async () => {
      const [auctionsRes, tradesRes] = await Promise.all([
        operatorApi.inspectPlayerAuctions(targetUsername, { page: 1, limit: 50 }),
        operatorApi.inspectPlayerTrades(targetUsername, {
          q: tradeQuery.q || undefined,
          sortBy: tradeQuery.sortBy,
          page: tradeQuery.page,
          limit: tradeQuery.limit,
        }),
      ]);
      return {
        auctions: auctionsRes?.data ?? auctionsRes,
        trades: tradesRes?.data ?? tradesRes,
      };
    },
    [targetUsername, tradeQuery.q, tradeQuery.sortBy, tradeQuery.page, tradeQuery.limit],
    { immediate: Boolean(targetUsername && inspectData && detailTab === 'HISTORY') }
  );

  const profile = inspectData?.profile || {};
  const activeSlot = selectedSlot ?? profile.selectedSlot ?? profile.activeSlot ?? 1;

  const questsList = Array.isArray(extraWorldData?.quests?.quests)
    ? extraWorldData.quests.quests
    : Array.isArray(extraWorldData?.quests)
    ? extraWorldData.quests
    : [];
  const rewardsList = Array.isArray(extraWorldData?.rewards?.rewards)
    ? extraWorldData.rewards.rewards
    : Array.isArray(extraWorldData?.rewards)
    ? extraWorldData.rewards
    : [];

  return (
    <div className="animate-fade-slide-up space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-border-strong bg-surface p-4">
        <div>
          <div className="font-mono text-xs font-bold uppercase text-accent-crimson">
            [PLAYER INSPECT 360° // DEEP AUDIT &amp; COMMAND QUEUE]
          </div>
          <div className="mt-1 font-mono text-xs text-ink-secondary">
            {lang === 'vi'
              ? 'Soi toàn bộ hồ sơ, túi đồ, kho phụ, nông trại, tài sản thế giới và gửi lệnh thực thi.'
              : 'Inspect full profile, inventories, backpacks, crops, world assets and commands.'}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <Link
            to="/operator"
            className="border border-border-strong bg-canvas px-3 py-1.5 font-bold text-ink-primary transition-colors hover:bg-subheader"
          >
            [{'< OVERVIEW'}]
          </Link>
          <Link
            to="/operator/economy"
            className="border border-border-strong bg-canvas px-3 py-1.5 font-bold text-ink-primary transition-colors hover:bg-subheader"
          >
            [{'ECONOMY AUDIT >'}]
          </Link>
        </div>
      </div>

      {/* Thanh tìm người chơi */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (searchInput.trim()) onSelectNewTarget(searchInput.trim());
        }}
        className="flex flex-wrap items-center gap-2 border border-border-strong bg-surface p-4 font-mono text-xs"
      >
        <span className="font-bold uppercase text-ink-primary">
          [{lang === 'vi' ? 'NHẬP TÊN NHÂN VẬT' : 'TARGET USERNAME'}]:
        </span>
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="vd: Kuuhaku"
          className="min-w-[240px] flex-1 border border-border-strong bg-canvas px-3 py-1.5 text-xs font-semibold text-ink-primary outline-none focus:border-amber-500"
        />
        <button
          type="submit"
          className="border border-border-strong bg-ink-primary px-5 py-1.5 font-bold text-white transition-colors hover:bg-accent-emerald"
        >
          [{lang === 'vi' ? 'TRÍCH XUẤT HỒ SƠ' : 'LOAD DOSSIER'}]
        </button>
      </form>

      {targetUsername && inspectLoading && (
        <div className="border border-border-strong bg-surface p-8 text-center font-mono text-xs text-ink-secondary">
          [{lang === 'vi' ? 'ĐANG TẢI DỮ LIỆU 360°...' : 'LOADING 360° DOSSIER...'}]
        </div>
      )}

      {targetUsername && inspectError && (
        <div className="border border-accent-crimson bg-surface p-4 font-mono text-xs font-bold text-accent-crimson">
          [ERROR // {inspectError?.message || 'PLAYER_NOT_FOUND'}]
        </div>
      )}

      {targetUsername && inspectData && !inspectLoading && (
        <div className="animate-fade-slide-up space-y-5">
          {/* TẦNG 1: Hồ sơ nhân vật (7 cột) + Hàng đợi lệnh (5 cột) */}
          <div className="grid items-start gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <PlayerDossierCard
                profile={profile}
                fallbackUsername={targetUsername}
                activeSlot={activeSlot}
                onSelectSlot={(slot) => setSelectedSlot(slot)}
                onSync={reloadInspect}
                lang={lang}
              />
            </div>
            <div className="lg:col-span-5">
              <OperatorCommandQueue targetUsername={targetUsername} lang={lang} />
            </div>
          </div>

          {/* TẦNG 2: Không gian soi dữ liệu toàn chiều rộng */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 border border-border-strong bg-subheader p-2.5 font-mono text-xs">
              {[
                { id: 'INVENTORY', label: lang === 'vi' ? 'TÚI ĐỒ & KHO PHỤ' : 'INVENTORY & BAGS' },
                {
                  id: 'WORLD',
                  label: lang === 'vi' ? 'NGHỀ / THÚ / NÔNG TRẠI' : 'WORLD & CROPS',
                },
                {
                  id: 'HISTORY',
                  label: lang === 'vi' ? 'GIAO DỊCH & ĐẤU GIÁ' : 'TRADES & AUCTIONS',
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id)}
                  className={`border border-border-strong px-4 py-1.5 font-bold transition-colors duration-150 ${
                    detailTab === t.id
                      ? 'bg-ink-primary text-white'
                      : 'bg-surface text-ink-primary hover:bg-canvas'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="min-h-[480px]">
              {detailTab === 'INVENTORY' && (
                <PlayerInventoryViewer
                  key={`${targetUsername}-${activeSlot}`}
                  inventory={inspectData.inventory}
                  activeSlot={activeSlot}
                  onSearch={(q) => operatorApi.searchPlayerInventory(targetUsername, { q })}
                  lang={lang}
                />
              )}

              {detailTab === 'WORLD' && (
                <PlayerWorldAssetsPanel
                  jobsData={inspectData.jobs}
                  mountsData={inspectData.mounts}
                  cropsData={inspectData.crops}
                  waystonesData={inspectData.waystones}
                  questsList={questsList}
                  rewardsList={rewardsList}
                  extraLoading={extraWorldLoading}
                  lang={lang}
                />
              )}

              {detailTab === 'HISTORY' && (
                <PlayerMarketHistoryPanel
                  tradesList={marketData?.trades?.items || []}
                  tradePagination={marketData?.trades?.pagination || null}
                  tradeQuery={tradeQuery}
                  onTradeQueryChange={setTradeQuery}
                  activeAuctionsList={marketData?.auctions?.active?.items || []}
                  historyAuctionsList={marketData?.auctions?.history?.items || []}
                  auctionQuery={auctionQuery}
                  onAuctionQueryChange={setAuctionQuery}
                  loading={marketLoading}
                  error={marketError}
                  lang={lang}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PlayerInspectPage() {
  const { lang } = useLanguage();
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const resolvedUsername = params.username || searchParams.get('username') || '';

  return (
    <PlayerInspectWorkspace
      key={resolvedUsername || 'empty'}
      initialUsername={resolvedUsername}
      onSelectNewTarget={(nextUsername) => setSearchParams({ username: nextUsername })}
      lang={lang}
    />
  );
}