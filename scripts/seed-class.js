// scripts/seed-class.js
// Cách dùng: node scripts/seed-class.js warrior
require('dotenv').config();
const path = require('path');
const mongoose = require('mongoose');
const GameClass = require('../src/models/gameClass.model');

async function run() {
  const classArg = String(process.argv[2] || '').toLowerCase().trim();
  if (!classArg) {
    console.error('Vui long truyen ten class. Vi du: node scripts/seed-class.js warrior');
    process.exit(1);
  }

  const dataPath = path.resolve(__dirname, `./data/${classArg}.seed.js`);
  let seedPayload;
  try {
    seedPayload = require(dataPath);
  } catch (err) {
    console.error(`Khong tim thay file du lieu tai: ${dataPath}`);
    process.exit(1);
  }

  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('Thieu bien moi truong MONGO_URI trong file .env');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log('[DB] Da ket noi MongoDB.');

  const code = String(seedPayload.code).toUpperCase().trim();
  const existing = await GameClass.findOne({ code });

  // Bao toan clipUrl / clipType da upload cho tung skillId neu ban da gan media truoc do
  const existingSkillMediaMap = new Map();
  if (existing && Array.isArray(existing.skills)) {
    for (const sk of existing.skills) {
      if (sk.skillId && sk.clipUrl) {
        existingSkillMediaMap.set(sk.skillId, {
          clipUrl: sk.clipUrl,
          clipType: sk.clipType,
        });
      }
    }
  }

  const mergedSkills = (seedPayload.skills || []).map((sk) => {
    const savedMedia = sk.skillId ? existingSkillMediaMap.get(sk.skillId) : null;
    if (!sk.clipUrl && savedMedia) {
      return { ...sk, clipUrl: savedMedia.clipUrl, clipType: savedMedia.clipType };
    }
    return sk;
  });

  const finalDoc = {
    ...seedPayload,
    code,
    bannerUrl: seedPayload.bannerUrl || existing?.bannerUrl || '',
    artworkUrl: seedPayload.artworkUrl || existing?.artworkUrl || '',
    skills: mergedSkills,
  };

  await GameClass.findOneAndUpdate(
    { code },
    { $set: finalDoc },
    { upsert: true, new: true, runValidators: true }
  );

  console.log(`[SUCCESS] Da nap xong Class "${code}" (${finalDoc.name}) voi ${mergedSkills.length} ky nang!`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('[ERROR]', err);
  process.exit(1);
});