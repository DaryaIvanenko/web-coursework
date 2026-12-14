const ENTITIES = {
  'Продажи и Сделки': {
    model: 'Deal',
    fields: {
      'ID сделки': { key: 'id', type: 'number' },
      'Сумма продажи': { key: 'amount', type: 'number' },
      'Количество товаров': { key: 'quantity', type: 'number' },
      'Скидка (%)': { key: 'discount', type: 'number' },
      'Статус сделки': { key: 'status', type: 'string' },
      'Дата продажи': { key: 'dealDate', type: 'date' }
    }
  },
  'Клиенты': {
    model: 'Client',
    fields: {
      'ID клиента': { key: 'id', type: 'number' },
      'Имя': { key: 'name', type: 'string' },
      'Email': { key: 'email', type: 'string' },
      'Город': { key: 'city', type: 'string' },
      'Дата регистрации': { key: 'registrationDate', type: 'date' }
    }
  },
  'Товары': {
    model: 'Product',
    fields: {
      'ID товара': { key: 'id', type: 'number' },
      'Название товара': { key: 'title', type: 'string' },
      'Категория': { key: 'category', type: 'string' },
      'Цена': { key: 'price', type: 'number' },
      'Остаток на складе': { key: 'stock', type: 'number' }
    }
  }
};

const OPERATORS = [
  'Равно (=)',
  'Не равно (!=)',
  'Больше (>)',
  'Больше или равно (>=)',
  'Меньше (<)',
  'Меньше или равно (<=)',
  'Содержит'
];

const AGGREGATES = {
  'SUM (Сумма)': 'SUM',
  'AVG (Среднее)': 'AVG',
  'COUNT (Количество)': 'COUNT'
};

const MAX_ROWS = 1000;

class ReportError extends Error {}

const pad = (n) => String(n).padStart(2, '0');

const toNumber = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (value === null || value === undefined) return null;
  const text = String(value).replace(/\s/g, '').replace(',', '.');
  if (text === '') return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
};

const toIsoDate = (value) => {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  }
  const text = String(value).trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(text);
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  return null;
};

const convert = (value, type) => {
  if (type === 'number') return toNumber(value);
  if (type === 'date') return toIsoDate(value);
  return value === null || value === undefined ? '' : String(value);
};

const asText = (value) => (value === null || value === undefined ? '' : String(value));

const compareValues = (a, b, type) => {
  const aEmpty = a === null || a === undefined || a === '';
  const bEmpty = b === null || b === undefined || b === '';
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;
  if (type === 'number') return a - b;
  return String(a).localeCompare(String(b), 'ru', { sensitivity: 'base', numeric: true });
};

const applyOperator = (operator, order) => {
  switch (operator) {
    case 'Равно (=)': return order === 0;
    case 'Не равно (!=)': return order !== 0;
    case 'Больше (>)': return order > 0;
    case 'Больше или равно (>=)': return order >= 0;
    case 'Меньше (<)': return order < 0;
    case 'Меньше или равно (<=)': return order <= 0;
    default: return false;
  }
};

const buildMatcher = (condition, type) => {
  const { column, operator } = condition;
  const raw = condition.value;

  if (operator === 'Содержит') {
    const needle = asText(raw).trim().toLowerCase();
    return (value) => asText(value).toLowerCase().includes(needle);
  }

  if (type === 'number') {
    const target = toNumber(raw);
    if (target === null) {
      throw new ReportError(`Для колонки «${column}» нужно ввести число`);
    }
    return (value) => value !== null && applyOperator(operator, value - target);
  }

  if (type === 'date') {
    const target = toIsoDate(raw);
    if (!target) {
      throw new ReportError(`Для колонки «${column}» введите дату в формате ГГГГ-ММ-ДД или ДД.ММ.ГГГГ`);
    }
    return (value) => value !== null && applyOperator(operator, compareValues(value, target, 'date'));
  }

  const target = asText(raw).trim().toLowerCase();
  return (value) => {
    const text = asText(value).toLowerCase();
    if (operator === 'Равно (=)') return text === target;
    if (operator === 'Не равно (!=)') return text !== target;
    return applyOperator(operator, text.localeCompare(target, 'ru', { sensitivity: 'base', numeric: true }));
  };
};

const normalizeConditions = (filters, fields) => {
  const list = Array.isArray(filters.conditions)
    ? filters.conditions
    : filters.column
      ? [{ column: filters.column, operator: filters.operator, value: filters.value }]
      : [];

  const result = [];
  for (const item of list) {
    if (!item) continue;
    const value = item.value === undefined || item.value === null ? '' : String(item.value).trim();
    if (value === '') continue;
    if (!fields[item.column]) {
      throw new ReportError(`Колонка «${item.column}» не относится к выбранному объекту`);
    }
    const operator = OPERATORS.includes(item.operator) ? item.operator : 'Равно (=)';
    result.push({ column: item.column, operator, value });
  }
  return result;
};

