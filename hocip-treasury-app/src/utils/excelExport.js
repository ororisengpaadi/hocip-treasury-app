import * as XLSX from 'xlsx';
import { getMonthlyTotals, expenseTotal, expensesByCategory } from './calculations';
import { categoryLabel, reportIncomeCategories } from './dataModel';
import dayjs from 'dayjs';

function sheet(rows, widths) {
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{}]);
  if (widths) ws['!cols'] = widths.map(wch => ({ wch }));
  return ws;
}

export function exportToExcel(data) {
  const wb = XLSX.utils.book_new();
  const { incomeCategories, expenseCategories, openingBalance = 0 } = data.settings;
  const categories = reportIncomeCategories(incomeCategories, data.income);

  // ── Annual summary (first, as it is what the auditor opens) ────
  const monthly = getMonthlyTotals(data.income, data.expenses, categories);
  let running = openingBalance;
  const summaryRows = [
    { Month: 'Opening balance', 'Running Balance': openingBalance },
    ...monthly.map(m => {
      running += m.balance;
      const row = { Month: m.label };
      categories.forEach(c => { row[c.label] = m.byCategory[c.id]; });
      return {
        ...row,
        'Total Income':    m.totalIncome,
        'Total Expenses':  m.totalExpenses,
        'Monthly Balance': m.balance,
        'Running Balance': running,
      };
    }),
  ];
  XLSX.utils.book_append_sheet(wb, sheet(summaryRows, [18, ...categories.map(() => 14), 14, 15, 16, 16]), 'Annual Summary');

  // ── Income transactions (copy before sorting: never mutate app state) ─
  const incomeRows = [...data.income]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(r => {
      const row = {
        Date:         r.date,
        'Receipt No': r.receiptNo || '',
        Name:         r.name,
        'Total Paid': r.totalPaid,
      };
      categories.forEach(c => { row[c.label] = r.amounts?.[c.id] || 0; });
      return row;
    });
  XLSX.utils.book_append_sheet(wb, sheet(incomeRows, [12, 11, 26, 12, ...categories.map(() => 14)]), 'Income Transactions');

  // ── Expense transactions ───────────────────────────────────────
  const expenseRows = [...data.expenses]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(r => ({
      Date:           r.date,
      Category:       categoryLabel(expenseCategories, r.categoryId),
      Description:    r.description || '',
      'Bank Charges': r.bankCharges,
      Amount:         r.amount,
      Total:          expenseTotal(r),
      'Approved By':  r.approvedBy || '',
    }));
  XLSX.utils.book_append_sheet(wb, sheet(expenseRows, [12, 22, 30, 13, 12, 12, 18]), 'Expense Transactions');

  // ── Expenses by category ───────────────────────────────────────
  const byCat = expensesByCategory(data.expenses, expenseCategories).map(c => ({ Category: c.label, Total: c.total }));
  XLSX.utils.book_append_sheet(wb, sheet(byCat, [26, 14]), 'Expenses by Category');

  XLSX.writeFile(wb, `AFM_Treasury_Report_${dayjs().format('YYYY-MM-DD')}.xlsx`);
}
