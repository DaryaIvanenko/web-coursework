import React from 'react';
import { formatCell, statusTone, describeCondition } from '../utils/reportMeta';

export default function ReportResult({ result, loading = false, error = '', emptyText = 'Здесь появится результат отчёта' }) {
  if (error) {
    return <div className="notice notice-error">{error}</div>;
  }

  if (!result) {
    return loading ? (
      <div className="loader"><span className="spinner" />Формируем отчёт…</div>
    ) : (
      <div className="preview-placeholder">{emptyText}</div>
    );
  }

  const { columns, rows, matched, totalRows, aggregate, conditions = [], truncated } = result;
  const valueKey = aggregate ? aggregate.label : null;
  const showBars = Boolean(aggregate && aggregate.groupBy) && rows.length > 0 && rows.length <= 14;
  const max = showBars ? Math.max(...rows.map((r) => Number(r[valueKey]) || 0), 0) : 0;
  const numericColumns = new Set(columns.filter((c) => rows.length > 0 && typeof rows[0][c] === 'number'));

  return (
    <div className={`result ${loading ? 'is-loading' : ''}`}>
      <div className="result-summary">
        <span className="chip chip-strong">Найдено: {matched} из {totalRows}</span>
        {aggregate && aggregate.groupBy && <span className="chip">Групп: {rows.length}</span>}
        {conditions.map((c, i) => (
          <span key={i} className="chip chip-filter">{describeCondition(c)}</span>
        ))}
      </div>

      {showBars && (
        <div className="bars">
          <div className="bars-title">{aggregate.label} · по «{aggregate.groupBy}»</div>
          {rows.map((row, i) => {
            const value = Number(row[valueKey]) || 0;
            const width = max > 0 ? Math.max((value / max) * 100, 1.5) : 0;
            return (
              <div className="bar-row" key={i}>
                <span className="bar-label" title={String(row[aggregate.groupBy])}>
                  {formatCell(row[aggregate.groupBy], aggregate.groupBy)}
                </span>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${width}%` }} /></div>
                <span className="bar-value">{formatCell(row[valueKey], valueKey)}</span>
              </div>
            );
          })}
        </div>
      )}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c} className={numericColumns.has(c) ? 'num' : ''}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="empty-row" colSpan={columns.length}>Нет записей, удовлетворяющих условиям</td>
              </tr>
            ) : (
              rows.map((row, i) => (
                <tr key={i}>
                  {columns.map((c) => {
                    const tone = c.includes('Статус') ? statusTone(row[c]) : null;
                    return (
                      <td key={c} className={numericColumns.has(c) ? 'num' : ''}>
                        {tone ? <span className={`badge badge-${tone}`}>{row[c]}</span> : formatCell(row[c], c)}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {truncated && <span className="field-hint">Показаны первые 1000 строк</span>}
    </div>
  );
}
