import dayjs from 'dayjs';

export const MONTHS = [
  { key: '2025-10', label: 'October 2025',   short: 'Oct 25' },
  { key: '2025-11', label: 'November 2025',  short: 'Nov 25' },
  { key: '2025-12', label: 'December 2025',  short: 'Dec 25' },
  { key: '2026-01', label: 'January 2026',   short: 'Jan 26' },
  { key: '2026-02', label: 'February 2026',  short: 'Feb 26' },
  { key: '2026-03', label: 'March 2026',     short: 'Mar 26' },
  { key: '2026-04', label: 'April 2026',     short: 'Apr 26' },
  { key: '2026-05', label: 'May 2026',       short: 'May 26' },
  { key: '2026-06', label: 'June 2026',      short: 'Jun 26' },
  { key: '2026-07', label: 'July 2026',      short: 'Jul 26' },
  { key: '2026-08', label: 'August 2026',    short: 'Aug 26' },
  { key: '2026-09', label: 'September 2026', short: 'Sep 26' },
];

export function getMonthKey(dateStr) {
  return dayjs(dateStr).format('YYYY-MM');
}

export function filterByMonth(records, monthKey) {
  return records.filter(r => getMonthKey(r.date) === monthKey);
}

export function sumField(records, field) {
  return records.reduce((acc, r) => acc + (parseFloat(r[field]) || 0), 0);
}

export function sumAmounts(records, categoryId) {
  return records.reduce((acc, r) => acc + (parseFloat(r.amounts?.[categoryId]) || 0), 0);
}

export function expenseTotal(record) {
  return (parseFloat(record.amount) || 0) + (parseFloat(record.bankCharges) || 0);
}

/**
 * Per-month totals for the financial year.
 * `byCategory` maps each income category id to that month's total.
 */
export function getMonthlyTotals(income, expenses, incomeCategories = []) {
  return MONTHS.map(m => {
    const monthIncome   = filterByMonth(income, m.key);
    const monthExpenses = filterByMonth(expenses, m.key);
    const totalIncome   = sumField(monthIncome, 'totalPaid');
    const totalExpenses = sumField(monthExpenses, 'amount') + sumField(monthExpenses, 'bankCharges');
    const byCategory = {};
    incomeCategories.forEach(c => { byCategory[c.id] = sumAmounts(monthIncome, c.id); });
    return {
      ...m,
      byCategory,
      totalIncome,
      totalExpenses,
      balance: totalIncome - totalExpenses,
    };
  });
}

/** Expense totals (amount + charges) grouped by category, largest first. */
export function expensesByCategory(expenses, expenseCategories) {
  const totals = new Map();
  expenses.forEach(e => {
    totals.set(e.categoryId, (totals.get(e.categoryId) || 0) + expenseTotal(e));
  });
  return [...totals.entries()]
    .map(([id, total]) => ({
      id,
      label: expenseCategories.find(c => c.id === id)?.label ?? 'Uncategorised',
      total,
    }))
    .sort((a, b) => b.total - a.total);
}

// "R 12 345.67" / "-R 50.00" — thousands grouped so large totals stay readable.
export function formatCurrency(val) {
  const n = parseFloat(val) || 0;
  const [whole, cents] = Math.abs(n).toFixed(2).split('.');
  const body = `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}.${cents}`;
  return `${Math.round(n * 100) < 0 ? "-" : ""}R ${body}`;
}

// Rounds to cents so floating-point sums (0.1 + 0.2) never leak into totals.
export function roundCents(val) {
  return Math.round((parseFloat(val) || 0) * 100) / 100;
}

/**
 * Cash on hand at the end of `date`: opening balance + income − expenses
 * dated on or before it. `excludeExpenseId` leaves out the record being edited.
 */
export function balanceAsOf(data, date, excludeExpenseId = null) {
  const opening = parseFloat(data.settings?.openingBalance) || 0;
  const income = data.income
    .filter(r => r.date <= date)
    .reduce((acc, r) => acc + (parseFloat(r.totalPaid) || 0), 0);
  const spent = data.expenses
    .filter(r => r.date <= date && r.id !== excludeExpenseId)
    .reduce((acc, r) => acc + expenseTotal(r), 0);
  return opening + income - spent;
}
