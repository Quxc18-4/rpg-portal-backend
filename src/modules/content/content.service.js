const Announcement = require('../../models/announcement.model');
const GameClass = require('../../models/gameClass.model');

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function inferClipType(clipType, clipUrl) {
  const cleanUrl = String(clipUrl || '').trim();
  if (!cleanUrl) return 'NONE';
  if (clipType && ['LOCAL_VIDEO', 'YOUTUBE', 'NONE'].includes(clipType)) {
    return clipType;
  }
  if (/youtube\.com|youtu\.be/i.test(cleanUrl)) {
    return 'YOUTUBE';
  }
  return 'LOCAL_VIDEO';
}

function normalizeSkills(skills = []) {
  if (!Array.isArray(skills)) return [];
  return skills
    .filter((sk) => sk && sk.name && sk.slotKey && sk.description)
    .map((sk) => {
      const clipUrl = String(sk.clipUrl || '').trim();
      return {
        slotKey: String(sk.slotKey).trim(),
        name: String(sk.name).trim(),
        cooldown: String(sk.cooldown || '8s').trim(),
        manaCost: String(sk.manaCost || '25 MP').trim(),
        description: String(sk.description).trim(),
        clipUrl,
        clipType: inferClipType(sk.clipType, clipUrl),
      };
    });
}

function clampStat(val, fallback = 70) {
  const num = Number(val);
  if (Number.isNaN(num)) return fallback;
  return Math.min(100, Math.max(0, Math.round(num)));
}

