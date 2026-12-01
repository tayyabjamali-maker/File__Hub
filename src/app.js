const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');

const env = require('./configs/env');
const AppError = require('./utils/AppError');
const { notFound, errorHandler } = require('./middleware/error.middleware');
const authRoutes = require('./routes/auth.routes');
const shareRoutes = require('./routes/share.routes');
const fileRoutes = require('./routes/file.routes');
const adminRoutes = require('./routes/admin.routes');

const app = express();
app.set('trust proxy', 1);


// Security headers
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// Only our frontend is allowed to call this API
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.clientUrls.includes(origin)) {
        return callback(null, true);
      }
      callback(new AppError('Not allowed by CORS', 403));
    },
    credentials: true,
  })
);

// General rate limit for every route
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests, please try again later' },
  })
);

app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

// Simple route to check that the server is running
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'FileHub API is running' });
});

// Authentication routes
app.use('/api/auth', authRoutes);

// Sharing routes (owner routes and public link routes)
app.use('/api', shareRoutes);

// File management routes
app.use('/api/files', fileRoutes);

// Admin routes (admin role only)
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