const pickAggregateColumn = (requested, selected, groupColumn, fields) => {
  const isUsable = (name) => fields[name] && fields[name].type === 'number' && !/^ID/.test(name) && name !== groupColumn;
  if (requested && isUsable(requested)) return requested;
  const fromSelected = selected.find(isUsable);
  if (fromSelected) return fromSelected;
  return Object.keys(fields).find(isUsable) || null;
};

const round = (n) => Math.round(n * 100) / 100;

const runReport = (config, sourceRows) => {
  const entity = ENTITIES[config && config.entityName];
  if (!entity) throw new ReportError('Неизвестный объект анализа');

  const fields = entity.fields;
  const allColumns = Object.keys(fields);
  const filters = config.filters && typeof config.filters === 'object' ? config.filters : {};
  const selected = (Array.isArray(config.selectedFields) ? config.selectedFields : []).filter((c) => fields[c]);
  const conditions = normalizeConditions(filters, fields);

  const typed = sourceRows.map((row) => {
    const out = {};
    for (const column of allColumns) {
      const { key, type } = fields[column];
      out[column] = convert(row[key], type);
    }
    return out;
  });

  const matchers = conditions.map((c) => ({ column: c.column, test: buildMatcher(c, fields[c.column].type) }));
  const filtered = typed.filter((row) => matchers.every((m) => m.test(row[m.column])));

  const groupColumn = fields[filters.groupBy] ? filters.groupBy : null;
  let aggregate = AGGREGATES[filters.aggregateFunc] || null;
  if (groupColumn && !aggregate) aggregate = 'COUNT';

  const direction = filters.sortOrder && filters.sortOrder.includes('DESC') ? -1 : 1;
  const sortColumn = fields[filters.sortBy] ? filters.sortBy : null;

  const meta = {
    entityName: config.entityName,
    totalRows: typed.length,
    matched: filtered.length,
    conditions,
    grouped: Boolean(aggregate),
    aggregate: null,
    truncated: false
  };

  if (!aggregate) {
    const columns = selected.length > 0 ? selected : allColumns;
    const ordered = sortColumn
      ? [...filtered].sort((a, b) => direction * compareValues(a[sortColumn], b[sortColumn], fields[sortColumn].type))
      : filtered;
    const projected = ordered.map((row) => {
      const out = {};
      for (const column of columns) out[column] = row[column];
      return out;
    });
    meta.truncated = projected.length > MAX_ROWS;
    return { ...meta, columns, rows: projected.slice(0, MAX_ROWS) };
  }

  let aggregateColumn = null;
  if (aggregate !== 'COUNT') {
    aggregateColumn = pickAggregateColumn(filters.aggregateColumn, selected, groupColumn, fields);
    if (!aggregateColumn) {
      throw new ReportError('Для SUM и AVG нужна числовая колонка (например, сумма, цена, количество)');
    }
  }

  const label = aggregate === 'COUNT'
    ? 'Количество записей'
    : `${aggregate === 'SUM' ? 'Сумма' : 'Среднее'}: ${aggregateColumn}`;

  const buckets = new Map();
  for (const row of filtered) {
    const key = groupColumn ? row[groupColumn] : '__all__';
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(row);
  }
  if (!groupColumn && buckets.size === 0) buckets.set('__all__', []);

  const rows = [];
  for (const [key, items] of buckets) {
    const out = {};
    if (groupColumn) out[groupColumn] = key === '' ? '—' : key;
    if (aggregate === 'COUNT') {
      out[label] = items.length;
    } else {
      const values = items.map((r) => r[aggregateColumn]).filter((v) => v !== null);
      const sum = values.reduce((acc, v) => acc + v, 0);
      out[label] = aggregate === 'SUM' ? round(sum) : values.length ? round(sum / values.length) : 0;
      out['Записей'] = items.length;
    }
    rows.push(out);
  }

  const columns = Object.keys(rows[0] || (groupColumn ? { [groupColumn]: 1, [label]: 1 } : { [label]: 1 }));
  const resultTypes = { [label]: 'number', 'Записей': 'number' };
  if (groupColumn) resultTypes[groupColumn] = fields[groupColumn].type;

  const orderColumn = sortColumn && columns.includes(sortColumn) ? sortColumn : groupColumn || label;
  const orderType = resultTypes[orderColumn] || 'string';
  const orderDirection = sortColumn && columns.includes(sortColumn) ? direction : groupColumn ? 1 : 1;
  rows.sort((a, b) => orderDirection * compareValues(a[orderColumn], b[orderColumn], orderType));

  meta.aggregate = { func: aggregate, column: aggregateColumn, label, groupBy: groupColumn };
  meta.truncated = rows.length > MAX_ROWS;
  return { ...meta, columns, rows: rows.slice(0, MAX_ROWS) };
};

module.exports = { runReport, ReportError, ENTITIES, OPERATORS, AGGREGATES };
