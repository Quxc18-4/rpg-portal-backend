export default function WorldTableToolbar({
  searchQuery,
  onSearchChange,
  searchPlaceholder,
  townOptions = [],
  selectedTown = 'ALL',
  onTownChange,
  sortMode,
  onSortChange,
  sortOptions = [],
  currentPage,
  totalPages,
  totalItems,
  onPageChange,
  lang = 'vi',
}) {
  return (
    <div className="space-y-2">
      {/* Thanh lọc & sắp xếp */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-none border border-border-strong bg-subheader px-3 py-2 font-mono text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={
                searchPlaceholder ||
                (lang === 'vi' ? 'Tìm theo tên, cấp độ, tọa độ...' : 'Search name, level, coords...')
              }
              className="w-56 rounded-none border border-border-strong bg-surface px-2.5 py-1 text-xs text-ink-primary outline-none transition-colors duration-150 placeholder:text-ink-secondary focus:border-accent-emerald"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                title={lang === 'vi' ? 'Xóa từ khóa' : 'Clear search'}
                className="cursor-pointer rounded-none border-y border-r border-border-strong bg-canvas px-2 py-1 text-[11px] font-bold text-ink-secondary transition-colors duration-150 hover:bg-ink-primary hover:text-white"
              >
                [X]
              </button>
            )}
          </div>

          {townOptions.length > 1 && onTownChange && (
            <select
              value={selectedTown}
              onChange={(e) => onTownChange(e.target.value)}
              className="cursor-pointer rounded-none border border-border-strong bg-surface px-2.5 py-1 font-bold text-ink-primary outline-none transition-colors duration-150 focus:border-accent-emerald"
            >
              <option value="ALL">
                {lang === 'vi' ? 'TẤT CẢ THÀNH CHÍNH' : 'ALL MAIN TOWNS'}
              </option>
              {townOptions.map((town) => (
                <option key={town} value={town}>
                  {lang === 'vi' ? `GẦN: ${town}` : `NEAR: ${town}`}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sortOptions.length > 0 && onSortChange && (
            <select
              value={sortMode}
              onChange={(e) => onSortChange(e.target.value)}
              className="cursor-pointer rounded-none border border-border-strong bg-surface px-2.5 py-1 font-bold text-ink-primary outline-none transition-colors duration-150 focus:border-accent-emerald"
            >
              {sortOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}

          <span className="rounded-none border border-border-strong bg-canvas px-2.5 py-1 font-bold text-ink-primary tabular-nums">
            {totalItems} {lang === 'vi' ? 'MỤC' : 'ITEMS'}
          </span>
        </div>
      </div>

      {/* Thanh phân trang */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-none border border-border-strong bg-canvas px-3 py-1.5 font-mono text-xs tabular-nums">
          <span className="text-ink-secondary">
            {lang === 'vi'
              ? `Trang ${currentPage} / ${totalPages}`
              : `Page ${currentPage} of ${totalPages}`}
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(1)}
              className="cursor-pointer rounded-none border border-border-strong bg-surface px-2 py-0.5 font-bold transition-colors duration-150 hover:bg-subheader disabled:cursor-not-allowed disabled:opacity-40"
            >
              [&lt;&lt;]
            </button>
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
              className="cursor-pointer rounded-none border border-border-strong bg-surface px-2.5 py-0.5 font-bold transition-colors duration-150 hover:bg-subheader disabled:cursor-not-allowed disabled:opacity-40"
            >
              [{lang === 'vi' ? 'TRƯỚC' : 'PREV'}]
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange(currentPage + 1)}
              className="cursor-pointer rounded-none border border-border-strong bg-surface px-2.5 py-0.5 font-bold transition-colors duration-150 hover:bg-subheader disabled:cursor-not-allowed disabled:opacity-40"
            >
              [{lang === 'vi' ? 'SAU' : 'NEXT'}]
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange(totalPages)}
              className="cursor-pointer rounded-none border border-border-strong bg-surface px-2 py-0.5 font-bold transition-colors duration-150 hover:bg-subheader disabled:cursor-not-allowed disabled:opacity-40"
            >
              [&gt;&gt;]
            </button>
          </div>
        </div>
      )}
    </div>
  );
}