class ContentService {
  // ======================== ANNOUNCEMENTS / POSTS ========================
  async listPosts({ category, page = 1, limit = 12 } = {}) {
    const query = {};
    if (category && category !== 'ALL') {
      query.category = String(category).toUpperCase();
    }

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 12));
    const skip = (safePage - 1) * safeLimit;

    const [posts, total] = await Promise.all([
      Announcement.find(query)
        .sort({ isPinned: -1, createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      Announcement.countDocuments(query),
    ]);

    return {
      posts,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  }

  async getPostById(id) {
    const post = await Announcement.findById(id).lean();
    if (!post) throw createHttpError('POST_NOT_FOUND', 404);
    return post;
  }

  async createPost(payload, authorUser) {
    if (!payload?.title || !payload?.summary || !payload?.content) {
      throw createHttpError('Thiếu tiêu đề, tóm tắt hoặc nội dung bài viết.', 400);
    }

    const doc = await Announcement.create({
      title: String(payload.title).trim(),
      category: String(payload.category || 'UPDATE').toUpperCase(),
      versionTag: String(payload.versionTag || 'Patch 1.0').trim(),
      coverImage: String(payload.coverImage || '').trim(),
      summary: String(payload.summary).trim(),
      content: String(payload.content),
      isPinned: Boolean(payload.isPinned),
      authorName: authorUser?.username || 'Admin',
      authorUuid: authorUser?.uuid || null,
    });

    return doc.toObject();
  }

  async updatePost(id, payload) {
    const post = await Announcement.findById(id);
    if (!post) throw createHttpError('POST_NOT_FOUND', 404);

    if (payload.title !== undefined) post.title = String(payload.title).trim();
    if (payload.category !== undefined) {
      post.category = String(payload.category).toUpperCase();
    }
    if (payload.versionTag !== undefined) post.versionTag = String(payload.versionTag).trim();
    if (payload.coverImage !== undefined) post.coverImage = String(payload.coverImage).trim();
    if (payload.summary !== undefined) post.summary = String(payload.summary).trim();
    if (payload.content !== undefined) post.content = String(payload.content);
    if (payload.isPinned !== undefined) post.isPinned = Boolean(payload.isPinned);

    await post.save();
    return post.toObject();
  }

  async deletePost(id) {
    const deleted = await Announcement.findByIdAndDelete(id).lean();
    if (!deleted) throw createHttpError('POST_NOT_FOUND', 404);
    return { id: String(deleted._id) };
  }

  // ======================== GAME CLASSES ========================
  async listClasses({ includeInactive = false } = {}) {
    const filter = includeInactive ? {} : { isActive: true };
    const classes = await GameClass.find(filter)
      .sort({ order: 1, createdAt: 1 })
      .lean();
    return { classes };
  }

  async getClassByCode(code) {
    const normalizedCode = String(code || '').toUpperCase().trim();
    const doc = await GameClass.findOne({ code: normalizedCode }).lean();
    if (!doc) throw createHttpError('CLASS_NOT_FOUND', 404);
    return doc;
  }

  async createClass(payload) {
    const code = String(payload?.code || '')
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .trim();

    if (!code || !payload?.name || !payload?.roleTag || !payload?.lore) {
      throw createHttpError('Thiếu mã Class, tên Class, vai trò hoặc mô tả cốt truyện.', 400);
    }

    const exists = await GameClass.exists({ code });
    if (exists) {
      throw createHttpError(`Mã Class "${code}" đã tồn tại.`, 409);
    }

    const doc = await GameClass.create({
      code,
      name: String(payload.name).trim(),
      roleTag: String(payload.roleTag).trim(),
      accentColor: String(payload.accentColor || '#0F766E').trim(),
      difficulty: Math.min(5, Math.max(1, Number(payload.difficulty) || 3)),
      bannerUrl: String(payload.bannerUrl || '').trim(),
      artworkUrl: String(payload.artworkUrl || '').trim(),
      lore: String(payload.lore).trim(),
      stats: {
        attack: clampStat(payload.stats?.attack, 70),
        defense: clampStat(payload.stats?.defense, 70),
        mobility: clampStat(payload.stats?.mobility, 70),
        control: clampStat(payload.stats?.control, 70),
      },
      skills: normalizeSkills(payload.skills),
      order: Number(payload.order) || 0,
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
    });

    return doc.toObject();
  }

  async updateClass(codeParam, payload) {
    const normalizedCode = String(codeParam || '').toUpperCase().trim();
    const doc = await GameClass.findOne({ code: normalizedCode });
    if (!doc) throw createHttpError('CLASS_NOT_FOUND', 404);

    if (payload.name !== undefined) doc.name = String(payload.name).trim();
    if (payload.roleTag !== undefined) doc.roleTag = String(payload.roleTag).trim();
    if (payload.accentColor !== undefined) doc.accentColor = String(payload.accentColor).trim();
    if (payload.difficulty !== undefined) {
      doc.difficulty = Math.min(5, Math.max(1, Number(payload.difficulty) || 3));
    }
    if (payload.bannerUrl !== undefined) doc.bannerUrl = String(payload.bannerUrl).trim();
    if (payload.artworkUrl !== undefined) doc.artworkUrl = String(payload.artworkUrl).trim();
    if (payload.lore !== undefined) doc.lore = String(payload.lore).trim();

    if (payload.stats && typeof payload.stats === 'object') {
      doc.stats = {
        attack: clampStat(payload.stats.attack, doc.stats.attack),
        defense: clampStat(payload.stats.defense, doc.stats.defense),
        mobility: clampStat(payload.stats.mobility, doc.stats.mobility),
        control: clampStat(payload.stats.control, doc.stats.control),
      };
    }

    if (payload.skills !== undefined) {
      doc.skills = normalizeSkills(payload.skills);
    }
    if (payload.order !== undefined) doc.order = Number(payload.order) || 0;
    if (payload.isActive !== undefined) doc.isActive = Boolean(payload.isActive);

    await doc.save();
    return doc.toObject();
  }

  async deleteClass(codeParam) {
    const normalizedCode = String(codeParam || '').toUpperCase().trim();
    const deleted = await GameClass.findOneAndDelete({ code: normalizedCode }).lean();
    if (!deleted) throw createHttpError('CLASS_NOT_FOUND', 404);
    return { code: deleted.code };
  }
}

module.exports = new ContentService();