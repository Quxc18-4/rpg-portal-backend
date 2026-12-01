const express = require('express');
const router = express.Router();
const contentController = require('./content.controller');
const { handleMediaUpload } = require('../../middlewares/upload.middleware');
const { requireAuth, requireMinRole } = require('../../middlewares/auth.middleware');

const adminOnly = [requireAuth, requireMinRole('ADMIN')];

// Upload ảnh / banner / video kỹ năng (tự phân nhánh thư mục theo version, scope, classCode)
router.post('/upload', ...adminOnly, handleMediaUpload, contentController.uploadMedia);

// Nhật ký cập nhật & Sự kiện
router.get('/posts', contentController.getPosts);
router.get('/posts/:id', contentController.getPostDetail);
router.post('/posts', ...adminOnly, contentController.createPost);
router.put('/posts/:id', ...adminOnly, contentController.updatePost);
router.delete('/posts/:id', ...adminOnly, contentController.deletePost);

// Hồ sơ Class
router.get('/classes', contentController.getClasses);
router.get('/classes/:code', contentController.getClassDetail);
router.post('/classes', ...adminOnly, contentController.createClass);
router.put('/classes/:code', ...adminOnly, contentController.updateClass);
router.patch('/classes/:code', ...adminOnly, contentController.updateClass);
router.delete('/classes/:code', ...adminOnly, contentController.deleteClass);

// Quản lý từng Skill riêng lẻ bên trong Class
router.post('/classes/:code/skills', ...adminOnly, contentController.addClassSkill);
router.patch('/classes/:code/skills/reorder', ...adminOnly, contentController.reorderClassSkills);
router.patch('/classes/:code/skills/:skillId', ...adminOnly, contentController.updateClassSkill);
router.delete('/classes/:code/skills/:skillId', ...adminOnly, contentController.deleteClassSkill);

module.exports = router;