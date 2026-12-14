const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { JWT_SECRET } = require('../config/jwt');
const { logActivity } = require('../mongo/activity');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const normalizeEmail = (value) => String(value || '').trim().toLowerCase();

const issueSession = (user) => ({
  token: jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '1h' }),
  user: { id: user.id, email: user.email, role: user.role }
});

const verifyPassword = async (user, password) => {
  const stored = user.passwordHash || user.password;
  if (!stored) return false;
  if (/^\$2[aby]\$/.test(stored)) return bcrypt.compare(password, stored);
  if (stored !== password) return false;
  user.passwordHash = await bcrypt.hash(password, 10);
  await user.save();
  return true;
};

router.post('/register', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');

    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ message: 'Введите корректный email' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Пароль должен содержать не менее 6 символов' });
    }
    if (password.length > 72) {
      return res.status(400).json({ message: 'Пароль не должен быть длиннее 72 символов' });
    }

    const existing = await User.findOne({ where: { email } });
    if (existing) {
      return res.status(409).json({ message: 'Пользователь с таким email уже существует' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ email, passwordHash, role: 'user' });

    await logActivity(user, 'auth.register');
    return res.status(201).json(issueSession(user));
  } catch (error) {
    console.error('💥 Ошибка регистрации:', error);
    return res.status(500).json({ message: 'Ошибка сервера при регистрации' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');

    const user = await User.findOne({ where: { email } });
    if (!user || !(await verifyPassword(user, password))) {
      await logActivity({ email }, 'auth.login_failed');
      return res.status(401).json({ message: 'Неверный email или пароль' });
    }

    await logActivity(user, 'auth.login');
    return res.json(issueSession(user));
  } catch (error) {
    console.error('💥 Ошибка сервера при входе:', error);
    return res.status(500).json({ message: 'Ошибка сервера при авторизации' });
  }
});

module.exports = router;
