import React, { useState, useEffect, useCallback } from 'react';
import { Icon } from './Icons';
import { fetchActivity, fetchActivityStats } from '../api';
import { formatDateTime } from '../utils/reportMeta';

const ACTIONS = {
  'auth.login': { label: 'Вход в систему', tone: 'success' },
  'auth.login_failed': { label: 'Неудачная попытка входа', tone: 'danger' },
  'auth.register': { label: 'Регистрация', tone: 'indigo' },
  'report.create': { label: 'Создан отчёт', tone: 'indigo' },
  'report.update': { label: 'Изменён отчёт', tone: 'warning' },
  'report.delete': { label: 'Удалён отчёт', tone: 'danger' },
  'report.run': { label: 'Просмотр отчёта', tone: 'neutral' }
};

const actionInfo = (action) => ACTIONS[action] || { label: action, tone: 'neutral' };

const detailsOf = (item) => {
  const meta = item.meta || {};
  const parts = [];
  if (meta.title) parts.push(`«${meta.title}»`);
  if (typeof meta.matched === 'number') parts.push(`записей: ${meta.matched}`);
  return parts.join(' · ');
};

export default function ActivityView({ isAdmin }) {
  const [state, setState] = useState({ loading: true, items: [], stats: [], error: '' });
  const [filter, setFilter] = useState('all');

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const [items, stats] = await Promise.all([fetchActivity(80), fetchActivityStats()]);
      setState({ loading: false, items: items.data, stats: stats.data, error: '' });
    } catch (e) {
      setState((s) => ({
        ...s,
        loading: false,
        error: e.response?.data?.error || 'Не удалось загрузить журнал действий'
      }));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const total = state.stats.reduce((sum, s) => sum + s.count, 0);
  const visible = state.items.filter((i) => filter === 'all' || i.action === filter);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Журнал действий</h1>
          <p>{isAdmin ? 'События всех пользователей' : 'Ваши последние действия в системе'}</p>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span className="mongo-badge"><Icon name="database" size={14} /> Хранится в MongoDB</span>
          <button className="btn btn-ghost" onClick={load} disabled={state.loading}>
            <Icon name="refresh" size={16} /> Обновить
          </button>
        </div>
      </div>

      {state.error && <div className="notice notice-error" style={{ marginBottom: 16 }}>{state.error}</div>}

      <div className="activity-grid">
        <div className="card card-pad">
          <h3 style={{ fontSize: 16, marginBottom: 6 }}>Сводка по событиям</h3>
          <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 10 }}>
            Подсчитана агрегацией MongoDB ($group)
          </p>
          <div className="stat-list">
            <button
              className="stat-line"
              style={{ background: 'none', border: 'none', borderBottom: '1px solid #eef0f7', textAlign: 'left', width: '100%' }}
              onClick={() => setFilter('all')}
            >
              <span style={{ fontWeight: filter === 'all' ? 700 : 500 }}>Все события</span>
              <b>{total}</b>
            </button>
            {state.stats.map((s) => {
              const info = actionInfo(s.action);
              return (
                <button
                  key={s.action}
                  className="stat-line"
                  style={{ background: 'none', border: 'none', borderBottom: '1px solid #eef0f7', textAlign: 'left', width: '100%' }}
                  onClick={() => setFilter(s.action)}
                >
                  <span className={`badge badge-${info.tone}`} style={filter === s.action ? { outline: '2px solid var(--primary)' } : undefined}>
                    {info.label}
                  </span>
                  <b>{s.count}</b>
                </button>
              );
            })}
          </div>
        </div>

        <div className="card">
          {state.loading && state.items.length === 0 ? (
            <div className="loader"><span className="spinner" />Загружаем журнал…</div>
          ) : visible.length === 0 ? (
            <div className="empty">
              <div className="empty-icon"><Icon name="activity" size={32} /></div>
              <h3>Событий пока нет</h3>
              <p>Действия появятся здесь: входы, создание, просмотр и удаление отчётов.</p>
            </div>
          ) : (
            <div className="log-list">
              {visible.map((item) => {
                const info = actionInfo(item.action);
                return (
                  <div className="log-row" key={item.id}>
                    <span className="log-time">{formatDateTime(item.createdAt)}</span>
                    <div className="log-main">
                      <div className="log-title">
                        <span className={`badge badge-${info.tone}`}>{info.label}</span>
                      </div>
                      <div className="log-sub">
                        {item.userEmail || '—'}
                        {detailsOf(item) ? ` · ${detailsOf(item)}` : ''}
                      </div>
                    </div>
                    {item.role === 'admin' && <span className="badge badge-admin">admin</span>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
