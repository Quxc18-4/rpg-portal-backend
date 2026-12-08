const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const routes = require('./routes');
const errorHandler = require('./middlewares/error.middleware');

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  })
);
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(
  morgan('dev', {
    skip: (req, res) => req.originalUrl.startsWith('/world-tiles') && res.statusCode === 404,
  })
);
app.use(express.json());

// 1. Phục vụ tĩnh ảnh & video demo kỹ năng (hỗ trợ HTTP Range để tua video mượt)
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));

// 2. Phục vụ tĩnh tile bản đồ địa hình PNG từ plugin Squaremap
const worldTilesDir = process.env.WORLD_TILES_DIR
  ? path.resolve(process.cwd(), process.env.WORLD_TILES_DIR)
  : path.join(__dirname, '../public/world-tiles');

app.use(
  '/world-tiles',
  express.static(worldTilesDir, {
    maxAge: '5m',
    etag: true,
  }),
  (req, res) => res.status(404).end()
);

// 3. Backend REST API
app.use('/api/v1', routes);

// Chặn các route /api/v1/* không tồn tại trả về JSON 404 thay vì rơi xuống index.html
app.use('/api/v1', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found', data: null });
});

// 4. Phục vụ Frontend React (Vite dist) trên cùng cổng Backend
const frontendDistPath = path.join(__dirname, '../frontend/dist');
if (fs.existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));

  // Fallback SPA cho React Router (tránh lỗi 404 khi F5 ở /world, /market, /players/me)
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      return next();
    }
    res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
}

app.use(errorHandler);

module.exports = app;