const { getDashboardStats } = require('../services/stats.service');

async function getStats(_req, res, next) {
  try {
    const stats = await getDashboardStats();
    return res.status(200).json({
      success: true,
      message: 'Dashboard statistics fetched',
      data: stats,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getStats };
