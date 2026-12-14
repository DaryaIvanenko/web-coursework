const express = require('express');
const ActivityLog = require('../mongo/models/ActivityLog');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

const isAdminUser = (user) => String(user.role).toLowerCase() === 'admin';
const scopeFor = (user) => (isAdminUser(user) ? {} : { userId: user.id });

router.get('/', authenticateToken, async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
    const filter = scopeFor(req.user);
    if (req.query.action) filter.action = String(req.query.action);

    const items = await ActivityLog.find(filter).sort({ createdAt: -1 }).limit(limit);
    return res.json(items);
  } catch (error) {
    console.error('❌ GET /activity:', error);
    return res.status(500).json({ error: 'Не удалось получить журнал действий' });
  }
});

router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const stats = await ActivityLog.aggregate([
      { $match: scopeFor(req.user) },
      { $group: { _id: '$action', count: { $sum: 1 }, last: { $max: '$createdAt' } } },
      { $sort: { count: -1 } }
    ]);
    return res.json(stats.map((s) => ({ action: s._id, count: s.count, last: s.last })));
  } catch (error) {
    console.error('❌ GET /activity/stats:', error);
    return res.status(500).json({ error: 'Не удалось получить статистику журнала' });
  }
});

module.exports = router;
