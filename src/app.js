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
  })
);
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(morgan('dev'));
app.use(express.json());

// Phục vụ tĩnh ảnh & video demo kỹ năng (hỗ trợ HTTP Range để tua video mượt)
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));

app.use('/api/v1', routes);
app.use(errorHandler);

module.exports = app;