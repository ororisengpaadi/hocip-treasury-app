import { useState } from 'react';
import { useData } from '../context/DataContext';
import {
  MONTHS, filterByMonth, sumField, sumAmounts, formatCurrency, expenseTotal, expensesByCategory, getMonthlyTotals,
} from '../utils/calculations';
import { categoryLabel, reportIncomeCategories } from '../utils/dataModel';
import ExportButtons from '../components/ExportButtons';
import dayjs from 'dayjs';
import './Page.css';

export default function MonthlyReport() {
  const { data } = useData();
  const { incomeCategories, expenseCategories, openingBalance = 0 } = data.settings;

  // Default to the current month if it is within the financial year, otherwise the latest month.
  const currentKey = dayjs().format('YYYY-MM');
  const defaultKey = MONTHS.find(m => m.key === currentKey)?.key
    || (currentKey > MONTHS[MONTHS.length - 1].key ? MONTHS[MONTHS.length - 1].key : MONTHS[0].key);
  const [selectedMonth, setSelected] = useState(defaultKey);

  const monthIdx   = MONTHS.findIndex(m => m.key === selectedMonth);
  const monthLabel = MONTHS[monthIdx]?.label || '';
  const income     = filterByMonth(data.income, selectedMonth).sort((a, b) => a.date.localeCompare(b.date));
  const expenses   = filterByMonth(data.expenses, selectedMonth).sort((a, b) => a.date.localeCompare(b.date));
  const categories = reportIncomeCategories(incomeCategories, data.income);

  const totalIncome   = sumField(income, 'totalPaid');
  const totalExpenses = expenses.reduce((acc, r) => acc + expenseTotal(r), 0);
  const balance       = totalIncome - totalExpenses;
  const byExpenseCat  = expensesByCategory(expenses, expenseCategories);

  // Balance brought forward = opening + all earlier months' net.
  const monthly = getMonthlyTotals(data.income, data.expenses);
  const broughtForward = openingBalance + monthly.slice(0, monthIdx).reduce((acc, m) => acc + m.balance, 0);
  const carriedForward = broughtForward + balance;

  return (
    <div className="page monthly-page">
      <div className="page-header">
        <h1>Monthly Report</h1>
        <p>Totals for the selected month, with the balance carried forward</p>
        <div className="header-actions">
          <select
            value={selectedMonth}
            onChange={e => setSelected(e.target.value)}
            className="month-select"
            aria-label="Choose month"
          >
            {MONTHS.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
          <ExportButtons data={data} monthKey={selectedMonth} excel={false} />
        </div>
      </div>

      <div className="card monthly-report-card">
        <h2>{monthLabel}</h2>

        <div className="report-section monthly-income-summary">
          <h3 className="section-title income-title">Income by category</h3>
          <table className="report-table">
            <tbody>
              {categories.map(c => (
                <tr key={c.id}>
                  <td>{c.label}</td>
                  <td className="num">{formatCurrency(sumAmounts(income, c.id))}</td>
                </tr>
              ))}
              <tr className="subtotal-row">
                <td><strong>Total income</strong></td>
                <td className="num"><strong>{formatCurrency(totalIncome)}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="report-section monthly-expense-summary">
          <h3 className="section-title expense-title">Expenses by category</h3>
          {byExpenseCat.length === 0 ? (
            <p className="empty-state small">No expenses recorded for this month.</p>
          ) : (
            <table className="report-table">
              <tbody>
                {byExpenseCat.map(c => (
                  <tr key={c.id}>
                    <td>{c.label}</td>
                    <td className="num">{formatCurrency(c.total)}</td>
                  </tr>
                ))}
                <tr className="subtotal-row">
                  <td><strong>Total expenses</strong></td>
                  <td className="num"><strong>{formatCurrency(totalExpenses)}</strong></td>
                </tr>
              </tbody>
            </table>
          )}
        </div>

        <div className={`balance-banner ${carriedForward >= 0 ? 'positive' : 'negative'}`}>
          <div className="balance-step">
            <span>Brought forward</span>
            <strong>{formatCurrency(broughtForward)}</strong>
          </div>
          <span className="balance-op" aria-hidden="true">+</span>
          <div className="balance-step">
            <span>Net this month</span>
            <strong>{formatCurrency(balance)}</strong>
          </div>
          <span className="balance-op" aria-hidden="true">=</span>
          <div className="balance-step">
            <span>Carried forward</span>
            <strong>{formatCurrency(carriedForward)}</strong>
          </div>
        </div>

        <div className="report-section monthly-details">
          <div className="details-col">
            <h3 className="section-title">Income transactions ({income.length})</h3>
            {income.length === 0 ? (
              <p className="empty-state small">None.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Receipt</th>
                      <th>Name</th>
                      <th className="num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {income.map(r => (
                      <tr key={r.id}>
                        <td>{dayjs(r.date).format('DD MMM')}</td>
                        <td>{r.receiptNo || '—'}</td>
                        <td>{r.name}</td>
                        <td className="num income-cell">{formatCurrency(r.totalPaid)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="details-col">
            <h3 className="section-title">Expense transactions ({expenses.length})</h3>
            {expenses.length === 0 ? (
              <p className="empty-state small">None.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Category</th>
                      <th>Approved</th>
                      <th className="num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map(r => (
                      <tr key={r.id}>
                        <td>{dayjs(r.date).format('DD MMM')}</td>
                        <td>
                          {categoryLabel(expenseCategories, r.categoryId)}
                          {r.description && <span className="cell-sub">{r.description}</span>}
                        </td>
                        <td>{r.approvedBy || '—'}</td>
                        <td className="num expense-cell">{formatCurrency(expenseTotal(r))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
