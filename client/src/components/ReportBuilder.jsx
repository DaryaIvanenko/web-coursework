import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Icon } from './Icons';
import ReportResult from './ReportResult';
import { runReportPreview } from '../api';
import {
  ENTITIES,
  ENTITY_NAMES,
  OPERATORS,
  AGGREGATES,
  NO_GROUP,
  NO_AGGREGATE,
  columnsOf,
  numericColumnsOf
} from '../utils/reportMeta';

const SORT_ASC = 'По возрастанию (ASC)';
const SORT_DESC = 'По убыванию (DESC)';

const defaultsFor = (entityName) => {
  const columns = columnsOf(entityName);
  const withoutId = columns.filter((c) => !c.startsWith('ID'));
  const numeric = numericColumnsOf(entityName);
  return {
    selected: withoutId.slice(0, 4),
    conditions: [{ column: numeric[0] || withoutId[0], operator: numeric[0] ? 'Больше (>)' : 'Содержит', value: '' }],
    groupBy: NO_GROUP,
    aggregateFunc: NO_AGGREGATE,
    aggregateColumn: numeric[0] || '',
    sortBy: columns[0],
    sortOrder: SORT_DESC
  };
};

const columnType = (entityName, column) =>
  (ENTITIES[entityName]?.columns.find((c) => c.name === column) || {}).type || 'string';

const placeholderFor = (type) => (type === 'number' ? 'Например, 500' : type === 'date' ? 'ГГГГ-ММ-ДД' : 'Введите значение');

