import { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../hooks/useLanguage';

const SEARCH_DEBOUNCE_MS = 1200;
const RESET_COOLDOWN_SECONDS = 3;

export default function FilterToolbar({
  searchValue = '',
  onSearchChange,
  onSearchPendingChange,
  searchPlaceholder,
  filters = [],
  onReset,
  rightSlot = null,
}) {
  const { lang } = useLanguage();
  const [localSearch, setLocalSearch] = useState(searchValue);
  const [prevSearchProp, setPrevSearchProp] = useState(searchValue);
  const [resetCooldown, setResetCooldown] = useState(0);
  const debounceTimerRef = useRef(null);

  if (searchValue !== prevSearchProp) {
    setPrevSearchProp(searchValue);
    setLocalSearch(searchValue);
  }

  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    onSearchPendingChange?.(false);
  }, [searchValue, onSearchPendingChange]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (resetCooldown <= 0) return undefined;
    const timer = setTimeout(() => {
      setResetCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resetCooldown]);

  const handleInputChange = (e) => {
    const nextVal = e.target.value;
    setLocalSearch(nextVal);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    if (nextVal === searchValue) {
      onSearchPendingChange?.(false);
      return;
    }

    onSearchPendingChange?.(true);

    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      onSearchPendingChange?.(false);
      onSearchChange?.(nextVal);
    }, SEARCH_DEBOUNCE_MS);
  };

  const handleResetClick = () => {
    if (resetCooldown > 0) return;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    onSearchPendingChange?.(false);
    setLocalSearch('');
    setPrevSearchProp('');
    setResetCooldown(RESET_COOLDOWN_SECONDS);
    onReset?.();
  };

  const isCooldownActive = resetCooldown > 0;
  const cooldownPercent = isCooldownActive
    ? Math.round((resetCooldown / RESET_COOLDOWN_SECONDS) * 100)
    : 0;

  return (
    <div className="flex flex-col gap-3 border border-border-strong bg-surface p-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-2.5">
        {onSearchChange && (
          <div className="flex w-full items-center border border-border-strong bg-canvas transition-colors duration-150 focus-within:border-accent-emerald sm:w-auto">
            <span className="shrink-0 border-r border-border-subtle px-2.5 py-1.5 font-mono text-[11px] font-semibold text-ink-secondary">
              {lang === 'vi' ? 'TÌM' : 'FIND'}
            </span>
            <input
              type="text"
              value={localSearch}
              onChange={handleInputChange}
              placeholder={
                searchPlaceholder ||
                (lang === 'vi' ? 'Từ khóa, tên vật phẩm...' : 'Keyword, item name...')
              }
              className="w-full bg-transparent px-2.5 py-1.5 text-xs text-ink-primary outline-none placeholder:text-ink-secondary sm:w-56"
            />
          </div>
        )}

        {filters.map((filter) => (
          <div
            key={filter.key}
            className="flex w-full items-center border border-border-strong bg-canvas transition-colors duration-150 focus-within:border-accent-emerald sm:w-auto"
          >
            <label
              htmlFor={`filter-${filter.key}`}
              className="shrink-0 border-r border-border-subtle px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase text-ink-secondary"
            >
              {filter.label}
            </label>
            <select
              id={`filter-${filter.key}`}
              value={filter.value ?? ''}
              onChange={(e) => filter.onChange(e.target.value)}
              className="w-full cursor-pointer bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink-primary outline-none sm:w-auto"
            >
              {filter.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        ))}

        {onReset && (
          <button
            type="button"
            disabled={isCooldownActive}
            onClick={handleResetClick}
            className={`relative inline-flex min-w-[122px] items-center justify-center overflow-hidden border px-3 py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors duration-150 ${
              isCooldownActive
                ? 'cursor-not-allowed border-accent-amber/50 bg-canvas text-ink-secondary'
                : 'cursor-pointer border-border-strong bg-subheader text-ink-primary hover:bg-canvas active:translate-y-px'
            }`}
          >
            <span className="relative z-10">
              {isCooldownActive
                ? `[${lang === 'vi' ? 'ĐẶT LẠI' : 'RESET'} (${resetCooldown}S)]`
                : `[${lang === 'vi' ? 'ĐẶT LẠI' : 'RESET'}]`}
            </span>
            {isCooldownActive && (
              <span
                style={{ width: `${cooldownPercent}%` }}
                className="pointer-events-none absolute inset-y-0 left-0 bg-accent-amber/15 transition-[width] duration-700 ease-linear"
              />
            )}
          </button>
        )}
      </div>

      {rightSlot && <div className="flex flex-wrap items-center gap-2">{rightSlot}</div>}
    </div>
  );
}