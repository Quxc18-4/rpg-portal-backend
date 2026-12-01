const Announcement = require('../../models/announcement.model');
const GameClass = require('../../models/gameClass.model');

class ContentRepository {
  // ======================== ANNOUNCEMENTS ========================
  async findPosts(query, { skip, limit }) {
    return Announcement.find(query)
      .sort({ isPinned: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
  }

  async countPosts(query) {
    return Announcement.countDocuments(query);
  }

  async findPostById(id) {
    return Announcement.findById(id).lean();
  }

  async createPost(data) {
    const doc = await Announcement.create(data);
    return doc.toObject();
  }

  async updatePostById(id, updates) {
    return Announcement.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();
  }

  async deletePostById(id) {
    return Announcement.findByIdAndDelete(id).lean();
  }

  // ======================== GAME CLASSES ========================
  async findClasses(filter) {
    return GameClass.find(filter)
      .sort({ order: 1, createdAt: 1 })
      .lean();
  }

  async findClassByCode(code) {
    return GameClass.findOne({ code }).lean();
  }

  async existsClassByCode(code) {
    const exists = await GameClass.exists({ code });
    return Boolean(exists);
  }

  async createClass(data) {
    const doc = await GameClass.create(data);
    return doc.toObject();
  }

  async updateClassByCode(code, updates) {
    return GameClass.findOneAndUpdate(
      { code },
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();
  }

  async deleteClassByCode(code) {
    return GameClass.findOneAndDelete({ code }).lean();
  }

  // ======================== CLASS SKILLS ========================
  async addSkillToClass(code, skillData) {
    const doc = await GameClass.findOne({ code });
    if (!doc) return null;

    doc.skills.push(skillData);
    await doc.save();

    const addedSkill = doc.skills[doc.skills.length - 1];
    return {
      classDoc: doc.toObject(),
      addedSkill: addedSkill.toObject(),
    };
  }

  async updateSkillInClass(code, skillId, skillUpdates) {
    const doc = await GameClass.findOne({ code });
    if (!doc) return { notFound: 'CLASS' };

    const skill = doc.skills.id(skillId);
    if (!skill) return { notFound: 'SKILL' };

    Object.assign(skill, skillUpdates);
    await doc.save();

    return {
      classDoc: doc.toObject(),
      updatedSkill: skill.toObject(),
    };
  }

  async removeSkillFromClass(code, skillId) {
    const doc = await GameClass.findOne({ code });
    if (!doc) return { notFound: 'CLASS' };

    const skill = doc.skills.id(skillId);
    if (!skill) return { notFound: 'SKILL' };

    skill.deleteOne();
    await doc.save();

    return {
      classDoc: doc.toObject(),
      deletedSkillId: String(skillId),
    };
  }

  async replaceClassSkills(code, orderedSkills) {
    return GameClass.findOneAndUpdate(
      { code },
      { $set: { skills: orderedSkills } },
      { new: true, runValidators: true }
    ).lean();
  }
}

module.exports = new ContentRepository();