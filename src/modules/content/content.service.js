const Announcement = require('../../models/announcement.model');
const GameClass = require('../../models/gameClass.model');

const VALID_RESOURCE_TYPES = new Set(['STAMINA', 'MANA', 'RAGE']);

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

function normalizeScalingMetric(metric, fallbackBase = 0) {
  if (typeof metric === 'number') {
    return { base: metric, perLevel: 0 };
  }
  if (metric && typeof metric === 'object') {
    return {
      base: Number(metric.base) || 0,
      perLevel: Number(metric.perLevel) || 0,
    };
  }
  return { base: fallbackBase, perLevel: 0 };
}

function normalizeResourceType(raw) {
  const upper = String(raw || 'STAMINA').toUpperCase().trim();
  return VALID_RESOURCE_TYPES.has(upper) ? upper : 'STAMINA';
}

function buildSkillObject(sk) {
  if (!sk || !sk.name || !sk.description) {
    throw createHttpError('Kỹ năng phải có đầy đủ: name và description.', 400);
  }
  const clipUrl = String(sk.clipUrl || '').trim();
  const isPassive = Boolean(sk.isPassive);

  return {
    skillId: String(sk.skillId || '').trim(),
    name: String(sk.name).trim(),
    isPassive,
    maxLevel: Math.max(1, Number(sk.maxLevel) || 5),
    requiredPlayerLevel: Math.max(1, Number(sk.requiredPlayerLevel) || 1),
    requiredSkills: Array.isArray(sk.requiredSkills)
      ? sk.requiredSkills
          .filter((reqSk) => reqSk && reqSk.skillId)
          .map((reqSk) => ({
            skillId: String(reqSk.skillId).trim(),
            skillName: String(reqSk.skillName || reqSk.skillId).trim(),
            level: Math.max(1, Number(reqSk.level) || 1),
          }))
      : [],
    requiredElements: Array.isArray(sk.requiredElements)
      ? sk.requiredElements.map((el) => String(el).trim()).filter(Boolean)
      : [],
    weaponDamagePct: normalizeScalingMetric(sk.weaponDamagePct, 0),
    cooldown: isPassive ? { base: 0, perLevel: 0 } : normalizeScalingMetric(sk.cooldown, 0),
    resourceCost: isPassive ? { base: 0, perLevel: 0 } : normalizeScalingMetric(sk.resourceCost, 0),
    passiveBonuses: Array.isArray(sk.passiveBonuses)
      ? sk.passiveBonuses
          .filter((b) => b && b.statName)
          .map((b) => ({
            statName: String(b.statName).trim(),
            base: Number(b.base) || 0,
            perLevel: Number(b.perLevel) || 0,
            unit: String(b.unit || '%').trim(),
          }))
      : [],
    description: String(sk.description).trim(),
    levelDescriptions: Array.isArray(sk.levelDescriptions)
      ? sk.levelDescriptions.map((line) => String(line).trim()).filter(Boolean)
      : [],
    clipUrl,
    clipType: inferClipType(sk.clipType, clipUrl),
  };
}

