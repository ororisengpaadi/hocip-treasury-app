import { useMemo, useRef, useState } from 'react';
import { useData } from '../context/DataContext';
import { MONTHS, filterByMonth, formatCurrency, roundCents } from '../utils/calculations';
import {
  FY_START, FY_END, defaultEntryDate, isInFinancialYear, nextReceiptNo, newId,
} from '../utils/dataModel';
import MoneyInput from '../components/MoneyInput';
import { Pencil, Search, Trash2 } from 'lucide-react';
import dayjs from 'dayjs';
import './Page.css';

function emptyForm(income, date = defaultEntryDate()) {
  return { date, receiptNo: nextReceiptNo(income), name: '', amounts: {} };
}

export default function Income() {
  const { data, updateData } = useData();
  const { incomeCategories } = data.settings;

  const [form, setForm]           = useState(() => emptyForm(data.income));
  const [editId, setEditId]       = useState(null);
  const [selectedMonth, setMonth] = useState('all');
  const [search, setSearch]       = useState('');
  const [error, setError]         = useState('');
  const [confirmDup, setConfirmDup] = useState(false);
  const [deleteId, setDeleteId]   = useState(null);
  const nameRef = useRef(null);

  // Active categories, plus any hidden one this record already uses.
  const formCategories = incomeCategories.filter(c => !c.archived || parseFloat(form.amounts[c.id]));
  const tableCategories = incomeCategories.filter(
    c => !c.archived || data.income.some(r => r.amounts?.[c.id]),
  );

  const computed = roundCents(
    Object.values(form.amounts).reduce((acc, v) => acc + (parseFloat(v) || 0), 0),
  );

  const contributorNames = useMemo(
    () => [...new Set(data.income.map(r => r.name).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [data.income],
  );

  const receiptClash = form.receiptNo.trim()
    ? data.income.find(r => r.id !== editId && r.receiptNo === form.receiptNo.trim())
    : null;

  const dateOutsideFY = form.date && !isInFinancialYear(form.date);

  function resetForm(keepDate) {
    setForm(emptyForm(data.income, keepDate ? form.date : undefined));
    setEditId(null);
    setError('');
    setConfirmDup(false);
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    if (error) setError('');
    setConfirmDup(false);
  }

  function handleAmount(id, value) {
    setForm(f => ({ ...f, amounts: { ...f.amounts, [id]: value } }));
    if (error) setError('');
    setConfirmDup(false);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.date || !form.name.trim()) {
      setError('Date and contributor name are required.');
      return;
    }
    if (dateOutsideFY) {
      setError(`The date must fall inside the financial year (${dayjs(FY_START).format('D MMM YYYY')} to ${dayjs(FY_END).format('D MMM YYYY')}), otherwise it will not appear in any report.`);
      return;
    }
    if (computed <= 0) {
      setError('Enter at least one amount.');
      return;
    }
    if (Object.values(form.amounts).some(v => parseFloat(v) < 0)) {
      setError('Amounts cannot be negative.');
      return;
    }

    const amounts = {};
    Object.entries(form.amounts).forEach(([id, v]) => {
      const n = roundCents(v);
      if (n) amounts[id] = n;
    });

    const name = form.name.trim().replace(/\s+/g, ' ');
    // Match a known contributor regardless of capitalisation, to keep one spelling.
    const knownName = contributorNames.find(n => n.toLowerCase() === name.toLowerCase()) || name;

    const duplicate = data.income.find(r =>
      r.id !== editId && r.date === form.date &&
      r.name.toLowerCase() === knownName.toLowerCase() && r.totalPaid === computed,
    );
    if (duplicate && !confirmDup) {
      setConfirmDup(true);
      return;
    }

    const record = {
      id:        editId || newId(),
      date:      form.date,
      receiptNo: form.receiptNo.trim(),
      name:      knownName,
      amounts,
      totalPaid: computed,
    };

    const newIncome = editId
      ? data.income.map(r => (r.id === editId ? record : r))
      : [...data.income, record];

    updateData({ ...data, income: newIncome });
    // Keep the service date for the next contributor; suggest the next receipt.
    setForm(emptyForm(newIncome, form.date));
    setEditId(null);
    setError('');
    setConfirmDup(false);
    nameRef.current?.focus();
  }

  function handleEdit(record) {
    const amounts = {};
    Object.entries(record.amounts || {}).forEach(([id, v]) => { amounts[id] = String(v); });
    setForm({ date: record.date, receiptNo: record.receiptNo, name: record.name, amounts });
    setEditId(record.id);
    setError('');
    setConfirmDup(false);
    document.querySelector('.entry-form-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleDelete(id) {
    updateData({ ...data, income: data.income.filter(r => r.id !== id) });
    setDeleteId(null);
    if (id === editId) resetForm(false);
  }

  const query = search.trim().toLowerCase();
  const displayed = (selectedMonth === 'all' ? data.income : filterByMonth(data.income, selectedMonth))
    .filter(r => !query || r.name.toLowerCase().includes(query) || (r.receiptNo || '').toLowerCase().includes(query));
  const sorted = [...displayed].sort((a, b) => b.date.localeCompare(a.date) || (b.receiptNo || '').localeCompare(a.receiptNo || ''));
  const totalDisplayed = sorted.reduce((acc, r) => acc + r.totalPaid, 0);
  const deleting = data.income.find(r => r.id === deleteId);

  return (
    <div className="page entry-page income-page">
      <div className="page-header">
        <h1>Income</h1>
        <p>Record each contribution after the service. Totals are calculated for you.</p>
      </div>

      {/* ── Form ───────────────────────────────────────────────── */}
      <div className={`card entry-form-card ${editId ? 'is-editing' : ''}`}>
        <h2>{editId ? 'Edit income record' : 'Add income'}</h2>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {confirmDup && (
          <div className="alert alert-warning" role="alert">
            An entry for {form.name.trim()} on {dayjs(form.date).format('D MMM YYYY')} with the same total already exists.
            Press <strong>Save anyway</strong> if this is a second contribution.
          </div>
        )}

        <form onSubmit={handleSubmit} className="entry-form" noValidate>
          <div className="entry-fields">
            <fieldset className="field-section">
              <legend className="sr-only">Details</legend>
              <div className="details-grid income-details">
                <div className={`form-group ${dateOutsideFY ? 'field-error' : ''}`}>
                  <label htmlFor="inc-date">Date *</label>
                  <input id="inc-date" type="date" name="date" value={form.date} min={FY_START} max={FY_END} onChange={handleChange} required />
                  {dateOutsideFY && <span className="field-msg error">Outside the financial year</span>}
                </div>
                <div className={`form-group ${receiptClash ? 'field-warn' : ''}`}>
                  <label htmlFor="inc-receipt">Receipt No.</label>
                  <input id="inc-receipt" type="text" name="receiptNo" value={form.receiptNo} onChange={handleChange} placeholder="e.g. 001" />
                  {receiptClash && (
                    <span className="field-msg warn">Already used ({receiptClash.name})</span>
                  )}
                </div>
                <div className="form-group span-wide">
                  <label htmlFor="inc-name">Contributor name *</label>
                  <input
                    id="inc-name"
                    ref={nameRef}
                    type="text"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Start typing to pick a previous name"
                    list="contributor-names"
                    autoComplete="off"
                    required
                  />
                  <datalist id="contributor-names">
                    {contributorNames.map(n => <option key={n} value={n} />)}
                  </datalist>
                </div>
              </div>
            </fieldset>

            <fieldset className="field-section">
              <legend>Amounts received</legend>
              <div className="amounts-grid">
                {formCategories.map(c => (
                  <div className="form-group" key={c.id}>
                    <label htmlFor={`inc-amt-${c.id}`}>{c.label}</label>
                    <MoneyInput
                      id={`inc-amt-${c.id}`}
                      value={form.amounts[c.id] ?? ''}
                      onChange={v => handleAmount(c.id, v)}
                    />
                  </div>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="entry-confirm-panel">
            <p className="confirm-label">Total paid</p>
            <strong className={`confirm-total ${formatCurrency(computed).length > 11 ? 'is-long' : ''}`}>{formatCurrency(computed)}</strong>
            <span className="computed-hint">Added up from the amounts entered.</span>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">
                {confirmDup ? 'Save anyway' : editId ? 'Update record' : 'Save income'}
              </button>
              {(editId || confirmDup) && (
                <button type="button" className="btn btn-secondary" onClick={() => resetForm(false)}>
                  Cancel
                </button>
              )}
            </div>
          </div>
        </form>
      </div>

      {/* ── List ───────────────────────────────────────────────── */}
      <div className="card records-card">
        <div className="card-header-row">
          <h2>Income records</h2>
          <div className="records-filters">
            <label className="search-box">
              <Search aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search name or receipt"
                aria-label="Search income records"
              />
            </label>
            <select value={selectedMonth} onChange={e => setMonth(e.target.value)} className="month-select" aria-label="Filter by month">
              <option value="all">All months</option>
              {MONTHS.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
          </div>
        </div>

        {sorted.length === 0 ? (
          <p className="empty-state">
            {data.income.length === 0 ? 'No income records yet. Add one above.' : 'No records match this filter.'}
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Receipt</th>
                  <th>Name</th>
                  <th className="num">Total Paid</th>
                  {tableCategories.map(c => <th key={c.id} className="num">{c.label}</th>)}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map(r => (
                  <tr key={r.id} className={r.id === editId ? 'row-editing' : ''}>
                    <td>{dayjs(r.date).format('DD MMM YYYY')}</td>
                    <td>{r.receiptNo || '—'}</td>
                    <td className="nowrap">{r.name}</td>
                    <td className="num total-cell">{formatCurrency(r.totalPaid)}</td>
                    {tableCategories.map(c => (
                      <td key={c.id} className={`num ${r.amounts?.[c.id] ? '' : 'muted'}`}>
                        {r.amounts?.[c.id] ? formatCurrency(r.amounts[c.id]) : '–'}
                      </td>
                    ))}
                    <td className="actions-cell">
                      <button className="btn-icon btn-edit" onClick={() => handleEdit(r)} title="Edit" aria-label={`Edit income from ${r.name}`}>
                        <Pencil aria-hidden="true" strokeWidth={2.4} />
                      </button>
                      <button className="btn-icon btn-danger" onClick={() => setDeleteId(r.id)} title="Delete" aria-label={`Delete income from ${r.name}`}>
                        <Trash2 aria-hidden="true" strokeWidth={2.4} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="total-row">
                  <td colSpan={3}><strong>Total ({sorted.length} {sorted.length === 1 ? 'record' : 'records'})</strong></td>
                  <td className="num income-cell"><strong>{formatCurrency(totalDisplayed)}</strong></td>
                  {tableCategories.map(c => (
                    <td key={c.id} className="num">
                      {formatCurrency(sorted.reduce((acc, r) => acc + (r.amounts?.[c.id] || 0), 0))}
                    </td>
                  ))}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* ── Delete modal ────────────────────────────────────────── */}
      {deleting && (
        <div className="modal-overlay">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="del-title">
            <h3 id="del-title">Delete this income record?</h3>
            <p>
              {deleting.name}, {dayjs(deleting.date).format('D MMM YYYY')}, {formatCurrency(deleting.totalPaid)}.
              This cannot be undone.
            </p>
            <div className="modal-actions">
              <button className="btn btn-danger" onClick={() => handleDelete(deleteId)}>Delete</button>
              <button className="btn btn-secondary" onClick={() => setDeleteId(null)} autoFocus>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
