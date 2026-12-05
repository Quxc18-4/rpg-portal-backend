import { useState } from 'react';
import { useLanguage } from '../../hooks/useLanguage';

function buildPageList(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, '...', total];
  }
  if (current >= total - 3) {
    return [1, '...', total - 4, total - 3, total - 2, total - 1, total];
  }
  return [1, '...', current - 1, current, current + 1, '...', total];
}

export default function PaginationBar({
  page = 1,
  totalPages = 1,
  total = 0,
  onPageChange,
  scrollToTop = true,
}) {
  const { lang } = useLanguage();
  const safePage = Math.max(1, Number(page) || 1);
  const safeTotalPages = Math.max(1, Number(totalPages) || 1);
  const [draftJump, setDraftJump] = useState(null);

  if (safeTotalPages <= 1 && total === 0) return null;

  const canPrev = safePage > 1;
  const canNext = safePage < safeTotalPages;
  const pageItems = buildPageList(safePage, safeTotalPages);
  const inputValue = draftJump !== null ? draftJump : String(safePage);

  const goToPage = (next) => {
    const target = Math.min(safeTotalPages, Math.max(1, Math.floor(Number(next) || 1)));
    setDraftJump(null);
    if (target === safePage || !onPageChange) return;
    onPageChange(target);
    if (scrollToTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleJumpSubmit = (e) => {
    e.preventDefault();
    goToPage(inputValue);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border border-t-0 border-border-strong bg-subheader px-4 py-2.5 font-mono text-xs">
      <div className="tabular-nums text-ink-secondary">
        {lang === 'vi'
          ? `TỔNG: ${total} BẢN GHI // TRANG ${safePage}/${safeTotalPages}`
          : `TOTAL: ${total} RECORDS // PAGE ${safePage}/${safeTotalPages}`}
      </div>

      {safeTotalPages > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Trang đầu & Lùi 1 trang */}
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => goToPage(1)}
            title={lang === 'vi' ? 'Trang đầu' : 'First page'}
            className="border border-border-strong bg-surface px-2 py-1 font-semibold text-ink-primary hover:bg-canvas disabled:cursor-not-allowed disabled:border-border-subtle disabled:text-ink-secondary"
          >
            |&lt;
          </button>

          <button
            type="button"
            disabled={!canPrev}
            onClick={() => goToPage(safePage - 1)}
            className="border border-border-strong bg-surface px-2.5 py-1 font-semibold text-ink-primary hover:bg-canvas disabled:cursor-not-allowed disabled:border-border-subtle disabled:text-ink-secondary"
          >
            &lt; {lang === 'vi' ? 'TRƯỚC' : 'PREV'}
          </button>

          {/* Dải nút số trang */}
          {pageItems.map((item, idx) =>
            item === '...' ? (
              <span key={`ellipsis-${idx}`} className="px-1.5 text-ink-secondary">
                ...
              </span>
            ) : item === safePage ? (
              <span
                key={item}
                className="border border-amber-500 bg-amber-500 px-3 py-1 font-bold text-[#141210] tabular-nums"
              >
                {item}
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => goToPage(item)}
                className="border border-border-strong bg-surface px-2.5 py-1 font-semibold text-ink-primary hover:bg-canvas tabular-nums"
              >
                {item}
              </button>
            )
          )}

          {/* Tiến 1 trang & Trang cuối */}
          <button
            type="button"
            disabled={!canNext}
            onClick={() => goToPage(safePage + 1)}
            className="border border-border-strong bg-surface px-2.5 py-1 font-semibold text-ink-primary hover:bg-canvas disabled:cursor-not-allowed disabled:border-border-subtle disabled:text-ink-secondary"
          >
            {lang === 'vi' ? 'SAU' : 'NEXT'} &gt;
          </button>

          <button
            type="button"
            disabled={!canNext}
            onClick={() => goToPage(safeTotalPages)}
            title={lang === 'vi' ? 'Trang cuối' : 'Last page'}
            className="border border-border-strong bg-surface px-2 py-1 font-semibold text-ink-primary hover:bg-canvas disabled:cursor-not-allowed disabled:border-border-subtle disabled:text-ink-secondary"
          >
            &gt;|
          </button>

          {/* Ô nhảy nhanh tới trang */}
          <form onSubmit={handleJumpSubmit} className="ml-1 flex items-center gap-1">
            <span className="text-[11px] text-ink-secondary">
              {lang === 'vi' ? 'TỚI:' : 'GO:'}
            </span>
            <input
              type="number"
              min={1}
              max={safeTotalPages}
              value={inputValue}
              onChange={(e) => setDraftJump(e.target.value)}
              onBlur={() => setDraftJump(null)}
              className="w-14 border border-border-strong bg-canvas px-2 py-1 text-center font-bold text-ink-primary tabular-nums"
            />
            <button
              type="submit"
              className="border border-border-strong bg-ink-primary px-2 py-1 font-bold text-white hover:bg-amber-500 hover:text-[#141210]"
            >
              [GO]
            </button>
          </form>
        </div>
      )}
    </div>
  );
}