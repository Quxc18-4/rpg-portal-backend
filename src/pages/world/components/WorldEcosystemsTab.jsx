import { useState } from 'react';
import StatusTag from '../../../components/ui/StatusTag';
import { formatDateTime } from '../../../utils/date.util';
import { getFamilyLocalizedName, getMobLocalizedName } from '../../../utils/worldLocalization.util';
import WorldTableToolbar from './WorldTableToolbar';

const MAX_GRID_SLOTS_PER_PAGE = 6;

// Mốc sức chứa tối đa trích xuất trực tiếp từ All_camp.yml (key viết thường để khớp MongoDB)
const SPECIES_MAX_POPULATION = {
  // goblin_camp
  goblin: 2000,
  goblin_shaman: 1000,
  goblin_rider: 1000,
  hobgoblin_vanguard: 1000,
  // slime_swamp
  smolslime: 3000,
  slime_gai: 1500,
  slime_nuoc: 1500,
  // rock_slime_cave
  slime_da: 1500,
  slime_crystal: 100,
  // poison_slime_swamp
  slime_doc_nho: 1500,
  slime_doc: 1500,
  slime_doc_biendi: 1000,
  // heat_slime_pool
  slime_lua: 1500,
  // spider_nest
  nhencon: 2000,
  nhentho: 1500,
  nhengiapthep: 1000,
  nhentobac: 1200,
  nhentusat: 1200,
  // bandit_hideout
  daotac: 1500,
  sontacchienbinh: 1000,
  sontaccungthu: 1000,
  // undead_graveyard
  heonhiembenh: 2000,
  xacsong: 1500,
  // wolf_den
  soihoang: 2000,
  soicathoangmac: 1000,
  // spirit_ruins
  phapsubanggia: 2000,
  // desert_oasis
  rancat: 2000,
  bocapsamac: 2000,
};

function parseSpeciesAbundance(eco, speciesId, rawValue) {
  const isObj = rawValue && typeof rawValue === 'object';
  const current = Math.max(
    0,
    Number(isObj ? rawValue.current ?? rawValue.count ?? rawValue.value : rawValue) || 0
  );

  const normalizedKey = String(speciesId || '').trim().toLowerCase();
  const configMax = SPECIES_MAX_POPULATION[normalizedKey] || 0;

  const explicitMax = Number(
    (isObj ? rawValue.max ?? rawValue.capacity ?? rawValue.initial : 0) ||
      eco.maxPopulations?.[speciesId] ||
      eco.maxPopulations?.[normalizedKey] ||
      configMax ||
      0
  );

  const resolvedMax = explicitMax > 0 ? explicitMax : Math.max(current, 1);
  const rawPct = (current / resolvedMax) * 100;
  const pct =
    current <= 0
      ? 0
      : Math.max(0.1, Math.min(100, Math.round(rawPct * 10) / 10));

  return { current, max: resolvedMax, pct };
}

function getAbundanceTier(pct, lang) {
  if (pct <= 0) {
    return {
      label: lang === 'vi' ? 'TUYỆT CHỦNG' : 'EXTINCT',
      textClass: 'text-accent-crimson',
      barClass: 'bg-accent-crimson',
    };
  }
  if (pct < 35) {
    return {
      label: lang === 'vi' ? 'SUY GIẢM' : 'SCARCE',
      textClass: 'text-accent-amber',
      barClass: 'bg-accent-amber',
    };
  }
  if (pct < 70) {
    return {
      label: lang === 'vi' ? 'ỔN ĐỊNH' : 'STABLE',
      textClass: 'text-ink-primary',
      barClass: 'bg-accent-emerald',
    };
  }
  return {
    label: lang === 'vi' ? 'DỒI DÀO' : 'ABUNDANT',
    textClass: 'text-accent-emerald',
    barClass: 'bg-accent-emerald',
  };
}

// Gom thẻ thông minh theo tổng sức chứa 6 ô lưới/trang (2 hàng x 3 cột)
// Đưa thẻ cao (2 ô) lên đầu trang để CSS Grid tự động xếp thành 1 2 3 / 1 4 5
function buildSmartEcosystemPages(items, maxSlots = MAX_GRID_SLOTS_PER_PAGE) {
  if (items.length === 0) return [[]];

  const buckets = [];
  for (const item of items) {
    const weight = item.isTallCard ? 2 : 1;
    let placed = false;

    for (const bucket of buckets) {
      if (bucket.usedSlots + weight <= maxSlots) {
        bucket.items.push(item);
        bucket.usedSlots += weight;
        placed = true;
        break;
      }
    }

    if (!placed) {
      buckets.push({
        usedSlots: weight,
        items: [item],
      });
    }
  }

  return buckets.map((bucket) => {
    const tallCards = bucket.items.filter((x) => x.isTallCard);
    const normalCards = bucket.items.filter((x) => !x.isTallCard);
    return [...tallCards, ...normalCards];
  });
}

