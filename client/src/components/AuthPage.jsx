import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { loginRequest, registerRequest } from '../api';
import { Icon } from './Icons';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STRENGTH_LABELS = ['Слишком короткий', 'Слабый', 'Средний', 'Хороший', 'Надёжный'];

const strengthOf = (password) => {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Za-zА-Яа-яЁё]/.test(password) && /\d/.test(password)) score += 1;
  if (/[^A-Za-zА-Яа-яЁё0-9]/.test(password) || (/[a-zа-яё]/.test(password) && /[A-ZА-ЯЁ]/.test(password))) score += 1;
  return score;
};

export default function AuthPage() {
  const { login } = useAuth();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState('');

  const isRegister = mode === 'register';
  const minLength = isRegister ? 6 : 1;
  const emailValid = EMAIL_RE.test(email.trim());
  const passwordValid = password.length >= minLength;
  const confirmValid = !isRegister || confirm === password;

  const errors = {};
  if (touched) {
    if (!emailValid) errors.email = 'Введите корректный email';
    if (!passwordValid) errors.password = isRegister ? 'Минимум 6 символов' : 'Введите пароль';
    if (!confirmValid) errors.confirm = 'Пароли не совпадают';
  }

  const switchMode = (next) => {
    setMode(next);
    setTouched(false);
    setServerError('');
    setConfirm('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    setServerError('');
    if (!emailValid || !passwordValid || !confirmValid) return;

    setLoading(true);
    try {
      const request = isRegister ? registerRequest : loginRequest;
      const { data } = await request({ email: email.trim(), password });
      login(data.user, data.token);
    } catch (err) {
      setServerError(err.response?.data?.message || 'Не удалось связаться с сервером');
    } finally {
      setLoading(false);
    }
  };

  const strength = strengthOf(password);

  return (
    <div className="auth">
      <aside className="auth-hero">
        <div className="brand">
          <div className="brand-mark"><Icon name="chart" size={20} /></div>
          <span>Конструктор отчётов</span>
        </div>

        <div>
          <h1>Отчёты по вашим данным — за пару кликов</h1>
          <p className="lead">
            Выбирайте источник, настраивайте условия отбора, группировку и сортировку, а результат смотрите сразу.
          </p>
          <div className="features">
            <div className="feature">
              <div className="feature-icon"><Icon name="filter" size={20} /></div>
              <div><b>Гибкие фильтры</b><span>Несколько условий, группировка, SUM / AVG / COUNT</span></div>
            </div>
            <div className="feature">
              <div className="feature-icon"><Icon name="chat" size={20} /></div>
              <div><b>Обсуждение в реальном времени</b><span>Общий чат и отдельная комната для каждого отчёта</span></div>
            </div>
            <div className="feature">
              <div className="feature-icon"><Icon name="database" size={20} /></div>
              <div><b>Две базы данных</b><span>PostgreSQL для данных, MongoDB для чата и журнала действий</span></div>
            </div>
          </div>
        </div>

        <div className="auth-foot">Курсовой проект · ИТиВП</div>
      </aside>

      <main className="auth-panel">
        <div className="card auth-card">
          <div className="seg auth-tabs">
            <button type="button" className={!isRegister ? 'active' : ''} onClick={() => switchMode('login')}>Вход</button>
            <button type="button" className={isRegister ? 'active' : ''} onClick={() => switchMode('register')}>Регистрация</button>
          </div>

          <h2>{isRegister ? 'Создайте аккаунт' : 'С возвращением!'}</h2>
          <p className="sub">
            {isRegister ? 'Это займёт меньше минуты' : 'Войдите, чтобы продолжить работу с отчётами'}
          </p>

          {serverError && (
            <div className="notice notice-error" style={{ marginBottom: 16 }}>{serverError}</div>
          )}

          <form onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <div className="input-wrap">
                <span className="icon-left"><Icon name="mail" size={17} /></span>
                <input
                  id="auth-email"
                  className="input"
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {errors.email && <span className="field-error">{errors.email}</span>}
            </div>

            <div className="field">
              <label htmlFor="auth-password">Пароль</label>
              <div className="input-wrap has-right">
                <span className="icon-left"><Icon name="lock" size={17} /></span>
                <input
                  id="auth-password"
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder={isRegister ? 'Не менее 6 символов' : 'Введите пароль'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="icon-btn icon-right"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                >
                  <Icon name={showPassword ? 'eyeOff' : 'eye'} size={17} />
                </button>
              </div>
              {isRegister && password && (
                <>
                  <div className="strength">
                    {[1, 2, 3, 4].map((n) => (
                      <i key={n} className={strength >= n ? `on-${strength}` : ''} />
                    ))}
                  </div>
                  <span className="field-hint">Надёжность: {STRENGTH_LABELS[strength]}</span>
                </>
              )}
              {errors.password && <span className="field-error">{errors.password}</span>}
            </div>

            {isRegister && (
              <div className="field">
                <label htmlFor="auth-confirm">Повторите пароль</label>
                <div className="input-wrap">
                  <span className="icon-left"><Icon name="lock" size={17} /></span>
                  <input
                    id="auth-confirm"
                    className="input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Ещё раз пароль"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </div>
                {errors.confirm && <span className="field-error">{errors.confirm}</span>}
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
              {loading ? <span className="spinner" style={{ width: 16, height: 16, borderColor: 'rgba(255,255,255,.4)', borderTopColor: '#fff' }} /> : null}
              {isRegister ? 'Зарегистрироваться' : 'Войти'}
            </button>
          </form>

          <p className="switch-line">
            {isRegister ? 'Уже есть аккаунт? ' : 'Нет аккаунта? '}
            <button type="button" className="link-btn" onClick={() => switchMode(isRegister ? 'login' : 'register')}>
              {isRegister ? 'Войти' : 'Зарегистрироваться'}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
