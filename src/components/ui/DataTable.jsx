import { useLanguage } from '../../hooks/useLanguage';

export default function DataTable({
  columns = [],
  rows = [],
  rowKey,
  loading = false,
  isTypingSearch = false,
  animateKey = 'default',
  emptyText,
  mobileCardMode = true,
  emptyMinHeightClass = 'min-h-[220px]',
  onRowClick,
}) {
  const { lang } = useLanguage();
  const isInteractive = typeof onRowClick === 'function';

  const resolvedEmptyText =
    emptyText || (lang === 'vi' ? '[KHÔNG CÓ DỮ LIỆU]' : '[NO DATA FOUND]');
  const loadingText = isTypingSearch
    ? lang === 'vi'
      ? '[ĐANG CHỜ NGỪNG NHẬP & TÌM KIẾM...]'
      : '[WAITING FOR INPUT & SEARCHING...]'
    : lang === 'vi'
    ? '[ĐANG TẢI DỮ LIỆU...]'
    : '[LOADING DATA...]';

  return (
    <div className="relative w-full overflow-hidden rounded-none border border-border-strong bg-surface font-mono text-xs">
      {/* Thanh quét radar mảnh trên mép bảng khi đang tải hoặc chờ gõ */}
      {loading && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] overflow-hidden bg-border-subtle">
          <div className="animate-tactical-scan h-full w-1/3 bg-accent-emerald" />
        </div>
      )}

      {/* MOBILE CARD VIEW (< 768px) */}
      {mobileCardMode && (
        <div
          key={`mobile-${animateKey}`}
          className={`divide-y divide-border-strong md:hidden ${
            !loading ? 'animate-fade-slide-up' : ''
          }`}
        >
          {loading ? (
            <div className="flex h-[240px] flex-col items-center justify-center gap-2 px-4 text-center">
              <span className="border border-border-strong bg-subheader px-3 py-1.5 font-bold text-accent-emerald">
                {loadingText}
              </span>
              <span className="text-[11px] text-ink-secondary">
                {lang === 'vi'
                  ? 'Hệ thống tự động khớp kết quả ngay khi hoàn tất'
                  : 'Matching results automatically upon completion'}
              </span>
            </div>
          ) : rows.length === 0 ? (
            <div
              className={`flex items-center justify-center px-4 py-8 text-center text-ink-secondary ${emptyMinHeightClass}`}
            >
              {resolvedEmptyText}
            </div>
          ) : (
            rows.map((row, rIdx) => {
              const key = typeof rowKey === 'function' ? rowKey(row, rIdx) : rIdx;
              return (
                <div
                  key={key}
                  onClick={isInteractive ? () => onRowClick(row, rIdx) : undefined}
                  className={`space-y-2 p-3.5 transition-colors duration-150 odd:bg-surface even:bg-canvas/60 ${
                    isInteractive ? 'cursor-pointer hover:bg-subheader/60' : ''
                  }`}
                >
                  {columns
                    .filter((col) => !col.hideOnMobile)
                    .map((col, cIdx) => {
                      const content =
                        typeof col.render === 'function'
                          ? col.render(row, rIdx)
                          : row?.[col.key];
                      return (
                        <div
                          key={col.key || cIdx}
                          className="flex items-start justify-between gap-3 border-b border-border-subtle/60 pb-1.5 last:border-b-0 last:pb-0"
                        >
                          <span className="shrink-0 text-[10px] font-bold uppercase text-ink-secondary">
                            {col.mobileLabel || col.header}
                          </span>
                          <div className="min-w-0 break-words text-right text-ink-primary">
                            {content}
                          </div>
                        </div>
                      );
                    })}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TABLET & DESKTOP TABLE VIEW */}
      <div
        className={`${
          mobileCardMode ? 'hidden md:block' : 'block'
        } w-full overflow-x-auto overflow-y-hidden`}
      >
        <table className="w-full min-w-[680px] table-auto border-collapse lg:table-fixed">
          <colgroup>
            {columns.map((col, idx) => (
              <col
                key={col.key || idx}
                style={col.width ? { width: col.width } : undefined}
                className={col.colClassName || ''}
              />
            ))}
          </colgroup>
          <thead>
            <tr className="border-b border-border-strong bg-subheader text-ink-primary">
              {columns.map((col, idx) => (
                <th
                  key={col.key || idx}
                  className={`border-r border-border-subtle px-3 py-2 font-bold uppercase last:border-r-0 ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                      ? 'text-center'
                      : 'text-left'
                  } ${col.headerClassName || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody
            key={`desktop-${animateKey}`}
            className={!loading ? 'animate-fade-slide-up' : ''}
          >
            {loading ? (
              <tr>
                <td
                  colSpan={Math.max(1, columns.length)}
                  className="px-4 text-center"
                >
                  <div className="flex h-[222px] flex-col items-center justify-center gap-2">
                    <span className="border border-border-strong bg-subheader px-3 py-1.5 font-bold text-accent-emerald">
                      {loadingText}
                    </span>
                    <span className="text-[11px] text-ink-secondary">
                      {lang === 'vi'
                        ? 'Hệ thống tự động khớp kết quả ngay khi hoàn tất'
                        : 'Matching results automatically upon completion'}
                    </span>
                  </div>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={Math.max(1, columns.length)}
                  className="px-4 py-8 text-center text-ink-secondary"
                >
                  <div className={`flex items-center justify-center ${emptyMinHeightClass}`}>
                    {resolvedEmptyText}
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((row, rIdx) => {
                const key = typeof rowKey === 'function' ? rowKey(row, rIdx) : rIdx;
                return (
                  <tr
                    key={key}
                    onClick={isInteractive ? () => onRowClick(row, rIdx) : undefined}
                    className={`border-b border-border-subtle transition-colors duration-150 odd:bg-surface even:bg-canvas/50 hover:bg-subheader/60 last:border-b-0 ${
                      isInteractive ? 'cursor-pointer' : ''
                    }`}
                  >
                    {columns.map((col, cIdx) => (
                      <td
                        key={col.key || cIdx}
                        className={`break-words border-r border-border-subtle px-3 py-2 align-middle last:border-r-0 ${
                          col.align === 'right'
                            ? 'text-right'
                            : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                        } ${col.cellClassName || ''}`}
                      >
                        {typeof col.render === 'function' ? col.render(row, rIdx) : row?.[col.key]}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}