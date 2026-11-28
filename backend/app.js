const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const generateRoutes = require('./routes/generateRoutes');
const historyRoutes = require('./routes/historyRoutes');
const healthRoutes = require('./routes/healthRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  // Security headers configured to allow Bootstrap 5 CDN, Bootstrap Icons, and Google Fonts
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            'https://cdn.jsdelivr.net',
            'https://fonts.googleapis.com',
          ],
          fontSrc: [
            "'self'",
            'https://cdn.jsdelivr.net',
            'https://fonts.gstatic.com',
            'data:',
          ],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
        },
      },
    })
  );

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false }));

  // Serve static frontend assets
  const frontendDir = path.join(__dirname, '..', 'frontend');
  app.use(express.static(frontendDir));

  // RESTful API endpoints
  app.use('/api/health', healthRoutes);
  app.use('/api/generate', generateRoutes);
  app.use('/api/history', historyRoutes);

  // Unknown /api/* endpoints return JSON 404
  app.use('/api', notFoundHandler);

  // Fallback to frontend SPA for non-API GET routes
  app.get('*', (req, res, next) => {
    if (req.method !== 'GET') return next();
    return res.sendFile(path.join(frontendDir, 'index.html'));
  });

  // Centralized error handling middleware
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
