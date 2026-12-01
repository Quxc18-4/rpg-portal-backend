const mongoose = require('mongoose');

const scalingMetricSchema = new mongoose.Schema(
  {
    base: { type: Number, default: 0 },
    perLevel: { type: Number, default: 0 },
    levelValues: { type: [Number], default: [] },
  },
  { _id: false }
);

const requiredSkillSchema = new mongoose.Schema(
  {
    skillId: { type: String, required: true, trim: true },
    skillName: { type: String, trim: true, default: '' },
    level: { type: Number, min: 1, default: 1 },
  },
  { _id: false }
);

const passiveBonusSchema = new mongoose.Schema(
  {
    statName: { type: String, required: true, trim: true },
    base: { type: Number, default: 0 },
    perLevel: { type: Number, default: 0 },
    unit: { type: String, trim: true, default: '%' },
  },
  { _id: false }
);

const subMechanicSchema = new mongoose.Schema(
  {
    code: { type: String, trim: true, default: '' },
    name: { type: String, required: true, trim: true },
    tag: { type: String, trim: true, default: '' },
    recipe: { type: String, trim: true, default: '' },
    description: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const classSkillSchema = new mongoose.Schema(
  {
    skillId: { type: String, trim: true, default: '' },
    name: { type: String, required: true, trim: true },
    isPassive: { type: Boolean, default: false },
    maxLevel: { type: Number, min: 1, default: 5 },

    // Điều kiện mở khóa (ISkill.java)
    requiredPlayerLevel: { type: Number, min: 1, default: 1 },
    requiredSkills: { type: [requiredSkillSchema], default: [] },
    requiredElements: { type: [String], default: [] },

    weaponDamagePct: { type: scalingMetricSchema, default: () => ({ base: 0, perLevel: 0, levelValues: [] }) },
    cooldown: { type: scalingMetricSchema, default: () => ({ base: 0, perLevel: 0, levelValues: [] }) },
    resourceCost: { type: scalingMetricSchema, default: () => ({ base: 0, perLevel: 0, levelValues: [] }) },
    passiveBonuses: { type: [passiveBonusSchema], default: [] },
    subMechanics: { type: [subMechanicSchema], default: [] },

    // Mô tả tổng quan & mô tả chi tiết từng cấp (từ getDescription(level))
    description: { type: String, required: true, trim: true },
    levelDescriptions: { type: [String], default: [] },

    // Media demo kỹ năng
    clipType: {
      type: String,
      enum: ['LOCAL_VIDEO', 'YOUTUBE', 'NONE'],
      default: 'NONE',
    },
    clipUrl: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

const gameClassSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: { type: String, required: true, trim: true },
    roleTag: { type: String, required: true, trim: true },
    versionTag: { type: String, trim: true, default: 'patch_1.0' },
    accentColor: { type: String, trim: true, default: '#0F766E' },
    difficulty: { type: Number, min: 1, max: 5, default: 3 },

    // Chỉ số gốc từ classes.yml
    maxHealth: { type: Number, min: 1, default: 1000 },
    maxResource: { type: Number, min: 1, default: 100 },
    resourceType: {
      type: String,
      enum: ['STAMINA', 'MANA', 'RAGE'],
      default: 'STAMINA',
    },

    bannerUrl: { type: String, trim: true, default: '' },
    artworkUrl: { type: String, trim: true, default: '' },
    lore: { type: String, required: true, trim: true },
    stats: {
      attack: { type: Number, min: 0, max: 100, default: 70 },
      defense: { type: Number, min: 0, max: 100, default: 70 },
      mobility: { type: Number, min: 0, max: 100, default: 70 },
      control: { type: Number, min: 0, max: 100, default: 70 },
    },
    skills: { type: [classSkillSchema], default: [] },
    order: { type: Number, default: 0, index: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('GameClass', gameClassSchema);