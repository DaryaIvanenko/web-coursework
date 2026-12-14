export const NO_GROUP = 'Без группировки';
export const NO_AGGREGATE = 'Без агрегации (вывести записи)';

export const ENTITIES = {
  'Продажи и Сделки': {
    short: 'Продажи',
    tone: 'indigo',
    icon: 'trending',
    hint: 'Сделки, суммы, скидки, статусы',
    columns: [
      { name: 'ID сделки', type: 'number' },
      { name: 'Сумма продажи', type: 'number' },
      { name: 'Количество товаров', type: 'number' },
      { name: 'Скидка (%)', type: 'number' },
      { name: 'Статус сделки', type: 'string' },
      { name: 'Дата продажи', type: 'date' }
    ]
  },
  'Клиенты': {
    short: 'Клиенты',
    tone: 'emerald',
    icon: 'users',
    hint: 'Контакты, города, регистрация',
    columns: [
      { name: 'ID клиента', type: 'number' },
      { name: 'Имя', type: 'string' },
      { name: 'Email', type: 'string' },
      { name: 'Город', type: 'string' },
      { name: 'Дата регистрации', type: 'date' }
    ]
  },
  'Товары': {
    short: 'Товары',
    tone: 'amber',
    icon: 'box',
    hint: 'Каталог, цены, остатки',
    columns: [
      { name: 'ID товара', type: 'number' },
      { name: 'Название товара', type: 'string' },
      { name: 'Категория', type: 'string' },
      { name: 'Цена', type: 'number' },
      { name: 'Остаток на складе', type: 'number' }
    ]
  }
};

export const ENTITY_NAMES = Object.keys(ENTITIES);

export const OPERATORS = [
  'Равно (=)',
  'Не равно (!=)',
  'Больше (>)',
  'Больше или равно (>=)',
  'Меньше (<)',
  'Меньше или равно (<=)',
  'Содержит'
];

export const AGGREGATES = [NO_AGGREGATE, 'SUM (Сумма)', 'AVG (Среднее)', 'COUNT (Количество)'];

export const columnsOf = (entityName) => (ENTITIES[entityName]?.columns || []).map((c) => c.name);

export const numericColumnsOf = (entityName) =>
  (ENTITIES[entityName]?.columns || [])
    .filter((c) => c.type === 'number' && !c.name.startsWith('ID'))
    .map((c) => c.name);

export const entityTone = (entityName) => ENTITIES[entityName]?.tone || 'neutral';
export const entityShort = (entityName) => ENTITIES[entityName]?.short || entityName;

export const conditionsOf = (filters) => {
  if (!filters || typeof filters !== 'object') return [];
  const list = Array.isArray(filters.conditions)
    ? filters.conditions
    : filters.column
      ? [{ column: filters.column, operator: filters.operator, value: filters.value }]
      : [];
  return list.filter((c) => c && String(c.value ?? '').trim() !== '');
};

export const operatorSymbol = (operator) => {
  const match = /\((.+)\)$/.exec(operator || '');
  return match ? match[1] : 'содержит';
};

export const describeCondition = (c) => `${c.column} ${operatorSymbol(c.operator)} ${c.value}`;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const formatCell = (value, column = '') => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'number') {
    return column.startsWith('ID') ? String(value) : value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
  }
  const match = ISO_DATE.exec(String(value));
  if (match) return `${match[3]}.${match[2]}.${match[1]}`;
  return String(value);
};

export const statusTone = (value) => {
  const text = String(value).toLowerCase();
  if (text.includes('заверш')) return 'success';
  if (text.includes('процесс')) return 'warning';
  if (text.includes('отмен')) return 'danger';
  return null;
};

export const formatDateTime = (iso) =>
  new Date(iso).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' });

const csvEscape = (value) => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const toCsv = (columns, rows) =>
  '\ufeff' +
  [columns.map(csvEscape).join(';'), ...rows.map((row) => columns.map((c) => csvEscape(row[c])).join(';'))].join('\r\n');

export const downloadCsv = (filename, columns, rows) => {
  const blob = new Blob([toCsv(columns, rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
