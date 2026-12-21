import { useState } from 'react';
import { useData } from '../context/DataContext';
import { addCategory, addName, sameLabel, FY_START } from '../utils/dataModel';
import { formatCurrency } from '../utils/calculations';
import dayjs from 'dayjs';
import { ArrowDown, ArrowUp, Archive, ArchiveRestore, Plus, Trash2 } from 'lucide-react';
import './Page.css';

export default function Settings() {
  const { data, updateData } = useData();
  const { settings } = data;

  function saveSettings(patch) {
    updateData({ ...data, settings: { ...settings, ...patch } });
  }

  const incomeUsage = {};
  data.income.forEach(r => {
    Object.entries(r.amounts || {}).forEach(([id, v]) => {
      if (v) incomeUsage[id] = (incomeUsage[id] || 0) + 1;
    });
  });

  const expenseUsage = {};
  data.expenses.forEach(r => {
    expenseUsage[r.categoryId] = (expenseUsage[r.categoryId] || 0) + 1;
  });

  return (
    <div className="page settings-page">
      <div className="page-header">
        <h1>Settings</h1>
        <p>Manage the lists used in the Income and Expenses forms. Changes save automatically.</p>
      </div>

      <div className="settings-grid">
        <OpeningBalance
          value={settings.openingBalance || 0}
          onSave={v => saveSettings({ openingBalance: v })}
        />
        <CategoryManager
          title="Income categories"
          hint="Each category becomes an amount field on the Income form and a column in reports."
          items={settings.incomeCategories}
          usage={incomeUsage}
          onSave={list => saveSettings({ incomeCategories: list })}
        />
        <CategoryManager
          title="Expense categories"
          hint="Shown in the Category dropdown on the Expenses form."
          items={settings.expenseCategories}
          usage={expenseUsage}
          onSave={list => saveSettings({ expenseCategories: list })}
        />
        <NameManager
          title="Approvers"
          hint="People who can approve expenses. Shown in the Approved By dropdown."
          items={settings.approvers}
          onSave={list => saveSettings({ approvers: list })}
        />
      </div>
    </div>
  );
}