function Section({ step, title, hint, children }) {
  return (
    <section className="card section">
      <div className="section-head">
        <div className="step">{step}</div>
        <div>
          <h3>{title}</h3>
          {hint && <p>{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export default function ReportBuilder({ onCreate }) {
  const initial = defaultsFor(ENTITY_NAMES[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [entityName, setEntityName] = useState(ENTITY_NAMES[0]);
  const [selected, setSelected] = useState(initial.selected);
  const [conditions, setConditions] = useState(initial.conditions);
  const [groupBy, setGroupBy] = useState(initial.groupBy);
  const [aggregateFunc, setAggregateFunc] = useState(initial.aggregateFunc);
  const [aggregateColumn, setAggregateColumn] = useState(initial.aggregateColumn);
  const [sortBy, setSortBy] = useState(initial.sortBy);
  const [sortOrder, setSortOrder] = useState(initial.sortOrder);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState({ loading: true, result: null, error: '' });
  const requestId = useRef(0);

  const columns = columnsOf(entityName);
  const numericColumns = numericColumnsOf(entityName);
  const needsAggregateColumn = aggregateFunc.startsWith('SUM') || aggregateFunc.startsWith('AVG');

  const filters = {
    conditions: conditions.filter((c) => String(c.value).trim() !== ''),
    groupBy,
    aggregateFunc,
    aggregateColumn,
    sortBy,
    sortOrder
  };
  const config = { entityName, selectedFields: selected, filters };
  const configKey = JSON.stringify(config);

  useEffect(() => {
    const id = ++requestId.current;
    setPreview((p) => ({ ...p, loading: true, error: '' }));
    const timer = setTimeout(async () => {
      try {
        const { data } = await runReportPreview(config);
        if (id === requestId.current) setPreview({ loading: false, result: data, error: '' });
      } catch (e) {
        if (id === requestId.current) {
          setPreview({
            loading: false,
            result: null,
            error: e.response?.data?.error || 'Не удалось сформировать предпросмотр'
          });
        }
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [configKey]);

  const changeEntity = (name) => {
    if (name === entityName) return;
    const d = defaultsFor(name);
    setEntityName(name);
    setSelected(d.selected);
    setConditions(d.conditions);
    setGroupBy(d.groupBy);
    setAggregateFunc(d.aggregateFunc);
    setAggregateColumn(d.aggregateColumn);
    setSortBy(d.sortBy);
    setSortOrder(d.sortOrder);
  };

  const toggleColumn = (name) => {
    setSelected((prev) => (prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]));
  };

  const updateCondition = (index, patch) => {
    setConditions((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  };

  const addCondition = () => {
    const first = numericColumns[0] || columns[0];
    setConditions((prev) => [...prev, { column: first, operator: 'Равно (=)', value: '' }]);
  };

  const removeCondition = (index) => {
    setConditions((prev) => (prev.length === 1 ? [{ ...prev[0], value: '' }] : prev.filter((_, i) => i !== index)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    const ok = await onCreate({
      title: title.trim(),
      description: description.trim(),
      entityName,
      selectedFields: selected,
      filters
    });
    setSaving(false);
    if (ok) {
      setTitle('');
      setDescription('');
    }
  };

  return (
    <form className="builder" onSubmit={handleSubmit}>
      <div className="builder-form">
        <Section step="1" title="Основное" hint="Название и источник данных">
          <div className="field">
            <label htmlFor="rb-title">Название отчёта</label>
            <input
              id="rb-title"
              className="input"
              value={title}
              maxLength={80}
              placeholder="Например, Крупные сделки за квартал"
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="rb-desc">Описание (необязательно)</label>
            <input
              id="rb-desc"
              className="input"
              value={description}
              maxLength={200}
              placeholder="Коротко, для чего нужен отчёт"
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="field">
            <span className="label">Объект анализа</span>
            <div className="tiles">
              {ENTITY_NAMES.map((name) => (
                <button
                  type="button"
                  key={name}
                  className={`tile ${name === entityName ? 'active' : ''}`}
                  onClick={() => changeEntity(name)}
                >
                  <span className={`stat-icon tone-${ENTITIES[name].tone}`} style={{ width: 36, height: 36, borderRadius: 11 }}>
                    <Icon name={ENTITIES[name].icon} size={18} />
                  </span>
                  <span className="tile-name">{ENTITIES[name].short}</span>
                  <span className="tile-hint">{ENTITIES[name].hint}</span>
                </button>
              ))}
            </div>
          </div>
        </Section>

        <Section step="2" title="Колонки" hint="Какие поля показать в таблице">
          <div className="col-chips">
            {columns.map((c) => (
              <button
                type="button"
                key={c}
                className={`col-chip ${selected.includes(c) ? 'active' : ''}`}
                onClick={() => toggleColumn(c)}
              >
                {selected.includes(c) && <Icon name="check" size={14} />}
                {c}
              </button>
            ))}
          </div>
        </Section>

        <Section step="3" title="Условия отбора" hint="Условия объединяются по «И». Пустые значения игнорируются">
          <div className="cond-list">
            {conditions.map((cond, index) => {
              const type = columnType(entityName, cond.column);
              return (
                <div className="cond-row" key={index}>
                  <select
                    className="select"
                    value={cond.column}
                    onChange={(e) => updateCondition(index, { column: e.target.value, value: '' })}
                  >
                    {columns.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select
                    className="select"
                    value={cond.operator}
                    onChange={(e) => updateCondition(index, { operator: e.target.value })}
                  >
                    {OPERATORS.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                  <input
                    className="input"
                    type={type === 'date' && cond.operator !== 'Содержит' ? 'date' : 'text'}
                    inputMode={type === 'number' ? 'decimal' : undefined}
                    value={cond.value}
                    placeholder={placeholderFor(type)}
                    onChange={(e) => updateCondition(index, { value: e.target.value })}
                  />
                  <button type="button" className="icon-btn" onClick={() => removeCondition(index)} aria-label="Убрать условие">
                    <Icon name="x" size={16} />
                  </button>
                </div>
              );
            })}
          </div>
          <div>
            <button type="button" className="btn btn-soft btn-sm" onClick={addCondition}>
              <Icon name="plus" size={15} /> Добавить условие
            </button>
          </div>
        </Section>

        <Section step="4" title="Группировка и итоги" hint="Необязательно: посчитайте суммы, средние или количество по группам">
          <div className="grid-2">
            <div className="field">
              <label>Группировать по</label>
              <select className="select" value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>
                <option value={NO_GROUP}>{NO_GROUP}</option>
                {columns.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Что вычислить</label>
              <select className="select" value={aggregateFunc} onChange={(e) => setAggregateFunc(e.target.value)}>
                {AGGREGATES.map((a) => <option key={a} value={a}>{a === NO_AGGREGATE ? 'Без агрегации' : a}</option>)}
              </select>
            </div>
          </div>
          {needsAggregateColumn && (
            <div className="field">
              <label>Числовая колонка для расчёта</label>
              {numericColumns.length > 0 ? (
                <select className="select" value={aggregateColumn} onChange={(e) => setAggregateColumn(e.target.value)}>
                  {numericColumns.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              ) : (
                <span className="field-error">У этого объекта нет числовых колонок: выберите COUNT</span>
              )}
            </div>
          )}
        </Section>

        <Section step="5" title="Сортировка">
          <div className="grid-2">
            <div className="field">
              <label>Сортировать по</label>
              <select className="select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                {columns.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Порядок</label>
              <div className="seg">
                <button type="button" className={sortOrder === SORT_ASC ? 'active' : ''} onClick={() => setSortOrder(SORT_ASC)}>По возрастанию</button>
                <button type="button" className={sortOrder === SORT_DESC ? 'active' : ''} onClick={() => setSortOrder(SORT_DESC)}>По убыванию</button>
              </div>
            </div>
          </div>
        </Section>

        <div className="builder-actions">
          <button type="submit" className="btn btn-primary" disabled={!title.trim() || saving}>
            {saving ? <span className="spinner" style={{ width: 16, height: 16, borderColor: 'rgba(255,255,255,.4)', borderTopColor: '#fff' }} /> : <Icon name="check" size={16} />}
            Сохранить отчёт
          </button>
          {!title.trim() && <span className="field-hint">Введите название, чтобы сохранить</span>}
        </div>
      </div>

      <aside className="card preview-card">
        <div className="preview-head">
          <h3><Icon name="eye" size={18} /> Предпросмотр</h3>
          {preview.loading && <span className="spinner" />}
        </div>
        <ReportResult
          result={preview.result}
          loading={preview.loading}
          error={preview.error}
          emptyText="Настройте отчёт слева, результат появится здесь"
        />
      </aside>
    </form>
  );
}
