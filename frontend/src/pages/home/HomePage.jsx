import { useEffect, useState } from 'react';
import { contentApi } from '../../api/services/content.api';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import ConfirmModal from '../../components/ui/ConfirmModal';
import HeroBannerSection from './components/HeroBannerSection';
import ClassShowcaseSection from './components/ClassShowcaseSection';
import UpdateFeedSection from './components/UpdateFeedSection';
import PostDetailModal from './components/PostDetailModal';
import ClassEditorModal from './components/ClassEditorModal';
import PostComposerModal from './components/PostComposerModal';

function normalizeList(res, fallbackKey) {
  const raw = res?.data ?? res;
  if (Array.isArray(raw)) return raw;
  if (fallbackKey && Array.isArray(raw?.[fallbackKey])) return raw[fallbackKey];
  if (Array.isArray(raw?.items)) return raw.items;
  return [];
}

export default function HomePage() {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const isAdmin = String(user?.role || '').toUpperCase() === 'ADMIN';

  const [classes, setClasses] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [classesReloadKey, setClassesReloadKey] = useState(0);
  const [postsReloadKey, setPostsReloadKey] = useState(0);

  const [isDispatchArchiveOpen, setIsDispatchArchiveOpen] = useState(false);
  const [selectedPost, setSelectedPost] = useState(null);
  const [editingClass, setEditingClass] = useState(null);
  const [creatingClass, setCreatingClass] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [creatingPost, setCreatingPost] = useState(false);
  const [deletingPost, setDeletingPost] = useState(null);

  useEffect(() => {
    let cancelled = false;

    contentApi
      .getClasses(isAdmin ? { includeInactive: true } : undefined)
      .then((res) => {
        if (!cancelled) {
          const validClasses = normalizeList(res, 'classes')
            .filter((c) => c && typeof c.code === 'string' && c.code.trim().length > 0)
            .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
          setClasses(validClasses);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setClasses([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingClasses(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, classesReloadKey]);

  useEffect(() => {
    let cancelled = false;

    contentApi
      .getPosts()
      .then((res) => {
        if (!cancelled) {
          setPosts(normalizeList(res, 'posts'));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPosts([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingPosts(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [postsReloadKey]);

  const reloadClasses = () => {
    setLoadingClasses(true);
    setClassesReloadKey((prev) => prev + 1);
  };

  const reloadPosts = () => {
    setLoadingPosts(true);
    setPostsReloadKey((prev) => prev + 1);
  };

  const handleToggleDispatchArchive = (nextOpen) => {
    setIsDispatchArchiveOpen(nextOpen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmDeletePost = async () => {
    if (!deletingPost) return;
    const postId = deletingPost._id || deletingPost.id;
    try {
      await contentApi.deletePost(postId);
      setDeletingPost(null);
      reloadPosts();
    } catch {
      setDeletingPost(null);
    }
  };

  const featuredBannerUrl =
    posts.find((p) => p.coverImage)?.coverImage ||
    classes.find((c) => c.bannerUrl)?.bannerUrl ||
    '';

  const latestPatch = posts[0]?.versionTag || classes[0]?.versionTag || 'Patch 1.0';
  const isClassModalOpen = creatingClass || Boolean(editingClass);
  const isPostModalOpen = creatingPost || Boolean(editingPost);
  const hasAnyModalOpen =
    Boolean(selectedPost) || isClassModalOpen || isPostModalOpen || Boolean(deletingPost);

  return (
    <div className="space-y-8">
      {/* Ẩn Hero Header & Class Showcase khi đang mở trang Nhật ký cập nhật */}
      {!isDispatchArchiveOpen && (
        <>
          <HeroBannerSection
            featuredBannerUrl={featuredBannerUrl}
            classCount={classes.length || 7}
            latestPatch={latestPatch}
          />

          <ClassShowcaseSection
            classes={classes}
            loading={loadingClasses}
            isAdmin={isAdmin}
            onOpenCreateClass={() => setCreatingClass(true)}
            onOpenEditClass={(cls) => setEditingClass(cls)}
          />
        </>
      )}

      <UpdateFeedSection
        posts={posts}
        loading={loadingPosts}
        isAdmin={isAdmin}
        isOpen={isDispatchArchiveOpen}
        hasActiveModal={hasAnyModalOpen}
        onToggleOpen={handleToggleDispatchArchive}
        onSelectPost={(post) => setSelectedPost(post)}
        onOpenCreatePost={() => setCreatingPost(true)}
        onOpenEditPost={(post) => setEditingPost(post)}
        onDeletePost={(post) => setDeletingPost(post)}
      />

      <PostDetailModal post={selectedPost} onClose={() => setSelectedPost(null)} />

      {isClassModalOpen && (
        <ClassEditorModal
          key={editingClass?.code || 'create-class'}
          initialClass={editingClass}
          onClose={() => {
            setCreatingClass(false);
            setEditingClass(null);
          }}
          onSaved={reloadClasses}
        />
      )}

      {isPostModalOpen && (
        <PostComposerModal
          key={editingPost?._id || editingPost?.id || 'create-post'}
          initialPost={editingPost}
          onClose={() => {
            setCreatingPost(false);
            setEditingPost(null);
          }}
          onSaved={reloadPosts}
        />
      )}

      <ConfirmModal
        open={Boolean(deletingPost)}
        title={lang === 'vi' ? 'XÁC NHẬN XÓA BÀI VIẾT' : 'CONFIRM DELETE POST'}
        message={
          deletingPost
            ? lang === 'vi'
              ? `Bạn có chắc muốn xóa bài viết "${deletingPost.title}"?`
              : `Are you sure you want to delete "${deletingPost.title}"?`
            : ''
        }
        onCancel={() => setDeletingPost(null)}
        onConfirm={handleConfirmDeletePost}
      />
    </div>
  );
}