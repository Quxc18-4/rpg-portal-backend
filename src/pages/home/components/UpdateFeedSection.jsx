import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../../../hooks/useLanguage';
import { resolveMediaUrl } from '../../../api/services/content.api';
import { formatDateTime } from '../../../utils/date.util';

const CATEGORY_TABS = ['ALL', 'UPDATE', 'EVENT', 'BALANCE', 'MAINTENANCE'];

const CATEGORY_BADGE_CLASS = {
  UPDATE: 'border-emerald-600 bg-emerald-700 text-white',
  EVENT: 'border-amber-600 bg-amber-600 text-[#141210]',
  BALANCE: 'border-sky-600 bg-sky-700 text-white',
  MAINTENANCE: 'border-rose-700 bg-rose-700 text-white',
};

export default function UpdateFeedSection({
  posts = [],
  loading = false,
  isAdmin = false,
  isOpen,
  hasActiveModal = false,
  onToggleOpen,
  onSelectPost,
  onOpenCreatePost,
  onOpenEditPost,
  onDeletePost,
}) {
  const { lang } = useLanguage();
  const [internalOpen, setInternalOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const isArchiveOpen = isOpen !== undefined ? isOpen : internalOpen;

  const setArchiveOpen = (nextValue) => {
    if (onToggleOpen) {
      onToggleOpen(nextValue);
    } else {
      setInternalOpen(nextValue);
    }
  };

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      const cat = (p.category || 'UPDATE').toUpperCase();
      if (activeCategory !== 'ALL' && cat !== activeCategory) return false;
      if (!q) return true;
      const inTitle = String(p.title || '').toLowerCase().includes(q);
      const inSummary = String(p.summary || '').toLowerCase().includes(q);
      const inVersion = String(p.versionTag || '').toLowerCase().includes(q);
      return inTitle || inSummary || inVersion;
    });
  }, [posts, activeCategory, searchQuery]);

  const latestPost = useMemo(() => {
    if (!Array.isArray(posts) || posts.length === 0) return null;
    return posts.find((p) => p.isPinned) || posts[0];
  }, [posts]);

  // Hỗ trợ phím ESC để quay lại Đại Sảnh khi không mở modal con
  useEffect(() => {
    if (!isArchiveOpen) return undefined;

    const handleKeyDown = (e) => {
      if (hasActiveModal) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'Escape') {
        setArchiveOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isArchiveOpen, hasActiveModal]);

  if (!isArchiveOpen) {
    /* 1. THANH KÍCH HOẠT GỌN Ở CUỐI TRANG CHÍNH */
    return (
      <section className="border-2 border-[#3A322A] bg-[#161412] px-5 py-4 text-stone-100">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider">
              <span className="text-emerald-400">
                [SERVER DISPATCH // PATCH NOTES &amp; EVENTS]
              </span>
              <span className="text-stone-600">|</span>
              <span className="text-stone-400 tabular-nums">
                {loading
                  ? lang === 'vi'
                    ? 'ĐANG ĐỒNG BỘ...'
                    : 'SYNCING...'
                  : `${posts.length} ${lang === 'vi' ? 'BẢN TIN' : 'DISPATCHES'}`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-extrabold uppercase tracking-tight text-amber-50 sm:text-lg">
                {lang === 'vi'
                  ? 'NHẬT KÝ CẬP NHẬT & SỰ KIỆN MÁY CHỦ'
                  : 'SERVER UPDATE FEED & PATCH NOTES'}
              </h2>

              {latestPost && (
                <button
                  type="button"
                  onClick={() => onSelectPost?.(latestPost)}
                  className="max-w-md truncate border border-[#3A322A] bg-[#1F1B17] px-2.5 py-0.5 font-mono text-[11px] text-amber-200 transition-colors hover:border-amber-500 hover:text-amber-100"
                >
                  [{latestPost.versionTag || '1.0'}] {latestPost.title}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onOpenCreatePost?.()}
                className="border border-emerald-600 bg-[#17221D] px-3.5 py-2 font-mono text-xs font-bold uppercase text-emerald-400 transition-colors duration-150 hover:bg-emerald-600 hover:text-white"
              >
                {lang === 'vi' ? '[+ ĐĂNG BÀI MỚI]' : '[+ NEW POST]'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setArchiveOpen(true)}
              className="border-2 border-amber-500 bg-amber-500 px-4 py-2 font-mono text-xs font-extrabold uppercase tracking-wide text-[#141210] transition-colors duration-150 hover:bg-amber-400"
            >
              {lang === 'vi'
                ? `[MỞ TRANG NHẬT KÝ CẬP NHẬT (${posts.length}) ▸]`
                : `[OPEN DISPATCH ARCHIVE (${posts.length}) ▸]`}
            </button>
          </div>
        </div>
      </section>
    );
  }

  /* 2. SÂN KHẤU NHẬT KÝ CẬP NHẬT TOÀN KHUNG (KHÔNG HEADER DƯ THỪA, KHÔNG FIXED OVERLAY) */
  return (
    <section className="animate-fade-slide-up flex min-h-[calc(100vh-24px)] flex-col justify-between border-2 border-[#3A322A] bg-[#161412] text-stone-100">
      <div>
        {/* Thanh điều hướng chiến thuật 1 hàng gọn nhẹ */}
        <div className="flex min-h-[48px] flex-wrap items-center justify-between gap-2.5 border-b-2 border-[#3A322A] bg-[#141210] px-4 py-2 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setArchiveOpen(false)}
              className="border border-amber-500/80 bg-[#1F1B17] px-3 py-1.5 font-extrabold uppercase text-amber-300 transition-colors hover:bg-amber-500 hover:text-[#141210]"
            >
              {lang === 'vi' ? '[◂ QUAY LẠI ĐẠI SẢNH]' : '[◂ BACK TO CLASS HALL]'}
            </button>

            <span className="hidden text-stone-600 sm:inline">|</span>

            <span className="font-bold uppercase text-emerald-400">
              {lang === 'vi' ? '[NHẬT KÝ CẬP NHẬT]' : '[DISPATCH ARCHIVE]'}
            </span>

            <span className="border border-[#3A322A] bg-[#1C1815] px-2 py-0.5 text-[11px] font-bold text-stone-300 tabular-nums">
              {filteredPosts.length}/{posts.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Bộ lọc chuyên mục */}
            <div className="flex flex-wrap border border-[#3A322A] bg-[#1A1714]">
              {CATEGORY_TABS.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`border-r border-[#3A322A] px-2.5 py-1 text-[11px] font-bold uppercase last:border-r-0 transition-colors duration-150 ${
                      active
                        ? 'bg-amber-500 text-[#141210]'
                        : 'text-stone-300 hover:bg-[#24201C] hover:text-amber-200'
                    }`}
                  >
                    [{cat}]
                  </button>
                );
              })}
            </div>

            {/* Ô lọc nhanh tiêu đề / version */}
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'vi' ? 'Tìm bản tin...' : 'Search dispatches...'}
              className="w-44 border border-[#3A322A] bg-[#1C1815] px-2.5 py-1 text-xs text-stone-100 placeholder-stone-500 outline-none focus:border-amber-500"
            />

            {isAdmin && (
              <button
                type="button"
                onClick={() => onOpenCreatePost?.()}
                className="border border-emerald-600 bg-emerald-700 px-3 py-1 text-xs font-bold uppercase text-white transition-colors duration-150 hover:bg-emerald-600"
              >
                {lang === 'vi' ? '[+ ĐĂNG BÀI MỚI]' : '[+ NEW POST]'}
              </button>
            )}
          </div>
        </div>

        {/* Lưới danh sách bài viết */}
        <div className="p-5">
          {loading ? (
            <div className="border-2 border-[#3A322A] bg-[#141210] p-10 text-center font-mono text-xs uppercase text-amber-400">
              {lang === 'vi'
                ? '[ĐANG ĐỒNG BỘ DỮ LIỆU NHẬT KÝ...]'
                : '[LOADING SERVER DISPATCHES...]'}
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 border-2 border-[#3A322A] bg-[#141210] p-8 text-center font-mono">
              <div className="text-xs font-bold uppercase tracking-wider text-stone-400">
                {lang === 'vi'
                  ? '[CHƯA CÓ BẢN TIN NÀO TRONG MỤC NÀY]'
                  : '[NO DISPATCHES IN THIS CATEGORY]'}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setArchiveOpen(false)}
                  className="border border-[#3A322A] bg-[#1F1B17] px-4 py-2 text-xs font-bold uppercase text-stone-200 transition-colors hover:border-amber-500 hover:text-amber-300"
                >
                  {lang === 'vi' ? '[◂ QUAY LẠI ĐẠI SẢNH]' : '[◂ BACK TO CLASS HALL]'}
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onOpenCreatePost?.()}
                    className="border-2 border-emerald-500 bg-emerald-700 px-4 py-2 text-xs font-extrabold uppercase text-white transition-colors hover:bg-emerald-600"
                  >
                    {lang === 'vi' ? '[+ ĐĂNG BẢN TIN ĐẦU TIÊN]' : '[+ PUBLISH FIRST DISPATCH]'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredPosts.map((post) => {
                const category = (post.category || 'UPDATE').toUpperCase();
                const badgeStyle =
                  CATEGORY_BADGE_CLASS[category] || CATEGORY_BADGE_CLASS.UPDATE;
                const coverSrc = resolveMediaUrl(post.coverImage);

                return (
                  <article
                    key={post._id || post.id}
                    className="group flex flex-col justify-between border-2 border-[#3A322A] bg-[#1B1815] transition-colors duration-150 hover:border-amber-600/80 hover:bg-[#221E1A]"
                  >
                    <div>
                      {/* Ảnh bìa 16:9 */}
                      <div
                        onClick={() => onSelectPost?.(post)}
                        className="relative aspect-[16/9] w-full cursor-pointer overflow-hidden border-b-2 border-[#3A322A] bg-[#12100E]"
                      >
                        {coverSrc ? (
                          <img
                            src={coverSrc}
                            alt={post.title}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-mono text-xs uppercase text-stone-500">
                            [{category} // {post.versionTag || 'PATCH 1.0'}]
                          </div>
                        )}

                        <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-bold uppercase">
                          <span className={`border px-2 py-0.5 ${badgeStyle}`}>
                            [{category}]
                          </span>
                          {post.isPinned && (
                            <span className="border border-amber-500 bg-[#141210] px-2 py-0.5 text-amber-300">
                              [PINNED]
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Nội dung tóm tắt thẻ */}
                      <div className="p-4">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-stone-400">
                          <span className="text-amber-400">
                            [{post.versionTag || 'Patch 1.0'}]
                          </span>
                          <span className="tabular-nums">
                            {post.createdAt ? formatDateTime(post.createdAt) : ''}
                          </span>
                        </div>

                        <h3
                          onClick={() => onSelectPost?.(post)}
                          className="mt-1.5 cursor-pointer text-base font-extrabold leading-snug text-amber-50 transition-colors group-hover:text-amber-400"
                        >
                          {post.title}
                        </h3>

                        <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-stone-300">
                          {post.summary}
                        </p>
                      </div>
                    </div>

                    {/* Chân thẻ */}
                    <div className="flex items-center justify-between gap-2 border-t border-[#332C25] bg-[#141210] px-4 py-2.5 font-mono text-[11px]">
                      <button
                        type="button"
                        onClick={() => onSelectPost?.(post)}
                        className="font-bold uppercase text-emerald-400 hover:text-emerald-300 hover:underline"
                      >
                        {lang === 'vi' ? '[ĐỌC CHI TIẾT ▸]' : '[READ MORE ▸]'}
                      </button>

                      {isAdmin && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenEditPost?.(post)}
                            className="border border-[#3A322A] bg-[#1F1B17] px-2 py-0.5 font-bold uppercase text-stone-200 hover:border-amber-500 hover:text-amber-300"
                          >
                            {lang === 'vi' ? '[SỬA]' : '[EDIT]'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePost?.(post)}
                            className="border border-rose-700 bg-[#241618] px-2 py-0.5 font-bold uppercase text-rose-400 hover:bg-rose-700 hover:text-white"
                          >
                            {lang === 'vi' ? '[XÓA]' : '[DEL]'}
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Thanh chân trang Nhật ký */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#3A322A] bg-[#141210] px-4 py-2.5 font-mono text-[11px] text-stone-400">
        <span>[SERVER DISPATCH // PATCH NOTES &amp; EVENTS]</span>
        <span>
          {lang === 'vi'
            ? '[ESC] QUAY LẠI ĐẠI SẢNH'
            : '[ESC] RETURN TO CLASS HALL'}
        </span>
      </div>
    </section>
  );
}