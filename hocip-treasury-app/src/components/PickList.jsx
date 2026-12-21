import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';

const ADD_NEW = '__add_new__';

/**
 * A <select> whose last option lets the user add a new entry in place.
 *
 * options:  [{ value, label }]
 * onAdd:    (label) => value   — create (or find) the entry, return its value
 */
export default function PickList({
  id,
  name,
  value,
  options,
  onChange,
  onAdd,
  placeholder = 'Select…',
  addLabel = '+ Add new…',
  required = false,
  invalid = false,
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft]   = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (adding) inputRef.current?.focus();
  }, [adding]);

  function handleSelect(e) {
    if (e.target.value === ADD_NEW) {
      setAdding(true);
      setDraft('');
      return;
    }
    onChange(e.target.value);
  }

  function commit() {
    const label = draft.trim().replace(/\s+/g, ' ');
    if (!label) return;
    const newValue = onAdd(label);
    onChange(newValue);
    setAdding(false);
  }

  function handleKey(e) {
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
    if (e.key === 'Escape') { e.preventDefault(); setAdding(false); }
  }

  if (adding) {
    return (
      <div className="picklist-add">
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={handleKey}
          onBlur={() => { if (draft.trim()) commit(); }}
          placeholder="New name"
          aria-label="New entry name"
        />
        <button
          type="button"
          className="btn-icon btn-edit"
          onMouseDown={e => e.preventDefault()}
          onClick={commit}
          title="Add"
          aria-label="Add"
        >
          <Check aria-hidden="true" strokeWidth={2.6} />
        </button>
        <button
          type="button"
          className="btn-icon"
          onMouseDown={e => e.preventDefault()}
          onClick={() => setAdding(false)}
          title="Cancel"
          aria-label="Cancel adding"
        >
          <X aria-hidden="true" strokeWidth={2.6} />
        </button>
      </div>
    );
  }

  return (
    <select
      id={id}
      name={name}
      value={value}
      onChange={handleSelect}
      required={required}
      aria-invalid={invalid || undefined}
    >
      <option value="">{placeholder}</option>
      {options.map(o => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
      {onAdd && <option value={ADD_NEW}>{addLabel}</option>}
    </select>
  );
}