export default function WorldEcosystemsTab({
  ecosystems = [],
  loading = false,
  lang = 'vi',
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState('EXTINCT_FIRST');
  const [page, setPage] = useState(1);

  const enriched = ecosystems.map((eco) => {
    const speciesEntries = Object.entries(eco.populations || {});
    const parsedSpecies = speciesEntries.map(([speciesId, rawVal]) => ({
      speciesId,
      ...parseSpeciesAbundance(eco, speciesId, rawVal),
    }));

    const totalCurrent = parsedSpecies.reduce((sum, s) => sum + s.current, 0);
    const totalMax = parsedSpecies.reduce((sum, s) => sum + s.max, 0);

    const familyPct = eco.isExtinct
      ? 0
      : totalMax > 0
      ? Math.max(0, Math.min(100, Math.round((totalCurrent / totalMax) * 1000) / 10))
      : 100;

    // Họ quái từ 6 loài trở lên (hoặc tuyệt chủng + >=4 loài) tự động chiếm 2 hàng dọc
    const isTallCard =
      parsedSpecies.length >= 6 || (Boolean(eco.isExtinct) && parsedSpecies.length >= 4);

    return {
      ...eco,
      localizedFamily: getFamilyLocalizedName(eco.familyId || eco.id || eco._id, lang),
      parsedSpecies,
      familyPct,
      isTallCard,
    };
  });

  const q = searchQuery.trim().toLowerCase();
  const filtered = enriched.filter((eco) => {
    if (!q) return true;
    const speciesText = eco.parsedSpecies
      .map((sp) => getMobLocalizedName(sp.speciesId, lang))
      .join(' ');
    return `${eco.localizedFamily} ${speciesText}`.toLowerCase().includes(q);
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortMode === 'EXTINCT_FIRST') {
      if (a.isExtinct !== b.isExtinct) return a.isExtinct ? -1 : 1;
      return a.familyPct - b.familyPct;
    }
    if (sortMode === 'POP_ASC') {
      return a.familyPct - b.familyPct;
    }
    return b.familyPct - a.familyPct;
  });

  const pages = buildSmartEcosystemPages(sorted, MAX_GRID_SLOTS_PER_PAGE);
  const totalPages = Math.max(1, pages.length);
  const safePage = Math.min(page, totalPages);
  const paginatedRows = pages[safePage - 1] || [];
  const transitionKey = `${q}|${sortMode}|${safePage}`;

  if (loading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center rounded-none border border-border-strong bg-surface p-6 font-mono text-xs text-ink-secondary">
        {lang === 'vi'
          ? '[ĐANG TẢI DỮ LIỆU HỆ SINH THÁI...]'
          : '[LOADING MONSTER ECOSYSTEMS...]'}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <WorldTableToolbar
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setPage(1);
        }}
        searchPlaceholder={
          lang === 'vi' ? 'Tìm họ quái hoặc chi loài...' : 'Search monster family or species...'
        }
        sortMode={sortMode}
        onSortChange={(val) => {
          setSortMode(val);
          setPage(1);
        }}
        sortOptions={[
          {
            value: 'EXTINCT_FIRST',
            label: lang === 'vi' ? 'ƯU TIÊN: TUYỆT CHỦNG / SUY GIẢM' : 'SORT: EXTINCT / SCARCE',
          },
          {
            value: 'POP_ASC',
            label: lang === 'vi' ? 'ĐỘ DỒI DÀO: THẤP -> CAO' : 'ABUNDANCE: LOW -> HIGH',
          },
          {
            value: 'POP_DESC',
            label: lang === 'vi' ? 'ĐỘ DỒI DÀO: CAO -> THẤP' : 'ABUNDANCE: HIGH -> LOW',
          },
        ]}
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={sorted.length}
        onPageChange={setPage}
        lang={lang}
      />

      {paginatedRows.length === 0 ? (
        <div
          key={`empty-${transitionKey}`}
          className="animate-fade-slide-up flex min-h-[420px] items-center justify-center rounded-none border border-border-strong bg-surface p-6 text-center font-mono text-xs text-ink-secondary"
        >
          [{lang === 'vi' ? 'KHÔNG CÓ DỮ LIỆU HỆ SINH THÁI PHÙ HỢP' : 'NO ECOSYSTEM RECORDS'}]
        </div>
      ) : (
        <div
          key={transitionKey}
          className="animate-fade-slide-up grid grid-flow-dense gap-3 font-mono text-xs tabular-nums md:grid-cols-2 lg:grid-cols-3"
        >
          {paginatedRows.map((eco, cardIdx) => {
            const familyTier = getAbundanceTier(eco.familyPct, lang);
            const useInnerTwoCols = eco.isTallCard && eco.parsedSpecies.length >= 8;

            return (
              <div
                key={eco.id || eco._id}
                style={{
                  animationDelay: `${Math.min(cardIdx * 35, 240)}ms`,
                  animationFillMode: 'both',
                }}
                className={`animate-fade-slide-up flex flex-col justify-between rounded-none border-2 bg-surface p-3 transition-colors duration-150 ${
                  eco.isTallCard ? 'lg:row-span-2' : ''
                } ${
                  eco.isExtinct
                    ? 'border-accent-crimson'
                    : 'border-border-strong hover:border-accent-emerald'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-sans text-sm font-bold uppercase text-ink-primary">
                        {eco.localizedFamily}
                      </span>
                      <span className="text-[10px] text-ink-secondary">
                        ({eco.parsedSpecies.length})
                      </span>
                    </div>
                    <StatusTag
                      label={
                        eco.isExtinct
                          ? lang === 'vi'
                            ? 'TUYỆT CHỦNG // BOSS'
                            : 'EXTINCT // BOSS'
                          : lang === 'vi'
                          ? 'ĐANG HOẠT ĐỘNG'
                          : 'ACTIVE'
                      }
                      variant={eco.isExtinct ? 'crimson' : 'emerald'}
                    />
                  </div>

                  {eco.isExtinct && (
                    <div className="rounded-none border border-accent-crimson bg-canvas p-2 text-[11px] text-accent-crimson">
                      <strong>[CẢNH BÁO BOSS THẾ GIỚI]:</strong>{' '}
                      {lang === 'vi'
                        ? 'Họ quái đã bị săn cạn, kích hoạt Boss Thế Giới! Quần thể phục hồi sau khi hạ Boss.'
                        : 'Family hunted to extinction, triggering World Boss! Resets once Boss is slain.'}
                      {eco.extinctSince > 0 && (
                        <div className="mt-0.5 text-[10px] text-ink-secondary">
                          {lang === 'vi' ? 'Thời điểm:' : 'Since:'}{' '}
                          {formatDateTime(eco.extinctSince, lang)}
                        </div>
                      )}
                    </div>
                  )}

                  <div
                    className={
                      useInnerTwoCols
                        ? 'grid grid-cols-1 gap-x-3 gap-y-1.5 sm:grid-cols-2'
                        : 'space-y-1.5'
                    }
                  >
                    {eco.parsedSpecies.map(({ speciesId, pct }) => {
                      const tier = getAbundanceTier(pct, lang);
                      return (
                        <div
                          key={speciesId}
                          className={`space-y-1 pb-1 ${
                            useInnerTwoCols
                              ? 'border-b border-border-subtle/60'
                              : 'border-b border-border-subtle/60 last:border-b-0 last:pb-0'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-ink-primary">
                              {getMobLocalizedName(speciesId, lang)}
                            </span>
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              <span className={`text-[10px] font-bold ${tier.textClass}`}>
                                [{tier.label}]
                              </span>
                              <strong className={tier.textClass}>
                                {pct % 1 === 0 ? `${pct}%` : `${pct.toFixed(1)}%`}
                              </strong>
                            </div>
                          </div>
                          <div className="h-1.5 w-full rounded-none bg-canvas">
                            <div
                              className={`h-full transition-[width] duration-300 ${tier.barClass}`}
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-border-strong pt-1.5 font-bold">
                  <span className="text-ink-secondary">
                    {lang === 'vi' ? 'ĐỘ DỒI DÀO HỌ QUÁI:' : 'FAMILY ABUNDANCE:'}
                  </span>
                  <span className={familyTier.textClass}>
                    [{familyTier.label}]{' '}
                    {eco.familyPct % 1 === 0 ? `${eco.familyPct}%` : `${eco.familyPct.toFixed(1)}%`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}