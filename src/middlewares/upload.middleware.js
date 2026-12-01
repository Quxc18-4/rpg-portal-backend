const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const ApiResponse = require('../utils/apiResponse.util');

const UPLOAD_ROOT = path.resolve(__dirname, '../../public/uploads');
fs.mkdirSync(UPLOAD_ROOT, { recursive: true });

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm']);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // 60MB

function slugifySegment(raw, { allowDot = false, fallback = 'item' } = {}) {
  if (!raw || typeof raw !== 'string') return fallback;
  let str = raw
    .trim()
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const pattern = allowDot ? /[^a-z0-9._-]+/g : /[^a-z0-9_-]+/g;
  str = str
    .replace(pattern, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '');

  return str || fallback;
}

function resolveUploadFolder(req, isImage) {
  const mediaRoot = isImage ? 'img' : 'video';

  const rawVersion = req.query?.version || req.body?.version || req.body?.versionTag || 'general';
  const versionSlug = slugifySegment(String(rawVersion), {
    allowDot: true,
    fallback: 'general',
  });

  const rawScope = String(req.query?.scope || req.body?.scope || '').toLowerCase().trim();
  const rawClassCode = req.query?.classCode || req.body?.classCode || '';

  const segments = [mediaRoot, versionSlug];

  if (rawScope === 'classes' || rawClassCode) {
    segments.push('classes');
    if (rawClassCode) {
      segments.push(slugifySegment(String(rawClassCode), { fallback: 'common' }));
    }
  } else if (rawScope === 'posts') {
    segments.push('posts');
  } else if (rawScope) {
    segments.push(slugifySegment(rawScope, { fallback: 'general' }));
  } else {
    segments.push('general');
  }

  return segments;
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const isImage = ALLOWED_IMAGE_MIMES.has(file.mimetype);
    const isVideo = ALLOWED_VIDEO_MIMES.has(file.mimetype);

    if (!isImage && !isVideo) {
      return cb(new Error('UNSUPPORTED_MEDIA_TYPE'));
    }

    const folderSegments = resolveUploadFolder(req, isImage);
    const targetDir = path.join(UPLOAD_ROOT, ...folderSegments);

    try {
      fs.mkdirSync(targetDir, { recursive: true });
      req._uploadFolderSegments = folderSegments;
      return cb(null, targetDir);
    } catch (err) {
      return cb(err);
    }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ext || (ALLOWED_VIDEO_MIMES.has(file.mimetype) ? '.mp4' : '.png');

    const rawAssetName =
      req.query?.assetName ||
      req.body?.assetName ||
      req.query?.skillName ||
      req.body?.skillName ||
      path.basename(file.originalname || 'media', ext);

    const baseSlug = slugifySegment(String(rawAssetName), { fallback: 'media' });
    const shortHash = crypto.randomBytes(2).toString('hex');

    cb(null, `${baseSlug}_${shortHash}${safeExt}`);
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

    const isImage = ALLOWED_IMAGE_MIMES.has(req.file.mimetype);
    if (isImage && req.file.size > MAX_IMAGE_BYTES) {
      fs.unlink(req.file.path, () => {});
      return ApiResponse.error(
        res,
        'Dung lượng ảnh vượt quá 10MB. Vui lòng nén ảnh hoặc dùng định dạng WEBP/JPG.',
        400
      );
    }

    const folderSegments = req._uploadFolderSegments || resolveUploadFolder(req, isImage);
    const relativePath = [...folderSegments, req.file.filename].join('/');

    req.uploadedMedia = {
      url: `/uploads/${relativePath}`,
      folder: folderSegments.join('/'),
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