const express = require('express');
const router = express.Router();
const contentController = require('./content.controller');
const { handleMediaUpload } = require('../../middlewares/upload.middleware');
const { requireAuth, requireMinRole } = require('../../middlewares/auth.middleware');

const adminOnly = [requireAuth, requireMinRole('ADMIN')];

// Upload ảnh / banner / video kỹ năng từ máy local
router.post('/upload', ...adminOnly, handleMediaUpload, contentController.uploadMedia);

// Nhật ký cập nhật & Sự kiện
router.get('/posts', contentController.getPosts);
router.get('/posts/:id', contentController.getPostDetail);
router.post('/posts', ...adminOnly, contentController.createPost);
router.put('/posts/:id', ...adminOnly, contentController.updatePost);
router.delete('/posts/:id', ...adminOnly, contentController.deletePost);

// Hồ sơ Class & Clip kỹ năng
router.get('/classes', contentController.getClasses);
router.get('/classes/:code', contentController.getClassDetail);
router.post('/classes', ...adminOnly, contentController.createClass);
router.put('/classes/:code', ...adminOnly, contentController.updateClass);
router.delete('/classes/:code', ...adminOnly, contentController.deleteClass);

module.exports = router;