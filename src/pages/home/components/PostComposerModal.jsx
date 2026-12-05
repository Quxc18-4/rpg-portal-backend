import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { contentApi, resolveMediaUrl } from '../../../api/services/content.api';
import { useLanguage } from '../../../hooks/useLanguage';

const POST_CATEGORIES = ['UPDATE', 'EVENT', 'BALANCE', 'MAINTENANCE'];

function buildInitialPostForm(initialPost) {
  if (!initialPost) {
    return {
      title: '',
      category: 'UPDATE',
      versionTag: 'Patch 1.0',
      coverImage: '',
      summary: '',
      content: '',
      isPinned: false,
    };
  }

  return {
    title: initialPost.title || '',
    category: initialPost.category || 'UPDATE',
    versionTag: initialPost.versionTag || 'Patch 1.0',
    coverImage: initialPost.coverImage || '',
    summary: initialPost.summary || '',
    content: initialPost.content || '',
    isPinned: Boolean(initialPost.isPinned),
  };
}

export default function PostComposerModal({ initialPost = null, onClose, onSaved }) {
  const { lang } = useLanguage();
  const postId = initialPost?._id || initialPost?.id || '';
  const isEditMode = Boolean(postId);

  const [form, setForm] = useState(() => buildInitialPostForm(initialPost));
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose?.();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, submitting]);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleUploadCover = async (file) => {
    if (!file) return;
    setUploadingCover(true);
    setUploadProgress(1);
    setErrorMessage('');

    try {
      const res = await contentApi.uploadMedia(
        file,
        {
          version: form.versionTag || 'patch_1.0',
          scope: 'posts',
          assetName: form.title || 'post_cover',
        },
        (percent) => setUploadProgress(percent)
      );

      const payload = res?.data ?? res;
      const uploadedUrl = payload?.url || '';
      if (!uploadedUrl) {
        throw new Error('UPLOAD_NO_URL_RETURNED');
      }

      updateField('coverImage', uploadedUrl);
    } catch (err) {
      setErrorMessage(err?.message || 'COVER_UPLOAD_FAILED');
    } finally {
      setUploadingCover(false);
      setUploadProgress(0);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!form.title.trim() || !form.summary.trim() || !form.content.trim()) {
      setErrorMessage(
        lang === 'vi'
          ? 'Vui lòng nhập đầy đủ Tiêu đề, Tóm tắt và Nội dung bài viết.'
          : 'Please fill in Title, Summary, and Content.'
      );
      return;
    }

    const payload = {
      title: form.title.trim(),
      category: form.category,
      versionTag: form.versionTag.trim() || 'Patch 1.0',
      coverImage: form.coverImage.trim(),
      summary: form.summary.trim(),
      content: form.content.trim(),
      isPinned: Boolean(form.isPinned),
    };

    setSubmitting(true);
    try {
      if (isEditMode) {
        await contentApi.updatePost(postId, payload);
      } else {
        await contentApi.createPost(payload);
      }
      onSaved?.();
      onClose?.();
    } catch (err) {
      setErrorMessage(err?.message || 'SAVE_POST_FAILED');
    } finally {
      setSubmitting(false);
    }
  };

  const coverPreviewUrl = resolveMediaUrl(form.coverImage);

  return createPortal(
    <div
      onClick={() => {
        if (!submitting) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-slide-up flex max-h-[92vh] w-full max-w-3xl flex-col border-2 border-border-strong bg-surface text-ink-primary"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-border-strong bg-[#141416] px-5 py-3 text-white">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              [ADMIN MEDIA STUDIO // DISPATCH COMPOSER]
            </div>
            <h2 className="text-base font-extrabold uppercase">
              {isEditMode
                ? lang === 'vi'
                  ? 'CHỈNH SỬA BÀI ĐĂNG CẬP NHẬT'
                  : 'EDIT UPDATE DISPATCH'
                : lang === 'vi'
                ? 'SOẠN BÀI CẬP NHẬT / SỰ KIỆN MỚI'
                : 'COMPOSE NEW DISPATCH'}
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="border border-zinc-600 bg-[#18181B] px-3 py-1 font-mono text-xs font-bold uppercase text-zinc-200 hover:border-white hover:text-white"
          >
            [X {lang === 'vi' ? 'ĐÓNG' : 'CLOSE'}]
          </button>
        </div>

        {errorMessage && (
          <div className="border-b border-accent-crimson bg-canvas px-5 py-2 font-mono text-xs font-semibold text-accent-crimson">
            [ERROR // {errorMessage}]
          </div>
        )}

        {/* Body */}
        <div className="space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                {lang === 'vi' ? 'TIÊU ĐỀ BÀI VIẾT *' : 'POST TITLE *'}
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="Cập nhật Patch 1.0: Cân bằng Ma Pháp Dung Hợp"
                className="mt-1 w-full border border-border-strong bg-canvas px-3 py-2 text-xs font-bold text-ink-primary"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                CATEGORY
              </label>
              <select
                value={form.category}
                onChange={(e) => updateField('category', e.target.value)}
                className="mt-1 w-full border border-border-strong bg-canvas px-2.5 py-2 font-mono text-xs font-bold text-ink-primary"
              >
                {POST_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    [{cat}]
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
                VERSION TAG
              </label>
              <input
                type="text"
                value={form.versionTag}
                onChange={(e) => updateField('versionTag', e.target.value)}
                placeholder="Patch 1.0"
                className="mt-1 w-full border border-border-strong bg-canvas px-3 py-2 font-mono text-xs text-ink-primary"
              />
            </div>
          </div>

          <div className="flex items-center justify-between border border-border-subtle bg-canvas px-3 py-2">
            <label className="flex cursor-pointer items-center gap-2 font-mono text-xs font-bold uppercase text-ink-primary">
              <input
                type="checkbox"
                checked={form.isPinned}
                onChange={(e) => updateField('isPinned', e.target.checked)}
                className="h-4 w-4 accent-accent-emerald"
              />
              <span>
                {lang === 'vi'
                  ? '[GHIM BÀI VIẾT NÀY LÊN ĐẦU BẢNG TIN]'
                  : '[PIN DISPATCH TO TOP]'}
              </span>
            </label>
          </div>

          {/* Upload & Preview Ảnh bìa */}
          <div className="border border-border-strong bg-canvas p-3.5">
            <div className="flex items-center justify-between font-mono text-xs font-bold uppercase">
              <span>[ẢNH BÌA BÀI VIẾT (16:9 — .PNG / .JPG / .WEBP)]</span>
              {form.coverImage && (
                <button
                  type="button"
                  onClick={() => updateField('coverImage', '')}
                  className="text-accent-crimson hover:underline"
                >
                  [XÓA ẢNH BÌA]
                </button>
              )}
            </div>

            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-center">
              <div className="aspect-[16/9] w-full overflow-hidden border border-border-strong bg-[#141416] sm:col-span-5">
                {coverPreviewUrl ? (
                  <img
                    src={coverPreviewUrl}
                    alt="Cover Preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-mono text-[11px] text-zinc-500">
                    [NO COVER IMAGE]
                  </div>
                )}
              </div>

              <div className="space-y-2 sm:col-span-7">
                <label className="block cursor-pointer border border-border-strong bg-ink-primary px-3 py-2 text-center font-mono text-xs font-bold uppercase text-white hover:bg-accent-emerald">
                  <span>[CHỌN ẢNH BÌA TỪ MÁY LOCAL]</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      handleUploadCover(f);
                    }}
                  />
                </label>

                {uploadingCover && (
                  <div className="space-y-1 font-mono text-[11px]">
                    <div className="flex justify-between text-accent-emerald">
                      <span>UPLOADING COVER...</span>
                      <span className="tabular-nums">{uploadProgress}%</span>
                    </div>
                    <div className="h-2 w-full border border-border-strong bg-surface">
                      <div
                        style={{ width: `${uploadProgress}%` }}
                        className="h-full bg-accent-emerald transition-[width] duration-150"
                      />
                    </div>
                  </div>
                )}

                <input
                  type="text"
                  value={form.coverImage}
                  onChange={(e) => updateField('coverImage', e.target.value)}
                  placeholder="/uploads/img/patch_1.0/posts/..."
                  className="w-full border border-border-subtle bg-surface px-2.5 py-1.5 font-mono text-[11px] text-ink-secondary"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
              {lang === 'vi' ? 'TÓM TẮT NGẮN (HIỂN THỊ TRÊN THẺ) *' : 'SUMMARY *'}
            </label>
            <textarea
              rows={2}
              required
              value={form.summary}
              onChange={(e) => updateField('summary', e.target.value)}
              className="mt-1 w-full border border-border-strong bg-canvas px-3 py-2 text-xs leading-relaxed text-ink-primary"
            />
          </div>

          <div>
            <label className="block font-mono text-[11px] font-bold uppercase text-ink-secondary">
              {lang === 'vi' ? 'NỘI DUNG CHI TIẾT *' : 'FULL CONTENT *'}
            </label>
            <textarea
              rows={7}
              required
              value={form.content}
              onChange={(e) => updateField('content', e.target.value)}
              className="mt-1 w-full border border-border-strong bg-canvas px-3 py-2 text-xs leading-relaxed text-ink-primary"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t-2 border-border-strong bg-subheader px-5 py-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="border border-border-strong bg-surface px-4 py-2 font-mono text-xs font-bold uppercase text-ink-primary hover:bg-canvas"
          >
            {lang === 'vi' ? '[HỦY BỎ]' : '[CANCEL]'}
          </button>
          <button
            type="submit"
            disabled={submitting || uploadingCover}
            className="border border-border-strong bg-accent-emerald px-5 py-2 font-mono text-xs font-bold uppercase text-white hover:opacity-95 disabled:opacity-60"
          >
            {submitting
              ? lang === 'vi'
                ? 'ĐANG XUẤT BẢN...'
                : 'PUBLISHING...'
              : isEditMode
              ? lang === 'vi'
                ? '[CẬP NHẬT BÀI ĐĂNG >]'
                : '[UPDATE DISPATCH >]'
              : lang === 'vi'
              ? '[XUẤT BẢN BÀI VIẾT >]'
              : '[PUBLISH DISPATCH >]'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}