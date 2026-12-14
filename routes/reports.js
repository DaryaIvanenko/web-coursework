const express = require('express');
const router = express.Router();
const { Report, User, Deal, Client, Product } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { runReport, ReportError, ENTITIES } = require('../services/reportEngine');
const { logActivity } = require('../mongo/activity');
const Message = require('../mongo/models/Message');

const MODELS = { Deal, Client, Product };
const MAX_SOURCE_ROWS = 10000;

const isAdminUser = (user) => user.role?.toLowerCase() === 'admin';
const withAuthor = { model: User, attributes: ['id', 'email'] };

async function findOwnedReport(req, res) {
  const report = await Report.findByPk(req.params.id);
  if (!report) {
    res.status(404).json({ error: 'Отчёт не найден' });
    return null;
  }
  if (!isAdminUser(req.user) && report.userId !== req.user.id) {
    res.status(403).json({ error: 'Нет доступа к этому отчёту' });
    return null;
  }
  return report;
}

async function executeReport(config) {
  const entity = ENTITIES[config && config.entityName];
  if (!entity) throw new ReportError('Неизвестный объект анализа');
  const rows = await MODELS[entity.model].findAll({ raw: true, limit: MAX_SOURCE_ROWS });
  return runReport(config, rows);
}

function handleRunError(res, error, label) {
  if (error instanceof ReportError) {
    return res.status(400).json({ error: error.message });
  }
  console.error(`❌ ${label}:`, error);
  return res.status(500).json({ error: 'Не удалось сформировать отчёт' });
}

router.get('/', authenticateToken, async (req, res) => {
  try {
    const where = isAdminUser(req.user) ? {} : { userId: req.user.id };
    const reports = await Report.findAll({ where, include: [withAuthor], order: [['createdAt', 'DESC']] });
    return res.json(reports);
  } catch (error) {
    console.error('❌ GET /reports:', error);
    return res.status(500).json({ error: error.message });
  }
});

router.post('/run', authenticateToken, async (req, res) => {
  try {
    return res.json(await executeReport(req.body));
  } catch (error) {
    return handleRunError(res, error, 'POST /reports/run');
  }
});

router.post('/', authenticateToken, async (req, res) => {
  try {
    const { title, entityName, selectedFields, filters, description } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Укажите название отчёта' });
    }

    const newReport = await Report.create({
      title: String(title).trim(),
      entityName: entityName || 'Продажи и Сделки',
      selectedFields: selectedFields || [],
      filters: filters || {},
      description: description || '',
      userId: req.user.id,
    });

    await logActivity(req.user, 'report.create', {
      reportId: newReport.id,
      title: newReport.title,
      entityName: newReport.entityName
    });

    return res.status(201).json({
      ...newReport.toJSON(),
      User: { id: req.user.id, email: req.user.email }
    });
  } catch (error) {
    console.error('❌ POST /reports:', error);
    return res.status(500).json({ error: error.message });
  }
});

router.get('/:id/run', authenticateToken, async (req, res) => {
  try {
    const report = await findOwnedReport(req, res);
    if (!report) return;

    const result = await executeReport({
      entityName: report.entityName,
      selectedFields: report.selectedFields,
      filters: report.filters
    });

    await logActivity(req.user, 'report.run', {
      reportId: report.id,
      title: report.title,
      matched: result.matched
    });

    return res.json({
      report: { id: report.id, title: report.title, entityName: report.entityName },
      ...result
    });
  } catch (error) {
    return handleRunError(res, error, 'GET /reports/:id/run');
  }
});

router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const report = await findOwnedReport(req, res);
    if (report) res.json(report);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const report = await findOwnedReport(req, res);
    if (!report) return;

    const { title, entityName, selectedFields, filters, description } = req.body;
    if (title !== undefined && !String(title).trim()) {
      return res.status(400).json({ error: 'Название отчёта не может быть пустым' });
    }

    await report.update({
      ...(title !== undefined && { title: String(title).trim() }),
      ...(entityName !== undefined && { entityName }),
      ...(selectedFields !== undefined && { selectedFields }),
      ...(filters !== undefined && { filters }),
      ...(description !== undefined && { description }),
    });

    await logActivity(req.user, 'report.update', { reportId: report.id, title: report.title });

    const fresh = await Report.findByPk(report.id, { include: [withAuthor] });
    return res.json(fresh);
  } catch (error) {
    console.error('❌ PUT /reports/:id:', error);
    return res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const report = await findOwnedReport(req, res);
    if (!report) return;

    const { id, title } = report;
    await report.destroy();

    try {
      await Message.deleteMany({ room: `report:${id}` });
    } catch (cleanupError) {
      console.error('⚠️ Не удалось удалить сообщения обсуждения:', cleanupError.message);
    }

    await logActivity(req.user, 'report.delete', { reportId: id, title });
    return res.json({ message: 'Отчёт удалён', id: Number(req.params.id) });
  } catch (error) {
    console.error('❌ DELETE /reports/:id:', error);
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;
