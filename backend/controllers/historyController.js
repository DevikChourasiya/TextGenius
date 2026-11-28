const Generation = require('../models/Generation');
const { isDatabaseConnected } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');

function ensureDatabase(next) {
  if (!isDatabaseConnected()) {
    next(
      new AppError(
        'MongoDB is not connected. Start MongoDB or configure MONGODB_URI in .env to use Generation History.',
        503,
        'DATABASE_UNAVAILABLE'
      )
    );
    return false;
  }
  return true;
}

/**
 * Escapes special RegExp characters for safe case-insensitive search queries.
 */
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/history
 * Returns paginated, filterable, searchable generation history sorted newest-first.
 */
async function getHistory(req, res, next) {
  if (!ensureDatabase(next)) return;

  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 12));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.contentType && req.query.contentType !== 'all') {
      filter.contentType = req.query.contentType;
    }
    if (req.query.tone && req.query.tone !== 'all') {
      filter.tone = req.query.tone;
    }
    if (req.query.search && req.query.search.trim().length > 0) {
      const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ prompt: regex }, { generatedContent: regex }];
    }

    const [items, total] = await Promise.all([
      Generation.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Generation.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/history/stats
 * Returns aggregate metrics for the Home / Dashboard view.
 */
async function getHistoryStats(req, res, next) {
  if (!ensureDatabase(next)) return;

  try {
    const [totals, typeBreakdown, recentItems] = await Promise.all([
      Generation.aggregate([
        {
          $group: {
            _id: null,
            totalGenerations: { $sum: 1 },
            totalWords: { $sum: '$wordCount' },
            totalChars: { $sum: '$charCount' },
          },
        },
      ]),
      Generation.aggregate([
        { $group: { _id: '$contentType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Generation.find({}).sort({ createdAt: -1 }).limit(5).lean(),
    ]);

    const summary = totals[0] || {
      totalGenerations: 0,
      totalWords: 0,
      totalChars: 0,
    };

    const topContentType = typeBreakdown[0]?._id || null;

    return res.status(200).json({
      success: true,
      data: {
        totalGenerations: summary.totalGenerations,
        totalWords: summary.totalWords,
        totalChars: summary.totalChars,
        topContentType,
        byContentType: typeBreakdown.map((entry) => ({
          contentType: entry._id,
          count: entry.count,
        })),
        recent: recentItems,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/history/:id
 * Retrieves a single generation record by MongoDB ID.
 */
async function getHistoryItemById(req, res, next) {
  if (!ensureDatabase(next)) return;

  try {
    const item = await Generation.findById(req.params.id).lean();
    if (!item) {
      return next(new AppError('Generation record not found.', 404, 'RECORD_NOT_FOUND'));
    }

    return res.status(200).json({
      success: true,
      data: item,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/history/:id
 * Deletes a single generation record by MongoDB ID.
 */
async function deleteHistoryItem(req, res, next) {
  if (!ensureDatabase(next)) return;

  try {
    const deleted = await Generation.findByIdAndDelete(req.params.id).lean();
    if (!deleted) {
      return next(new AppError('Generation record not found.', 404, 'RECORD_NOT_FOUND'));
    }

    return res.status(200).json({
      success: true,
      message: 'Generation deleted successfully.',
      data: { id: req.params.id },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/history
 * Clears all saved generation history records.
 */
async function clearHistory(req, res, next) {
  if (!ensureDatabase(next)) return;

  try {
    const result = await Generation.deleteMany({});
    return res.status(200).json({
      success: true,
      message: `Cleared ${result.deletedCount} history item(s).`,
      data: { deletedCount: result.deletedCount },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getHistory,
  getHistoryStats,
  getHistoryItemById,
  deleteHistoryItem,
  clearHistory,
};
