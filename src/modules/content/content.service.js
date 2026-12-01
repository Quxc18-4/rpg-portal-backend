const contentRepository = require('./content.repository');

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
    return { base: metric, perLevel: 0, levelValues: [] };
  }
  if (metric && typeof metric === 'object') {
    return {
      base: Number(metric.base) || 0,
      perLevel: Number(metric.perLevel) || 0,
      levelValues: Array.isArray(metric.levelValues)
        ? metric.levelValues.map((v) => Number(v) || 0)
        : [],
    };
  }
  return { base: fallbackBase, perLevel: 0, levelValues: [] };
}

function normalizeResourceType(raw) {
  const upper = String(raw || 'STAMINA').toUpperCase().trim();
  return VALID_RESOURCE_TYPES.has(upper) ? upper : 'STAMINA';
}

function normalizeSubMechanics(items = []) {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && item.name && item.description)
    .map((item) => ({
      code: String(item.code || '').trim(),
      name: String(item.name).trim(),
      tag: String(item.tag || '').trim(),
      recipe: String(item.recipe || '').trim(),
      description: String(item.description).trim(),
    }));
}

function normalizeRequiredSkills(items = []) {
  if (!Array.isArray(items)) return [];
  return items
    .filter((reqSk) => reqSk && reqSk.skillId)
    .map((reqSk) => ({
      skillId: String(reqSk.skillId).trim(),
      skillName: String(reqSk.skillName || reqSk.skillId).trim(),
      level: Math.max(1, Number(reqSk.level) || 1),
    }));
}

