const mongoose = require('mongoose');

const classSkillSchema = new mongoose.Schema(
  {
    slotKey: { type: String, required: true, trim: true }, // VD: "Chuột Phải", "Shift + F", "Ultimate"
    name: { type: String, required: true, trim: true },
    cooldown: { type: String, trim: true, default: '8s' },
    manaCost: { type: String, trim: true, default: '25 MP' },
    description: { type: String, required: true, trim: true },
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
    accentColor: { type: String, trim: true, default: '#0F766E' },
    difficulty: { type: Number, min: 1, max: 5, default: 3 },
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