const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const ApiResponse = require('../utils/apiResponse.util');

const UPLOAD_ROOT = path.resolve(__dirname, '../../../public/uploads');
const IMAGES_DIR = path.join(UPLOAD_ROOT, 'images');
const VIDEOS_DIR = path.join(UPLOAD_ROOT, 'videos');

fs.mkdirSync(IMAGES_DIR, { recursive: true });
fs.mkdirSync(VIDEOS_DIR, { recursive: true });

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm']);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // 60MB

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      return cb(null, IMAGES_DIR);
    }
    if (ALLOWED_VIDEO_MIMES.has(file.mimetype)) {
      return cb(null, VIDEOS_DIR);
    }
    return cb(new Error('UNSUPPORTED_MEDIA_TYPE'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ext || (ALLOWED_VIDEO_MIMES.has(file.mimetype) ? '.mp4' : '.png');
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `${uniqueSuffix}${safeExt}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (ALLOWED_IMAGE_MIMES.has(file.mimetype) || ALLOWED_VIDEO_MIMES.has(file.mimetype)) {
    return cb(null, true);
  }
  return cb(new Error('UNSUPPORTED_MEDIA_TYPE'));
};

const uploader = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_VIDEO_BYTES,
  },
}).single('file');

const handleMediaUpload = (req, res, next) => {
  uploader(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return ApiResponse.error(
          res,
          'Dung lượng file vượt quá giới hạn cho phép (Tối đa 10MB cho ảnh, 60MB cho video).',
          400
        );
      }
      if (err.message === 'UNSUPPORTED_MEDIA_TYPE') {
        return ApiResponse.error(
          res,
          'Định dạng file không hỗ trợ. Chỉ chấp nhận PNG, JPG, WEBP, MP4 hoặc WEBM.',
          400
        );
      }
      return ApiResponse.error(res, err.message || 'UPLOAD_FAILED', 400);
    }

    if (!req.file) {
      return ApiResponse.error(res, 'Vui lòng chọn file ảnh hoặc video để tải lên.', 400);
    }

    // Kiểm tra riêng giới hạn 10MB nếu file là ảnh
    const isImage = ALLOWED_IMAGE_MIMES.has(req.file.mimetype);
    if (isImage && req.file.size > MAX_IMAGE_BYTES) {
      fs.unlink(req.file.path, () => {});
      return ApiResponse.error(
        res,
        'Dung lượng ảnh vượt quá 10MB. Vui lòng nén ảnh hoặc dùng định dạng WEBP/JPG.',
        400
      );
    }

    req.uploadedMedia = {
      url: `/uploads/${isImage ? 'images' : 'videos'}/${req.file.filename}`,
      mediaType: isImage ? 'IMAGE' : 'VIDEO',
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
    };

    return next();
  });
};

module.exports = {
  handleMediaUpload,
  UPLOAD_ROOT,
};