function normalizePassiveBonuses(items = []) {
  if (!Array.isArray(items)) return [];
  return items
    .filter((b) => b && b.statName)
    .map((b) => ({
      statName: String(b.statName).trim(),
      base: Number(b.base) || 0,
      perLevel: Number(b.perLevel) || 0,
      unit: String(b.unit || '%').trim(),
    }));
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
    requiredSkills: normalizeRequiredSkills(sk.requiredSkills),
    requiredElements: Array.isArray(sk.requiredElements)
      ? sk.requiredElements.map((el) => String(el).trim()).filter(Boolean)
      : [],
    weaponDamagePct: normalizeScalingMetric(sk.weaponDamagePct, 0),
    cooldown: isPassive
      ? { base: 0, perLevel: 0, levelValues: [] }
      : normalizeScalingMetric(sk.cooldown, 0),
    resourceCost: isPassive
      ? { base: 0, perLevel: 0, levelValues: [] }
      : normalizeScalingMetric(sk.resourceCost, 0),
    passiveBonuses: normalizePassiveBonuses(sk.passiveBonuses),
    subMechanics: normalizeSubMechanics(sk.subMechanics),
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
      contentRepository.findPosts(query, { skip, limit: safeLimit }),
      contentRepository.countPosts(query),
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
    const post = await contentRepository.findPostById(id);
    if (!post) throw createHttpError('POST_NOT_FOUND', 404);
    return post;
  }

  async createPost(payload, authorUser) {
    if (!payload?.title || !payload?.summary || !payload?.content) {
      throw createHttpError('Thiếu tiêu đề, tóm tắt hoặc nội dung bài viết.', 400);
    }

    return contentRepository.createPost({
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
  }

  async updatePost(id, payload) {
    const updates = {};
    if (payload.title !== undefined) updates.title = String(payload.title).trim();
    if (payload.category !== undefined) {
      updates.category = String(payload.category).toUpperCase();
    }
    if (payload.versionTag !== undefined) updates.versionTag = String(payload.versionTag).trim();
    if (payload.coverImage !== undefined) updates.coverImage = String(payload.coverImage).trim();
    if (payload.summary !== undefined) updates.summary = String(payload.summary).trim();
    if (payload.content !== undefined) updates.content = String(payload.content);
    if (payload.isPinned !== undefined) updates.isPinned = Boolean(payload.isPinned);

    const updated = await contentRepository.updatePostById(id, updates);
    if (!updated) throw createHttpError('POST_NOT_FOUND', 404);
    return updated;
  }

  async deletePost(id) {
    const deleted = await contentRepository.deletePostById(id);
    if (!deleted) throw createHttpError('POST_NOT_FOUND', 404);
    return { id: String(deleted._id) };
  }

  // ======================== GAME CLASSES ========================
  async listClasses({ includeInactive = false } = {}) {
    const filter = includeInactive ? {} : { isActive: true };
    const classes = await contentRepository.findClasses(filter);
    return { classes };
  }

  async getClassByCode(code) {
    const normalizedCode = String(code || '').toUpperCase().trim();
    const doc = await contentRepository.findClassByCode(normalizedCode);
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

    const exists = await contentRepository.existsClassByCode(code);
    if (exists) {
      throw createHttpError(`Mã Class "${code}" đã tồn tại.`, 409);
    }

    return contentRepository.createClass({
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
  }

  async updateClass(codeParam, payload) {
    const normalizedCode = String(codeParam || '').toUpperCase().trim();
    const existing = await contentRepository.findClassByCode(normalizedCode);
    if (!existing) throw createHttpError('CLASS_NOT_FOUND', 404);

    const updates = {};
    if (payload.name !== undefined) updates.name = String(payload.name).trim();
    if (payload.roleTag !== undefined) updates.roleTag = String(payload.roleTag).trim();
    if (payload.versionTag !== undefined) updates.versionTag = String(payload.versionTag).trim();
    if (payload.accentColor !== undefined) updates.accentColor = String(payload.accentColor).trim();
    if (payload.difficulty !== undefined) {
      updates.difficulty = Math.min(5, Math.max(1, Number(payload.difficulty) || 3));
    }
    if (payload.maxHealth !== undefined) {
      updates.maxHealth = Math.max(1, Number(payload.maxHealth) || 1000);
    }
    if (payload.maxResource !== undefined) {
      updates.maxResource = Math.max(1, Number(payload.maxResource) || 100);
    }
    if (payload.resourceType !== undefined) {
      updates.resourceType = normalizeResourceType(payload.resourceType);
    }
    if (payload.bannerUrl !== undefined) updates.bannerUrl = String(payload.bannerUrl).trim();
    if (payload.artworkUrl !== undefined) updates.artworkUrl = String(payload.artworkUrl).trim();
    if (payload.lore !== undefined) updates.lore = String(payload.lore).trim();

    if (payload.stats && typeof payload.stats === 'object') {
      updates.stats = {
        attack: clampStat(payload.stats.attack, existing.stats.attack),
        defense: clampStat(payload.stats.defense, existing.stats.defense),
        mobility: clampStat(payload.stats.mobility, existing.stats.mobility),
        control: clampStat(payload.stats.control, existing.stats.control),
      };
    }

    if (payload.skills !== undefined) {
      updates.skills = normalizeSkills(payload.skills);
    }
    if (payload.order !== undefined) updates.order = Number(payload.order) || 0;
    if (payload.isActive !== undefined) updates.isActive = Boolean(payload.isActive);

    return contentRepository.updateClassByCode(normalizedCode, updates);
  }

  async deleteClass(codeParam) {
    const normalizedCode = String(codeParam || '').toUpperCase().trim();
    const deleted = await contentRepository.deleteClassByCode(normalizedCode);
    if (!deleted) throw createHttpError('CLASS_NOT_FOUND', 404);
    return { code: deleted.code };
  }

  // ======================== INCREMENTAL CLASS SKILLS ========================
  async addClassSkill(codeParam, skillPayload) {
    const normalizedCode = String(codeParam || '').toUpperCase().trim();
    const newSkill = buildSkillObject(skillPayload);

    const result = await contentRepository.addSkillToClass(normalizedCode, newSkill);
    if (!result) throw createHttpError('CLASS_NOT_FOUND', 404);

    return {
      class: result.classDoc,
      addedSkill: result.addedSkill,
    };
  }

  async updateClassSkill(codeParam, skillId, skillPayload) {
    const normalizedCode = String(codeParam || '').toUpperCase().trim();
    const existingClass = await contentRepository.findClassByCode(normalizedCode);
    if (!existingClass) throw createHttpError('CLASS_NOT_FOUND', 404);

    const existingSkill = existingClass.skills.find((sk) => String(sk._id) === String(skillId));
    if (!existingSkill) throw createHttpError('SKILL_NOT_FOUND', 404);

    const skillUpdates = {};
    if (skillPayload.skillId !== undefined) skillUpdates.skillId = String(skillPayload.skillId).trim();
    if (skillPayload.name !== undefined) skillUpdates.name = String(skillPayload.name).trim();
    if (skillPayload.isPassive !== undefined) skillUpdates.isPassive = Boolean(skillPayload.isPassive);
    if (skillPayload.maxLevel !== undefined) {
      skillUpdates.maxLevel = Math.max(1, Number(skillPayload.maxLevel) || 5);
    }
    if (skillPayload.requiredPlayerLevel !== undefined) {
      skillUpdates.requiredPlayerLevel = Math.max(1, Number(skillPayload.requiredPlayerLevel) || 1);
    }
    if (skillPayload.requiredSkills !== undefined) {
      skillUpdates.requiredSkills = normalizeRequiredSkills(skillPayload.requiredSkills);
    }
    if (skillPayload.requiredElements !== undefined && Array.isArray(skillPayload.requiredElements)) {
      skillUpdates.requiredElements = skillPayload.requiredElements
        .map((e) => String(e).trim())
        .filter(Boolean);
    }
    if (skillPayload.weaponDamagePct !== undefined) {
      skillUpdates.weaponDamagePct = normalizeScalingMetric(skillPayload.weaponDamagePct, 0);
    }
    if (skillPayload.cooldown !== undefined) {
      skillUpdates.cooldown = normalizeScalingMetric(skillPayload.cooldown, 0);
    }
    if (skillPayload.resourceCost !== undefined) {
      skillUpdates.resourceCost = normalizeScalingMetric(skillPayload.resourceCost, 0);
    }
    if (skillPayload.passiveBonuses !== undefined) {
      skillUpdates.passiveBonuses = normalizePassiveBonuses(skillPayload.passiveBonuses);
    }
    if (skillPayload.subMechanics !== undefined) {
      skillUpdates.subMechanics = normalizeSubMechanics(skillPayload.subMechanics);
    }
    if (skillPayload.description !== undefined) {
      skillUpdates.description = String(skillPayload.description).trim();
    }
    if (skillPayload.levelDescriptions !== undefined && Array.isArray(skillPayload.levelDescriptions)) {
      skillUpdates.levelDescriptions = skillPayload.levelDescriptions
        .map((line) => String(line).trim())
        .filter(Boolean);
    }

    if (skillPayload.clipUrl !== undefined) {
      const nextUrl = String(skillPayload.clipUrl || '').trim();
      skillUpdates.clipUrl = nextUrl;
      skillUpdates.clipType = inferClipType(skillPayload.clipType, nextUrl);
    } else if (skillPayload.clipType !== undefined) {
      skillUpdates.clipType = inferClipType(skillPayload.clipType, existingSkill.clipUrl);
    }

    const result = await contentRepository.updateSkillInClass(normalizedCode, skillId, skillUpdates);
    if (result.notFound === 'CLASS') throw createHttpError('CLASS_NOT_FOUND', 404);
    if (result.notFound === 'SKILL') throw createHttpError('SKILL_NOT_FOUND', 404);

    return {
      class: result.classDoc,
      updatedSkill: result.updatedSkill,
    };
  }

  async deleteClassSkill(codeParam, skillId) {
    const normalizedCode = String(codeParam || '').toUpperCase().trim();
    const result = await contentRepository.removeSkillFromClass(normalizedCode, skillId);

    if (result.notFound === 'CLASS') throw createHttpError('CLASS_NOT_FOUND', 404);
    if (result.notFound === 'SKILL') throw createHttpError('SKILL_NOT_FOUND', 404);

    return {
      class: result.classDoc,
      deletedSkillId: result.deletedSkillId,
    };
  }

  async reorderClassSkills(codeParam, skillIds = []) {
    const normalizedCode = String(codeParam || '').toUpperCase().trim();
    const doc = await contentRepository.findClassByCode(normalizedCode);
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

    return contentRepository.replaceClassSkills(normalizedCode, reordered);
  }
}

module.exports = new ContentService();