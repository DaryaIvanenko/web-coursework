import React, { useState, useMemo } from 'react';
import Modal from './Modal';
import { Icon } from './Icons';
import {
  ENTITIES,
  ENTITY_NAMES,
  NO_GROUP,
  entityTone,
  entityShort,
  conditionsOf,
  formatDate
} from '../utils/reportMeta';

const isTemp = (report) => String(report.id).startsWith('tmp-');

const plural = (n, [one, few, many]) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
};

export default function ReportsView({ reports, user, isAdmin, onNew, onOpen, onRename, onDelete, onChat }) {
  const [query, setQuery] = useState('');
  const [entity, setEntity] = useState('all');
  const [renaming, setRenaming] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleting, setDeleting] = useState(null);

  const counts = useMemo(() => {
    const result = {};
    for (const name of ENTITY_NAMES) result[name] = reports.filter((r) => r.entityName === name).length;
    return result;
  }, [reports]);

  const visible = reports.filter((r) => {
    if (entity !== 'all' && r.entityName !== entity) return false;
    const text = `${r.title} ${r.entityName} ${r.User?.email || ''}`.toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });

  const authorOf = (report) => {
    const ownerId = report.User?.id ?? report.userId;
    if (ownerId === user.id) return 'Вы';
    return report.User?.email || `Пользователь #${report.userId}`;
  };

  const canDelete = (report) => isAdmin || report.userId === user.id;

  const startRename = (report) => {
    setRenaming(report);
    setRenameValue(report.title);
  };

  const submitRename = (e) => {
    e.preventDefault();
    const value = renameValue.trim();
    if (value && value !== renaming.title) onRename(renaming.id, { title: value });
    setRenaming(null);
  };

  const confirmDelete = () => {
    onDelete(deleting.id);
    setDeleting(null);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Отчёты</h1>
          <p>{isAdmin ? 'Все отчёты пользователей системы' : 'Ваши сохранённые отчёты'}</p>
        </div>
        <button className="btn btn-primary" onClick={onNew}>
          <Icon name="plus" size={17} /> Новый отчёт
        </button>
      </div>

      <div className="stats">
        <div className="card stat">
          <div className="stat-icon tone-neutral"><Icon name="layers" size={22} /></div>
          <div>
            <div className="stat-value">{reports.length}</div>
            <div className="stat-label">Всего отчётов</div>
          </div>
        </div>
        {ENTITY_NAMES.map((name) => (
          <div className="card stat" key={name}>
            <div className={`stat-icon tone-${ENTITIES[name].tone}`}><Icon name={ENTITIES[name].icon} size={22} /></div>
            <div>
              <div className="stat-value">{counts[name]}</div>
              <div className="stat-label">{ENTITIES[name].short}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="toolbar">
        <div className="input-wrap">
          <span className="icon-left"><Icon name="search" size={17} /></span>
          <input
            className="input"
            placeholder="Поиск по названию, объекту или автору"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="filter-chips">
          <button className={`pill ${entity === 'all' ? 'active' : ''}`} onClick={() => setEntity('all')}>
            Все <span className="count">{reports.length}</span>
          </button>
          {ENTITY_NAMES.map((name) => (
            <button key={name} className={`pill ${entity === name ? 'active' : ''}`} onClick={() => setEntity(name)}>
              {ENTITIES[name].short} <span className="count">{counts[name]}</span>
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="card empty">
          <div className="empty-icon"><Icon name={reports.length === 0 ? 'chart' : 'search'} size={32} /></div>
          <h3>{reports.length === 0 ? 'Пока нет ни одного отчёта' : 'Ничего не найдено'}</h3>
          <p>
            {reports.length === 0
              ? 'Создайте первый отчёт в конструкторе: выберите данные, условия и посмотрите результат.'
              : 'Попробуйте изменить поисковый запрос или фильтр.'}
          </p>
          {reports.length === 0 && (
            <button className="btn btn-primary" onClick={onNew}>
              <Icon name="plus" size={17} /> Создать отчёт
            </button>
          )}
        </div>
      ) : (
        <div className="report-grid">
          {visible.map((report) => {
            const conds = conditionsOf(report.filters).length;
            const columnCount = (report.selectedFields || []).length;
            const grouped = report.filters?.groupBy && report.filters.groupBy !== NO_GROUP;
            const temp = isTemp(report);
            return (
              <article className="card report-card" key={report.id}>
                <div className="report-card-top" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className={`badge badge-${entityTone(report.entityName)}`}>
                    <Icon name={ENTITIES[report.entityName]?.icon || 'layers'} size={13} />
                    {entityShort(report.entityName)}
                  </span>
                  {temp && <span className="spinner" />}
                </div>

                <h3 className="report-title">{report.title}</h3>

                <div className="tags">
                  <span className="tag">{columnCount} {plural(columnCount, ['колонка', 'колонки', 'колонок'])}</span>
                  {conds > 0 && <span className="tag">{conds} {plural(conds, ['условие', 'условия', 'условий'])}</span>}
                  {grouped && <span className="tag">Группировка: {report.filters.groupBy}</span>}
                </div>

                <div className="report-meta">
                  <span><Icon name="user" size={14} />{authorOf(report)}</span>
                  {report.createdAt && <span><Icon name="activity" size={14} />{formatDate(report.createdAt)}</span>}
                </div>

                <div className="report-actions">
                  <button className="btn btn-primary btn-sm grow" disabled={temp} onClick={() => onOpen(report)}>
                    <Icon name="eye" size={15} /> Открыть
                  </button>
                  <button className="btn btn-soft btn-sm" disabled={temp} onClick={() => onChat(report)} title="Обсуждение">
                    <Icon name="chat" size={15} />
                  </button>
                  <button className="btn btn-ghost btn-sm" disabled={temp} onClick={() => startRename(report)} title="Переименовать">
                    <Icon name="edit" size={15} />
                  </button>
                  {canDelete(report) && (
                    <button className="btn btn-danger btn-sm" disabled={temp} onClick={() => setDeleting(report)} title="Удалить">
                      <Icon name="trash" size={15} />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {renaming && (
        <Modal
          title="Переименовать отчёт"
          onClose={() => setRenaming(null)}
          footer={
            <>
              <button className="btn btn-ghost" type="button" onClick={() => setRenaming(null)}>Отмена</button>
              <button className="btn btn-primary" type="submit" form="rename-form" disabled={!renameValue.trim()}>Сохранить</button>
            </>
          }
        >
          <form id="rename-form" onSubmit={submitRename}>
            <div className="field">
              <label htmlFor="rename-input">Новое название</label>
              <input
                id="rename-input"
                className="input"
                autoFocus
                maxLength={80}
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
              />
            </div>
          </form>
        </Modal>
      )}

      {deleting && (
        <Modal
          title="Удалить отчёт?"
          onClose={() => setDeleting(null)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setDeleting(null)}>Отмена</button>
              <button className="btn btn-danger-solid" onClick={confirmDelete}>
                <Icon name="trash" size={15} /> Удалить
              </button>
            </>
          }
        >
          <p style={{ color: 'var(--muted)' }}>
            Отчёт «{deleting.title}» и переписка в его обсуждении будут удалены без возможности восстановления.
          </p>
        </Modal>
      )}
    </>
  );
}
