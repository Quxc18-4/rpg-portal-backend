import { useState } from 'react';
import { operatorApi } from '../../../api/services/operator.api';
import { useAsyncData } from '../../../hooks/useAsyncData';
import ItemSlotCell from '../../../components/rpg/ItemSlotCell';
import DataTable from '../../../components/ui/DataTable';
import StatusTag from '../../../components/ui/StatusTag';

function unwrapScanEntry(entry) {
  if (!entry || typeof entry !== 'object') return {};
  const core = entry.item && typeof entry.item === 'object' ? entry.item : entry;
  return {
    ...core,
    source: entry.source || core.source || entry.containerType || 'INVENTORY',
    slot: entry.slot ?? core.slot,
    bagName: entry.bagName || core.bagName || null,
    mountName: entry.mountName || core.mountName || null,
  };
}

export default function OperatorItemScanTab({ onInspectTarget, lang = 'vi' }) {
  const [scanInput, setScanInput] = useState('');
  const [scanQuery, setScanQuery] = useState('');
  const [selectedScanMatch, setSelectedScanMatch] = useState(null);

  const { data: scanData, loading: scanLoading } = useAsyncData(
    () => operatorApi.scanItems({ q: scanQuery }),
    [scanQuery],
    { immediate: Boolean(scanQuery) }
  );

  const handleScanSubmit = (e) => {
    e.preventDefault();
    if (!scanInput.trim()) return;
    setScanQuery(scanInput.trim());
  };

  const scanMatches = Array.isArray(scanData?.matches) ? scanData.matches : [];

  const scanColumns = [
    {
      key: 'holder',
      width: '34%',
      header: lang === 'vi' ? 'NGƯỜI CHƠI SỞ HỮU' : 'ITEM HOLDER',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          {row.username ? (
            <button
              type="button"
              onClick={() => onInspectTarget?.(row.username)}
              className="font-bold text-ink-primary underline decoration-border-strong underline-offset-2 hover:text-accent-emerald"
            >
              {row.username}
            </button>
          ) : (
            <span className="font-bold text-ink-primary">UNKNOWN</span>
          )}
          {row.uuid && <span className="text-[11px] text-ink-secondary">{row.uuid}</span>}
          {row.username && (
            <button
              type="button"
              onClick={() => onInspectTarget?.(row.username)}
              className="border border-border-strong bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-accent-emerald hover:bg-subheader"
            >
              [SOI 360]
            </button>
          )}
        </div>
      ),
    },
    {
      key: 'locations',
      width: '44%',
      header: lang === 'vi' ? 'VỊ TRÍ LƯU TRỮ KHỚP' : 'MATCHED LOCATIONS',
      render: (row) => {
        const normalizedItems = (Array.isArray(row.items) ? row.items : []).map(unwrapScanEntry);
        const firstItem = normalizedItems[0] || {};
        const sources = [...new Set(normalizedItems.map((it) => it.source || 'INVENTORY'))];

        return (
          <div className="flex items-center gap-2.5 font-mono text-xs">
            <ItemSlotCell item={firstItem} size="sm" onClick={() => setSelectedScanMatch(row)} />
            <div className="space-y-1">
              <div className="font-bold text-ink-primary">
                {firstItem.displayName || firstItem.type || scanQuery} ({row.totalMatched}{' '}
                {lang === 'vi' ? 'ô/vị trí' : 'slots'})
              </div>
              <div className="flex flex-wrap gap-1">
                {sources.map((src) => (
                  <StatusTag key={src} label={src} variant="neutral" />
                ))}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'amount',
      width: '22%',
      header: lang === 'vi' ? 'TỔNG SỐ LƯỢNG // CHI TIẾT' : 'TOTAL QTY // DETAIL',
      align: 'right',
      render: (row) => (
        <div className="flex flex-col items-end gap-1.5 font-mono text-xs">
          <span className="font-bold text-accent-emerald tabular-nums">
            x{Number(row.totalQuantity ?? 0).toLocaleString()}
          </span>
          <button
            type="button"
            onClick={() => setSelectedScanMatch(row)}
            className="border border-border-strong bg-canvas px-2 py-0.5 text-[10px] font-bold text-ink-primary hover:bg-ink-primary hover:text-white"
          >
            [{lang === 'vi' ? 'XEM VẬT PHẨM' : 'INSPECT ITEMS'}]
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <form
        onSubmit={handleScanSubmit}
        className="flex flex-wrap items-center gap-2 border border-border-strong bg-surface p-4 font-mono text-xs"
      >
        <span className="font-bold uppercase text-ink-primary">[SCAN KEYWORD / ITEM ID]:</span>
        <input
          type="text"
          value={scanInput}
          onChange={(e) => setScanInput(e.target.value)}
          placeholder={
            lang === 'vi'
              ? 'Nhập tên vật phẩm hoặc rpg_item_id...'
              : 'Item display name or rpg_item_id...'
          }
          className="min-w-[240px] flex-1 border border-border-strong bg-canvas px-3 py-1.5 text-xs text-ink-primary"
        />
        <button
          type="submit"
          className="border border-border-strong bg-ink-primary px-4 py-1.5 font-bold text-white hover:bg-accent-emerald"
        >
          [RUN GLOBAL SCAN]
        </button>
      </form>

      {scanData && !scanLoading && (
        <div className="border border-border-strong bg-surface px-4 py-2 font-mono text-xs text-ink-secondary">
          [RESULT]: {lang === 'vi' ? 'Tìm thấy' : 'Matched'}{' '}
          <strong className="text-ink-primary">{scanData.matchedPlayersCount ?? 0}</strong>{' '}
          {lang === 'vi' ? 'người chơi đang giữ' : 'players holding'} &quot;
          <strong className="text-ink-primary">{scanData.keyword}</strong>&quot;.
        </div>
      )}

      <DataTable
        columns={scanColumns}
        rows={scanMatches}
        rowKey={(row) => row.uuid || row.username}
        loading={scanLoading}
      />

      {selectedScanMatch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setSelectedScanMatch(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto border-2 border-border-strong bg-surface p-5 font-mono text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-strong pb-3">
              <div>
                <div className="text-sm font-bold uppercase text-accent-emerald">
                  [SCAN HOLDER DETAIL // {selectedScanMatch.username}]
                </div>
                <div className="text-[11px] text-ink-secondary">
                  Total Quantity: <strong>x{selectedScanMatch.totalQuantity}</strong> (
                  {selectedScanMatch.totalMatched} {lang === 'vi' ? 'vị trí' : 'slots'})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedScanMatch(null)}
                className="border border-border-strong bg-canvas px-2.5 py-1 font-bold hover:bg-subheader"
              >
                [X]
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {(selectedScanMatch.items || []).map((rawEntry, idx) => {
                const it = unwrapScanEntry(rawEntry);
                const validLore = Array.isArray(it.lore)
                  ? it.lore.filter((l) => typeof l === 'string' && l.trim() !== '')
                  : [];

                return (
                  <div
                    key={idx}
                    className="flex items-start gap-3.5 border border-border-subtle bg-canvas p-3.5"
                  >
                    <ItemSlotCell item={it} size="md" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-bold text-ink-primary">
                            {it.displayName || it.type || 'UNKNOWN_ITEM'}
                          </span>{' '}
                          <span className="font-bold text-accent-emerald">
                            x{it.amount ?? 1}
                          </span>
                          {it.type && (
                            <div className="text-[10px] text-ink-secondary">{it.type}</div>
                          )}
                        </div>
                        <StatusTag
                          label={
                            it.mountName
                              ? `${it.mountName} (${it.source})`
                              : it.bagName
                              ? `${it.bagName} (${it.source}${
                                  it.slot !== undefined ? ` #${it.slot}` : ''
                                })`
                              : `${it.source || 'INVENTORY'}${
                                  it.slot !== undefined ? ` #${it.slot}` : ''
                                }`
                          }
                          variant="emerald"
                        />
                      </div>

                      {validLore.length > 0 && (
                        <div className="border border-mc-tooltip-border bg-mc-tooltip-bg p-2.5 text-[11px] text-[#AAAAAA]">
                          {validLore.map((line, lIdx) => (
                            <div key={lIdx}>{line}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}