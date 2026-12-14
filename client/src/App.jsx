import React, { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthPage from './components/AuthPage';
import ReportsView from './components/ReportsView';
import ReportBuilder from './components/ReportBuilder';
import ReportViewer from './components/ReportViewer';
import ActivityView from './components/ActivityView';
import ChatPanel from './components/ChatPanel';
import Toasts from './components/Toasts';
import { Icon } from './components/Icons';
import { useSocket } from './hooks/useSocket';
import { fetchReports, createReport, updateReport, deleteReport } from './api';

const errText = (e) =>
  e.response?.data?.error || e.response?.data?.message || e.message || 'Ошибка сети';

const GENERAL_CHAT = { open: true, room: 'general', title: 'Общий чат' };

const TABS = [
  { id: 'reports', label: 'Отчёты', icon: 'layers' },
  { id: 'builder', label: 'Конструктор', icon: 'plus' },
  { id: 'activity', label: 'Журнал', icon: 'activity' }
];

function MainContent() {
  const { user, token, logout, isAdmin } = useAuth();
  const { socket, connected, online, toasts, pushToast } = useSocket(user ? token : null);

  const [view, setView] = useState('reports');
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState(null);
  const [chat, setChat] = useState({ ...GENERAL_CHAT, open: false });

  const loadReports = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await fetchReports(undefined, signal);
      setReports(Array.isArray(data) ? data : []);
    } catch (e) {
      if (e.code === 'ERR_CANCELED') return;
      setError(errText(e));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    loadReports(controller.signal);
    return () => controller.abort();
  }, [user, loadReports]);

  useEffect(() => {
    document.title = user ? 'Конструктор отчётов' : 'Вход · Конструктор отчётов';
  }, [user]);

  const handleCreateReport = async (newData) => {
    const tempId = `tmp-${Date.now()}`;
    setReports((prev) => [{ ...newData, id: tempId, userId: user.id, User: { id: user.id, email: user.email } }, ...prev]);
    setView('reports');
    try {
      const { data } = await createReport(newData);
      setReports((prev) => prev.map((r) => (r.id === tempId ? data : r)));
      pushToast('Отчёт сохранён', 'connect');
      return true;
    } catch (e) {
      setReports((prev) => prev.filter((r) => r.id !== tempId));
      setView('builder');
      pushToast(`Не удалось сохранить отчёт: ${errText(e)}`, 'error');
      return false;
    }
  };

  const handleUpdateReport = async (id, changes) => {
    const backup = reports;
    setReports((prev) => prev.map((r) => (r.id === id ? { ...r, ...changes } : r)));
    try {
      const { data } = await updateReport(id, changes);
      setReports((prev) => prev.map((r) => (r.id === id ? data : r)));
    } catch (e) {
      setReports(backup);
      pushToast(`Не удалось обновить отчёт: ${errText(e)}`, 'error');
    }
  };

  const handleDeleteReport = async (id) => {
    const backup = reports;
    setReports((prev) => prev.filter((r) => r.id !== id));
    try {
      await deleteReport(id);
      setChat((c) => (c.room === `report:${id}` ? GENERAL_CHAT : c));
    } catch (e) {
      setReports(backup);
      pushToast(`Не удалось удалить отчёт: ${errText(e)}`, 'error');
    }
  };

  const handleOpenChat = (report) => {
    setChat({ open: true, room: `report:${report.id}`, title: `Обсуждение: ${report.title}` });
  };

  if (!user) return <AuthPage />;

  const initial = (user.email || '?').charAt(0);

  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          <div className="brand">
            <div className="brand-mark"><Icon name="chart" size={20} /></div>
            <span>Конструктор отчётов</span>
          </div>

          <nav className="nav">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                className={`nav-tab ${view === tab.id ? 'active' : ''}`}
                onClick={() => setView(tab.id)}
              >
                <Icon name={tab.icon} size={17} />
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>

          <div className="topbar-spacer" />

          <div className="net-state" title={connected ? 'Соединение с сервером установлено' : 'Нет соединения с сервером'}>
            <span className={`dot ${connected ? 'on' : ''}`} />
            <span>{connected ? 'Онлайн' : 'Офлайн'}</span>
          </div>

          <div className="user-chip">
            <div className="avatar">{initial}</div>
            <div className="user-info">
              <span className="user-email">{user.email}</span>
              <span className="user-role">{isAdmin ? 'Администратор' : 'Пользователь'}</span>
            </div>
            <button className="icon-btn" onClick={logout} title="Выйти" aria-label="Выйти">
              <Icon name="logout" size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="container page">
        {view === 'reports' && loading && (
          <div className="fullscreen"><div className="loader"><span className="spinner" />Загружаем отчёты…</div></div>
        )}

        {view === 'reports' && !loading && error && (
          <div className="card empty">
            <div className="empty-icon"><Icon name="x" size={32} /></div>
            <h3>Не удалось загрузить отчёты</h3>
            <p>{error}</p>
            <button className="btn btn-primary" onClick={() => loadReports()}>
              <Icon name="refresh" size={16} /> Повторить
            </button>
          </div>
        )}

        {view === 'reports' && !loading && !error && (
          <ReportsView
            reports={reports}
            user={user}
            isAdmin={isAdmin}
            onNew={() => setView('builder')}
            onOpen={setViewing}
            onRename={handleUpdateReport}
            onDelete={handleDeleteReport}
            onChat={handleOpenChat}
          />
        )}

        {view === 'builder' && (
          <>
            <div className="page-head">
              <div>
                <h1>Конструктор отчётов</h1>
                <p>Настройте источник, условия, группировку и сортировку: результат виден сразу</p>
              </div>
            </div>
            <ReportBuilder onCreate={handleCreateReport} />
          </>
        )}

        {view === 'activity' && <ActivityView isAdmin={isAdmin} />}
      </main>

      {viewing && <ReportViewer report={viewing} onClose={() => setViewing(null)} />}

      <ChatPanel
        socket={socket}
        connected={connected}
        user={user}
        online={online}
        chat={chat}
        onOpen={() => setChat((c) => ({ ...c, open: true }))}
        onClose={() => setChat((c) => ({ ...c, open: false }))}
        onGeneral={() => setChat(GENERAL_CHAT)}
      />
      <Toasts items={toasts} />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainContent />
    </AuthProvider>
  );
}