function CategoryManager({ title, hint, items, usage, onSave }) {
  const [draft, setDraft]         = useState('');
  const [error, setError]         = useState('');
  const [confirmId, setConfirmId] = useState(null);

  function handleAdd(e) {
    e.preventDefault();
    if (!draft.trim()) return;
    const { list } = addCategory(items, draft);
    onSave(list);
    setDraft('');
    setError('');
  }

  function rename(id, label) {
    const clean = label.trim().replace(/\s+/g, ' ');
    const current = items.find(c => c.id === id);
    if (!clean || clean === current.label) return false;
    if (items.some(c => c.id !== id && sameLabel(c.label, clean))) {
      setError(`"${clean}" already exists.`);
      return false;
    }
    setError('');
    onSave(items.map(c => (c.id === id ? { ...c, label: clean } : c)));
    return true;
  }

  function move(index, delta) {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    onSave(next);
  }

  function toggleArchive(id) {
    onSave(items.map(c => (c.id === id ? { ...c, archived: !c.archived } : c)));
  }

  function remove(id) {
    onSave(items.filter(c => c.id !== id));
    setConfirmId(null);
  }

  return (
    <section className="card settings-card">
      <h2>{title}</h2>
      <p className="settings-hint">{hint}</p>
      {error && <div className="alert alert-error">{error}</div>}

      <ul className="settings-list">
        {items.map((c, i) => {
          const used = usage[c.id] || 0;
          return (
            <li key={c.id} className={c.archived ? 'is-archived' : ''}>
              <RenameInput label={c.label} onCommit={label => rename(c.id, label)} />
              <span className="usage-badge" title={`${used} ${used === 1 ? 'record uses' : 'records use'} this category`}>
                {used} used
              </span>
              {c.archived && <span className="archived-badge">Hidden</span>}
              <div className="settings-row-actions">
                <button type="button" className="btn-icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${c.label} up`} title="Move up">
                  <ArrowUp aria-hidden="true" />
                </button>
                <button type="button" className="btn-icon" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move ${c.label} down`} title="Move down">
                  <ArrowDown aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => toggleArchive(c.id)}
                  aria-label={c.archived ? `Show ${c.label} in forms` : `Hide ${c.label} from forms`}
                  title={c.archived ? 'Show in forms again' : 'Hide from forms (keeps past records)'}
                >
                  {c.archived ? <ArchiveRestore aria-hidden="true" /> : <Archive aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  className="btn-icon btn-danger"
                  onClick={() => setConfirmId(c.id)}
                  disabled={used > 0}
                  aria-label={`Delete ${c.label}`}
                  title={used > 0 ? 'In use: hide it instead' : 'Delete'}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <form className="settings-add" onSubmit={handleAdd}>
        <input
          type="text"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          placeholder="New category name"
          aria-label={`New ${title.toLowerCase()} name`}
        />
        <button type="submit" className="btn btn-primary" disabled={!draft.trim()}>
          <Plus aria-hidden="true" /> Add
        </button>
      </form>

      {confirmId && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>Delete category?</h3>
            <p>
              "{items.find(c => c.id === confirmId)?.label}" is not used by any record and will be removed.
            </p>
            <div className="modal-actions">
              <button className="btn btn-danger" onClick={() => remove(confirmId)}>Delete</button>
              <button className="btn btn-secondary" onClick={() => setConfirmId(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function NameManager({ title, hint, items, onSave }) {
  const [draft, setDraft] = useState('');

  function handleAdd(e) {
    e.preventDefault();
    if (!draft.trim()) return;
    onSave(addName(items, draft).list);
    setDraft('');
  }

  return (
    <section className="card settings-card">
      <h2>{title}</h2>
      <p className="settings-hint">{hint}</p>
      {items.length === 0 ? (
        <p className="empty-state small">No approvers yet.</p>
      ) : (
        <ul className="settings-list">
          {items.map(name => (
            <li key={name}>
              <span className="settings-name">{name}</span>
              <div className="settings-row-actions">
                <button
                  type="button"
                  className="btn-icon btn-danger"
                  onClick={() => onSave(items.filter(n => n !== name))}
                  aria-label={`Remove ${name}`}
                  title="Remove (past records keep the name)"
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form className="settings-add" onSubmit={handleAdd}>
        <input
          type="text"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          placeholder="e.g. Pastor Mabunda"
          aria-label="New approver name"
        />
        <button type="submit" className="btn btn-primary" disabled={!draft.trim()}>
          <Plus aria-hidden="true" /> Add
        </button>
      </form>
    </section>
  );
}

/** Inline-editable label: saves on Enter or blur, Escape reverts. */
function RenameInput({ label, onCommit }) {
  const [value, setValue] = useState(label);
  const [prevLabel, setPrevLabel] = useState(label);
  if (label !== prevLabel) {
    setPrevLabel(label);
    setValue(label);
  }

  function commit() {
    if (!onCommit(value)) setValue(label);
  }

  return (
    <input
      className="rename-input"
      type="text"
      value={value}
      onChange={e => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') { setValue(label); e.currentTarget.blur(); }
      }}
      aria-label={`Rename ${label}`}
    />
  );
}

function OpeningBalance({ value, onSave }) {
  const [draft, setDraft] = useState(String(value));
  const [prev, setPrev]   = useState(value);
  if (value !== prev) {
    setPrev(value);
    setDraft(String(value));
  }

  function commit() {
    const n = Math.round((parseFloat(draft) || 0) * 100) / 100;
    setDraft(String(n));
    if (n !== value) onSave(n);
  }

  return (
    <section className="card settings-card">
      <h2>Opening balance</h2>
      <p className="settings-hint">
        Money in the bank on {dayjs(FY_START).format('D MMMM YYYY')}, carried over from last year.
        The running and closing balances start from this amount, so the year-end figure can be
        checked against the bank statement.
      </p>
      <div className="form-group">
        <label htmlFor="opening-balance">Opening balance (R)</label>
        <input
          id="opening-balance"
          type="number"
          step="0.01"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        />
      </div>
      <p className="settings-hint" style={{ marginTop: 8 }}>Currently: <strong>{formatCurrency(value)}</strong></p>
    </section>
  );
}
