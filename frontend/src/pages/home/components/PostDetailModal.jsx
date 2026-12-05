import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '../../../hooks/useLanguage';
import { resolveMediaUrl } from '../../../api/services/content.api';
import { formatDateTime } from '../../../utils/date.util';

export default function PostDetailModal({ post, onClose }) {
  const { lang } = useLanguage();

  useEffect(() => {
    if (!post) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [post, onClose]);

  if (!post) return null;

  const coverSrc = resolveMediaUrl(post.coverImage);
  const category = (post.category || 'UPDATE').toUpperCase();

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-slide-up flex max-h-[90vh] w-full max-w-3xl flex-col border-2 border-border-strong bg-surface text-ink-primary"
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-border-strong bg-subheader px-5 py-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase">
            <span className="border border-border-strong bg-ink-primary px-2 py-0.5 text-white">
              [{category}]
            </span>
            <span className="text-accent-emerald">[{post.versionTag || 'Patch 1.0'}]</span>
            {post.isPinned && <span className="text-accent-amber">[PINNED]</span>}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="border border-border-strong bg-surface px-3 py-1 font-mono text-xs font-bold uppercase text-ink-primary hover:bg-ink-primary hover:text-white"
          >
            [X {lang === 'vi' ? 'ĐÓNG' : 'CLOSE'}]
          </button>
        </div>

        {/* Nội dung cuộn */}
        <div className="space-y-4 overflow-y-auto p-6">
          {coverSrc && (
            <div className="aspect-[16/9] w-full overflow-hidden border border-border-strong bg-[#141416]">
              <img src={coverSrc} alt={post.title} className="h-full w-full object-cover" />
            </div>
          )}

          <div>
            <h2 className="text-xl font-extrabold leading-snug text-ink-primary sm:text-2xl">
              {post.title}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-xs text-ink-secondary">
              <span>
                {lang === 'vi' ? 'TÁC GIẢ:' : 'AUTHOR:'}{' '}
                <strong className="text-ink-primary">{post.authorName || 'Admin'}</strong>
              </span>
              <span>|</span>
              <span className="tabular-nums">
                {post.createdAt ? formatDateTime(post.createdAt) : ''}
              </span>
            </div>
          </div>

          <div className="border-l-4 border-accent-emerald bg-canvas px-4 py-3 text-sm font-medium text-ink-primary">
            {post.summary}
          </div>

          <div className="whitespace-pre-line text-sm leading-relaxed text-ink-primary">
            {post.content}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}