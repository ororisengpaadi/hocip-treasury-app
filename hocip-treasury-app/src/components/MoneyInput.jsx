/** Number input with a fixed "R" prefix; blocks typing "-" and "e". */
export default function MoneyInput({ id, value, onChange, required = false, ...rest }) {
  return (
    <div className="money-input">
      <span aria-hidden="true">R</span>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min="0"
        step="0.01"
        placeholder="0.00"
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (['-', 'e', 'E', '+'].includes(e.key)) e.preventDefault(); }}
        onWheel={e => e.currentTarget.blur()}
        required={required}
        {...rest}
      />
    </div>
  );
}
