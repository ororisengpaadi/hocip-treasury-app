import { useState } from 'react';
import { useData } from '../context/DataContext';
import {
  MONTHS, filterByMonth, formatCurrency, roundCents, balanceAsOf, expenseTotal,
} from '../utils/calculations';
import {
  FY_START, FY_END, defaultEntryDate, isInFinancialYear, newId, addCategory, addName, categoryLabel,
} from '../utils/dataModel';
import PickList from '../components/PickList';
import MoneyInput from '../components/MoneyInput';
import { Pencil, Search, Trash2 } from 'lucide-react';
import dayjs from 'dayjs';
import './Page.css';

const emptyForm = (date = defaultEntryDate()) => ({
  date,
  categoryId:  '',
  description: '',
  amount:      '',
  bankCharges: '',
  approvedBy:  '',
});

export default function Expenses() {
  const { data, updateData } = useData();
  const { expenseCategories, approvers } = data.settings;

  const [form, setForm]           = useState(() => emptyForm());
  const [editId, setEditId]       = useState(null);
  const [selectedMonth, setMonth] = useState('all');
  const [search, setSearch]       = useState('');
  const [error, setError]         = useState('');
  const [confirmOverspend, setConfirmOverspend] = useState(false);
  const [deleteId, setDeleteId]   = useState(null);

  const entryTotal  = roundCents((parseFloat(form.amount) || 0) + (parseFloat(form.bankCharges) || 0));
  const dateOutsideFY = form.date && !isInFinancialYear(form.date);
  const available   = form.date ? balanceAsOf(data, form.date, editId) : 0;
  const afterSpend  = available - entryTotal;
  const overspend   = entryTotal > 0 && afterSpend < 0;

  const categoryOptions = expenseCategories
    .filter(c => !c.archived || c.id === form.categoryId)
    .map(c => ({ value: c.id, label: c.label }));

  const approverOptions = [...new Set([...approvers, form.approvedBy].filter(Boolean))]
    .map(n => ({ value: n, label: n }));

  function patchSettings(patch) {
    updateData({ ...data, settings: { ...data.settings, ...patch } });
  }

  function set(name, value) {
    setForm(f => ({ ...f, [name]: value }));
    if (error) setError('');
    setConfirmOverspend(false);
  }

  function resetForm(keepDate) {
    setForm(emptyForm(keepDate ? form.date : undefined));
    setEditId(null);
    setError('');
    setConfirmOverspend(false);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.date || !form.categoryId || !(parseFloat(form.amount) > 0)) {
      setError('Date, category and an amount above zero are required.');
      return;
    }
    if (dateOutsideFY) {
      setError(`The date must fall inside the financial year (${dayjs(FY_START).format('D MMM YYYY')} to ${dayjs(FY_END).format('D MMM YYYY')}), otherwise it will not appear in any report.`);
      return;
    }
    if (parseFloat(form.bankCharges) < 0) {
      setError('Bank charges cannot be negative.');
      return;
    }
    if (overspend && !confirmOverspend) {
      setConfirmOverspend(true);
      return;
    }

    const record = {
      id:          editId || newId(),
      date:        form.date,
      categoryId:  form.categoryId,
      description: form.description.trim(),
      bankCharges: roundCents(form.bankCharges),
      amount:      roundCents(form.amount),
      approvedBy:  form.approvedBy.trim(),
    };

    const newExpenses = editId
      ? data.expenses.map(r => (r.id === editId ? record : r))
      : [...data.expenses, record];

    updateData({ ...data, expenses: newExpenses });
    resetForm(true);
  }

  function handleEdit(record) {
    setForm({
      date:        record.date,
      categoryId:  record.categoryId || '',
      description: record.description || '',
      bankCharges: record.bankCharges ? String(record.bankCharges) : '',
      amount:      String(record.amount),
      approvedBy:  record.approvedBy || '',
    });
    setEditId(record.id);
    setError('');
    setConfirmOverspend(false);
    document.querySelector('.entry-form-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleDelete(id) {
    updateData({ ...data, expenses: data.expenses.filter(r => r.id !== id) });
    setDeleteId(null);
    if (id === editId) resetForm(false);
  }

  const query = search.trim().toLowerCase();
  const displayed = (selectedMonth === 'all' ? data.expenses : filterByMonth(data.expenses, selectedMonth))
    .filter(r => !query
      || categoryLabel(expenseCategories, r.categoryId).toLowerCase().includes(query)
      || (r.description || '').toLowerCase().includes(query)
      || (r.approvedBy || '').toLowerCase().includes(query));
  const sorted = [...displayed].sort((a, b) => b.date.localeCompare(a.date));
  const totalAmount  = sorted.reduce((acc, r) => acc + r.amount, 0);
  const totalCharges = sorted.reduce((acc, r) => acc + r.bankCharges, 0);
  const deleting = data.expenses.find(r => r.id === deleteId);

  return (
    <div className="page entry-page expenses-page">
      <div className="page-header">
        <h1>Expenses</h1>
        <p>Record church spending. The form shows the funds available on the chosen date.</p>
      </div>

      {/* ── Form ───────────────────────────────────────────────── */}
      <div className={`card entry-form-card ${editId ? 'is-editing' : ''}`}>
        <h2>{editId ? 'Edit expense' : 'Add expense'}</h2>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {confirmOverspend && (
          <div className="alert alert-warning" role="alert">
            This expense is {formatCurrency(-afterSpend)} more than the funds available on {dayjs(form.date).format('D MMM YYYY')}.
            Press <strong>Save anyway</strong> only if the money is really there (for example, income not yet recorded).
          </div>
        )}

        <form onSubmit={handleSubmit} className="entry-form" noValidate>
          <div className="entry-fields">
            <div className="expense-grid">
                <div className={`form-group ${dateOutsideFY ? 'field-error' : ''}`}>
                  <label htmlFor="exp-date">Date *</label>
                  <input id="exp-date" type="date" value={form.date} min={FY_START} max={FY_END} onChange={e => set('date', e.target.value)} required />
                  {dateOutsideFY && <span className="field-msg error">Outside the financial year</span>}
                </div>
                <div className="form-group">
                  <label htmlFor="exp-category">Category *</label>
                  <PickList
                    id="exp-category"
                    value={form.categoryId}
                    options={categoryOptions}
                    onChange={v => set('categoryId', v)}
                    onAdd={label => {
                      const { id, list } = addCategory(expenseCategories, label);
                      patchSettings({ expenseCategories: list });
                      return id;
                    }}
                    placeholder="Choose a category"
                    addLabel="+ Add new category…"
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="exp-approver">Approved by</label>
                  <PickList
                    id="exp-approver"
                    value={form.approvedBy}
                    options={approverOptions}
                    onChange={v => set('approvedBy', v)}
                    onAdd={name => {
                      const { value, list } = addName(approvers, name);
                      patchSettings({ approvers: list });
                      return value;
                    }}
                    placeholder="Choose approver"
                    addLabel="+ Add new person…"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="exp-amount">Amount *</label>
                  <MoneyInput id="exp-amount" value={form.amount} onChange={v => set('amount', v)} required />
                </div>
                <div className="form-group">
                  <label htmlFor="exp-charges">Bank charges</label>
                  <MoneyInput id="exp-charges" value={form.bankCharges} onChange={v => set('bankCharges', v)} />
                </div>
                <div className="form-group">
                  <label htmlFor="exp-desc">Description</label>
                  <input
                    id="exp-desc"
                    type="text"
                    value={form.description}
                    onChange={e => set('description', e.target.value)}
                    placeholder="Optional, e.g. October invoice"
                  />
                </div>
            </div>
          </div>

          <div className={`entry-confirm-panel ${overspend ? 'is-overspend' : ''}`}>
            <p className="confirm-label">Entry total</p>
            <strong className={`confirm-total ${formatCurrency(entryTotal).length > 11 ? 'is-long' : ''}`}>{formatCurrency(entryTotal)}</strong>
            <dl className="funds-check">
              <div><dt>Funds available</dt><dd>{formatCurrency(available)}</dd></div>
              <div><dt>After this expense</dt><dd className={afterSpend < 0 ? 'neg' : ''}>{formatCurrency(afterSpend)}</dd></div>
            </dl>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">
                {confirmOverspend ? 'Save anyway' : editId ? 'Update expense' : 'Save expense'}
              </button>
              {(editId || confirmOverspend) && (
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
          <h2>Expense records</h2>
          <div className="records-filters">
            <label className="search-box">
              <Search aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search category, description, approver"
                aria-label="Search expense records"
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
            {data.expenses.length === 0 ? 'No expense records yet. Add one above.' : 'No records match this filter.'}
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th className="num">Bank Charges</th>
                  <th className="num">Amount</th>
                  <th>Approved By</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map(r => (
                  <tr key={r.id} className={r.id === editId ? 'row-editing' : ''}>
                    <td>{dayjs(r.date).format('DD MMM YYYY')}</td>
                    <td>{categoryLabel(expenseCategories, r.categoryId)}</td>
                    <td className={r.description ? '' : 'muted'}>{r.description || '—'}</td>
                    <td className="num">{formatCurrency(r.bankCharges)}</td>
                    <td className="num total-cell">{formatCurrency(r.amount)}</td>
                    <td>{r.approvedBy || '—'}</td>
                    <td className="actions-cell">
                      <button className="btn-icon btn-edit" onClick={() => handleEdit(r)} title="Edit" aria-label="Edit expense record">
                        <Pencil aria-hidden="true" strokeWidth={2.4} />
                      </button>
                      <button className="btn-icon btn-danger" onClick={() => setDeleteId(r.id)} title="Delete" aria-label="Delete expense record">
                        <Trash2 aria-hidden="true" strokeWidth={2.4} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="total-row">
                  <td colSpan={3}><strong>Total ({sorted.length} {sorted.length === 1 ? 'record' : 'records'})</strong></td>
                  <td className="num expense-cell"><strong>{formatCurrency(totalCharges)}</strong></td>
                  <td className="num expense-cell"><strong>{formatCurrency(totalAmount)}</strong></td>
                  <td colSpan={2} />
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
            <h3 id="del-title">Delete this expense?</h3>
            <p>
              {categoryLabel(expenseCategories, deleting.categoryId)}, {dayjs(deleting.date).format('D MMM YYYY')},{' '}
              {formatCurrency(expenseTotal(deleting))}. This cannot be undone.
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
