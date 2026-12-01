const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['UPDATE', 'EVENT', 'BALANCE', 'MAINTENANCE'],
      default: 'UPDATE',
      index: true,
    },
    versionTag: { type: String, trim: true, default: 'Patch 1.0' },
    coverImage: { type: String, trim: true, default: '' },
    summary: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    isPinned: { type: Boolean, default: false, index: true },
    authorName: { type: String, trim: true, default: 'Admin' },
    authorUuid: { type: String, trim: true, default: null },
  },
  { timestamps: true }
);

announcementSchema.index({ isPinned: -1, createdAt: -1 });

module.exports = mongoose.model('Announcement', announcementSchema);