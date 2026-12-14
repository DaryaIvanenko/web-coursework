import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import ReportResult from './ReportResult';
import { Icon } from './Icons';
import { runSavedReport } from '../api';
import { entityTone, entityShort, downloadCsv } from '../utils/reportMeta';

const fileName = (title) => `${String(title).replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '') || 'report'}.csv`;

export default function ReportViewer({ report, onClose }) {
  const [state, setState] = useState({ loading: true, result: null, error: '' });

  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true, result: null, error: '' });
    runSavedReport(report.id, controller.signal)
      .then(({ data }) => setState({ loading: false, result: data, error: '' }))
      .catch((e) => {
        if (e.code === 'ERR_CANCELED') return;
        setState({
          loading: false,
          result: null,
          error: e.response?.data?.error || 'Не удалось сформировать отчёт'
        });
      });
    return () => controller.abort();
  }, [report.id]);

  const { result } = state;

  return (
    <Modal
      wide
      title={report.title}
      onClose={onClose}
      subtitle={
        <>
          <span className={`badge badge-${entityTone(report.entityName)}`}>{entityShort(report.entityName)}</span>
          {result && <span>Строк в результате: {result.rows.length}</span>}
        </>
      }
      footer={
        <>
          <button
            className="btn btn-ghost"
            disabled={!result || result.rows.length === 0}
            onClick={() => downloadCsv(fileName(report.title), result.columns, result.rows)}
          >
            <Icon name="download" size={16} /> Экспорт в CSV
          </button>
          <button className="btn btn-primary" onClick={onClose}>Закрыть</button>
        </>
      }
    >
      <ReportResult result={result} loading={state.loading} error={state.error} />
    </Modal>
  );
}
