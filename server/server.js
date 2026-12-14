const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const http = require('http');
const express = require('express');
const cors = require('cors');
const { User } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { initSocket } = require('../socket');
const { connectMongo } = require('../mongo/connection');

const app = express();
const server = http.createServer(app);
initSocket(server);

app.use(cors());
app.use(express.json());

app.use('/auth', require('../routes/auth'));

app.use('/reports', authenticateToken, require('../routes/reportRoutes'));

app.use('/reports', require('../routes/reports'));

app.use('/activity', require('../routes/activity'));

app.get('/users', authenticateToken, async (req, res) => {
  try {
    const { email } = req.query;
    const where = email ? { email } : {};

    const users = await User.findAll({
      where,
      attributes: ['id', 'email', 'role', 'createdAt'],
    });
    return res.json(users);
  } catch (error) {
    console.error('❌ Ошибка GET /users:', error);
    return res.status(500).json({ error: error.message });
  }
});

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

const clientBuildPath = path.join(__dirname, '../client/dist');
app.use(express.static(clientBuildPath));

app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(clientBuildPath, 'index.html'));
});



app.use((req, res) => {
  res.status(404).json({ message: `Маршрут ${req.method} ${req.originalUrl} не найден` });
});

app.use((err, req, res, next) => {
  console.error('💥 Необработанная ошибка:', err);
  res.status(500).json({ message: 'Внутренняя ошибка сервера' });
});

const PORT = process.env.PORT || 3000;

connectMongo()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Сервер запущен на http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error('❌ Не удалось подключиться к MongoDB:', error.message);
    process.exit(1);
  });