function normalizeSkills(skills = []) {
  if (!Array.isArray(skills)) return [];
  return skills
    .filter((sk) => sk && sk.name && sk.description)
    .map((sk) => buildSkillObject(sk));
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
      versionTag: String(payload.versionTag || 'patch_1.0').trim(),
      accentColor: String(payload.accentColor || '#0F766E').trim(),
      difficulty: Math.min(5, Math.max(1, Number(payload.difficulty) || 3)),
      maxHealth: Math.max(1, Number(payload.maxHealth) || 1000),
      maxResource: Math.max(1, Number(payload.maxResource) || 100),
      resourceType: normalizeResourceType(payload.resourceType),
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
    if (payload.versionTag !== undefined) doc.versionTag = String(payload.versionTag).trim();
    if (payload.accentColor !== undefined) doc.accentColor = String(payload.accentColor).trim();
    if (payload.difficulty !== undefined) {
      doc.difficulty = Math.min(5, Math.max(1, Number(payload.difficulty) || 3));
    }
    if (payload.maxHealth !== undefined) doc.maxHealth = Math.max(1, Number(payload.maxHealth) || 1000);
    if (payload.maxResource !== undefined) {
      doc.maxResource = Math.max(1, Number(payload.maxResource) || 100);
    }
    if (payload.resourceType !== undefined) {
      doc.resourceType = normalizeResourceType(payload.resourceType);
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

  // ======================== INCREMENTAL CLASS SKILLS ========================
  async addClassSkill(codeParam, skillPayload) {
    const normalizedCode = String(codeParam || '').toUpperCase().trim();
    const doc = await GameClass.findOne({ code: normalizedCode });
    if (!doc) throw createHttpError('CLASS_NOT_FOUND', 404);

    const newSkill = buildSkillObject(skillPayload);
    doc.skills.push(newSkill);
    await doc.save();

    const addedSkill = doc.skills[doc.skills.length - 1];
    return {
      class: doc.toObject(),
      addedSkill: addedSkill.toObject(),
    };
  }

  async updateClassSkill(codeParam, skillId, skillPayload) {
    const normalizedCode = String(codeParam || '').toUpperCase().trim();
    const doc = await GameClass.findOne({ code: normalizedCode });
    if (!doc) throw createHttpError('CLASS_NOT_FOUND', 404);

    const skill = doc.skills.id(skillId);
    if (!skill) throw createHttpError('SKILL_NOT_FOUND', 404);

    if (skillPayload.skillId !== undefined) skill.skillId = String(skillPayload.skillId).trim();
    if (skillPayload.name !== undefined) skill.name = String(skillPayload.name).trim();
    if (skillPayload.isPassive !== undefined) skill.isPassive = Boolean(skillPayload.isPassive);
    if (skillPayload.maxLevel !== undefined) {
      skill.maxLevel = Math.max(1, Number(skillPayload.maxLevel) || 5);
    }
    if (skillPayload.requiredPlayerLevel !== undefined) {
      skill.requiredPlayerLevel = Math.max(1, Number(skillPayload.requiredPlayerLevel) || 1);
    }
    if (skillPayload.requiredSkills !== undefined && Array.isArray(skillPayload.requiredSkills)) {
      skill.requiredSkills = skillPayload.requiredSkills
        .filter((r) => r && r.skillId)
        .map((r) => ({
          skillId: String(r.skillId).trim(),
          skillName: String(r.skillName || r.skillId).trim(),
          level: Math.max(1, Number(r.level) || 1),
        }));
    }
    if (skillPayload.requiredElements !== undefined && Array.isArray(skillPayload.requiredElements)) {
      skill.requiredElements = skillPayload.requiredElements.map((e) => String(e).trim()).filter(Boolean);
    }
    if (skillPayload.weaponDamagePct !== undefined) {
      skill.weaponDamagePct = normalizeScalingMetric(skillPayload.weaponDamagePct, 0);
    }
    if (skillPayload.cooldown !== undefined) {
      skill.cooldown = normalizeScalingMetric(skillPayload.cooldown, 0);
    }
    if (skillPayload.resourceCost !== undefined) {
      skill.resourceCost = normalizeScalingMetric(skillPayload.resourceCost, 0);
    }
    if (skillPayload.passiveBonuses !== undefined && Array.isArray(skillPayload.passiveBonuses)) {
      skill.passiveBonuses = skillPayload.passiveBonuses
        .filter((b) => b && b.statName)
        .map((b) => ({
          statName: String(b.statName).trim(),
          base: Number(b.base) || 0,
          perLevel: Number(b.perLevel) || 0,
          unit: String(b.unit || '%').trim(),
        }));
    }
    if (skillPayload.description !== undefined) {
      skill.description = String(skillPayload.description).trim();
    }
    if (skillPayload.levelDescriptions !== undefined && Array.isArray(skillPayload.levelDescriptions)) {
      skill.levelDescriptions = skillPayload.levelDescriptions
        .map((line) => String(line).trim())
        .filter(Boolean);
    }

    if (skillPayload.clipUrl !== undefined) {
      const nextUrl = String(skillPayload.clipUrl || '').trim();
      skill.clipUrl = nextUrl;
      skill.clipType = inferClipType(skillPayload.clipType, nextUrl);
    } else if (skillPayload.clipType !== undefined) {
      skill.clipType = inferClipType(skillPayload.clipType, skill.clipUrl);
    }

    await doc.save();
    return {
      class: doc.toObject(),
      updatedSkill: skill.toObject(),
    };
  }

  async deleteClassSkill(codeParam, skillId) {
    const normalizedCode = String(codeParam || '').toUpperCase().trim();
    const doc = await GameClass.findOne({ code: normalizedCode });
    if (!doc) throw createHttpError('CLASS_NOT_FOUND', 404);

    const skill = doc.skills.id(skillId);
    if (!skill) throw createHttpError('SKILL_NOT_FOUND', 404);

    skill.deleteOne();
    await doc.save();

    return {
      class: doc.toObject(),
      deletedSkillId: String(skillId),
    };
  }

  async reorderClassSkills(codeParam, skillIds = []) {
    const normalizedCode = String(codeParam || '').toUpperCase().trim();
    const doc = await GameClass.findOne({ code: normalizedCode });
    if (!doc) throw createHttpError('CLASS_NOT_FOUND', 404);

    if (!Array.isArray(skillIds) || skillIds.length === 0) {
      throw createHttpError('Danh sách skillIds không hợp lệ.', 400);
    }

    const mapById = new Map(doc.skills.map((sk) => [String(sk._id), sk]));
    const reordered = [];

    for (const id of skillIds) {
      const found = mapById.get(String(id));
      if (found) {
        reordered.push(found);
        mapById.delete(String(id));
      }
    }
    for (const remaining of mapById.values()) {
      reordered.push(remaining);
    }

    doc.skills = reordered;
    await doc.save();
    return doc.toObject();
  }
}

module.exports = new ContentService();