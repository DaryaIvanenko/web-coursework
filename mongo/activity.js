const mongoose = require('mongoose');
const ActivityLog = require('./models/ActivityLog');

const logActivity = async (actor, action, meta = {}) => {
  if (mongoose.connection.readyState !== 1) return;
  try {
    await ActivityLog.create({
      action,
      userId: actor && actor.id ? actor.id : null,
      userEmail: (actor && actor.email) || '',
      role: (actor && actor.role) || '',
      meta
    });
  } catch (error) {
    console.error('⚠️ Не удалось записать событие в журнал:', error.message);
  }
};

module.exports = { logActivity };
