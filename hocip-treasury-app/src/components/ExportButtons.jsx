import { useState } from 'react';
import { FileSpreadsheet, FileText, LoaderCircle } from 'lucide-react';

/**
 * PDF + Excel export buttons. With `monthKey` the PDF covers that month only.
 * The export modules are loaded on first click to keep start-up fast.
 */
export default function ExportButtons({ data, monthKey = null, excel = true }) {
  const [busy, setBusy]   = useState('');
  const [error, setError] = useState('');

  async function run(kind) {
    setBusy(kind);
    setError('');
    try {
      if (kind === 'pdf') {
        const { exportPdf } = await import('../utils/pdfExport');
        await exportPdf(data, { monthKey });
      } else {
        const { exportToExcel } = await import('../utils/excelExport');
        exportToExcel(data);
      }
    } catch (e) {
      console.error(e);
      setError(`Export failed: ${e?.message || e}`);
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="export-buttons">
      <button type="button" className="btn btn-primary" onClick={() => run('pdf')} disabled={!!busy}>
        {busy === 'pdf' ? <LoaderCircle className="spin" aria-hidden="true" /> : <FileText aria-hidden="true" />}
        {monthKey ? 'Monthly PDF' : 'Export PDF'}
      </button>
      {excel && (
        <button type="button" className="btn btn-excel" onClick={() => run('excel')} disabled={!!busy}>
          {busy === 'excel' ? <LoaderCircle className="spin" aria-hidden="true" /> : <FileSpreadsheet aria-hidden="true" />}
          Export Excel
        </button>
      )}
      {error && <span className="export-error" role="alert">{error}</span>}
    </div>
  );
}
