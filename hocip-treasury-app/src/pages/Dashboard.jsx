import { useData } from '../context/DataContext';
import { getMonthlyTotals, formatCurrency, expenseTotal } from '../utils/calculations';
import { categoryLabel } from '../utils/dataModel';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import {
  CalendarRange,
  HandCoins,
  ReceiptText,
  Scale,
  TriangleAlert,
} from 'lucide-react';
import dayjs from 'dayjs';
import './Page.css';

export default function Dashboard() {
  const { data } = useData();
  const monthlyTotals = getMonthlyTotals(data.income, data.expenses);

  // Find the current month within the financial year, or fall back to first month
  const currentMonthKey = dayjs().format('YYYY-MM');
  // Outside the financial year, show the nearest month (last month once the year has ended).
  const currentMonth    = monthlyTotals.find(m => m.key === currentMonthKey)
    || (currentMonthKey > monthlyTotals[monthlyTotals.length - 1].key ? monthlyTotals[monthlyTotals.length - 1] : monthlyTotals[0]);

  const totalIncome   = data.income.reduce((acc, r) => acc + r.totalPaid, 0);
  const totalExpenses = data.expenses.reduce((acc, r) => acc + expenseTotal(r), 0);
  const opening       = data.settings.openingBalance || 0;
  const yearBalance   = opening + totalIncome - totalExpenses;

  const chartData = monthlyTotals.map(m => ({
    name:     m.short,
    Income:   parseFloat(m.totalIncome.toFixed(2)),
    Expenses: parseFloat(m.totalExpenses.toFixed(2)),
  }));

  const recentIncome   = [...data.income].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const recentExpenses = [...data.expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);

  return (
    <div className="page dashboard-page">
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>AFM Dzingidzingi Throne of God — Financial Year 2025 / 2026</p>
      </div>

      {/* Summary cards */}
      <div className="cards-row">
        <div className="summary-card income-card">
          <div className="card-icon">
            <HandCoins aria-hidden="true" strokeWidth={2.25} />
          </div>
          <div>
            <p className="card-label">Year-to-Date Income</p>
            <p className="card-value">{formatCurrency(totalIncome)}</p>
          </div>
        </div>

        <div className="summary-card expense-card">
          <div className="card-icon">
            <ReceiptText aria-hidden="true" strokeWidth={2.25} />
          </div>
          <div>
            <p className="card-label">Year-to-Date Expenses</p>
            <p className="card-value">{formatCurrency(totalExpenses)}</p>
          </div>
        </div>

        <div className={`summary-card ${yearBalance >= 0 ? 'balance-card' : 'deficit-card'}`}>
          <div className="card-icon">
            {yearBalance >= 0 ? (
              <Scale aria-hidden="true" strokeWidth={2.25} />
            ) : (
              <TriangleAlert aria-hidden="true" strokeWidth={2.25} />
            )}
          </div>
          <div>
            <p className="card-label">Cash Balance</p>
            <p className="card-value">{formatCurrency(yearBalance)}</p>
            {opening !== 0 && <p className="card-sub">incl. opening {formatCurrency(opening)}</p>}
          </div>
        </div>

        <div className="summary-card month-card">
          <div className="card-icon">
            <CalendarRange aria-hidden="true" strokeWidth={2.25} />
          </div>
          <div>
            <p className="card-label">{currentMonth.label} Balance</p>
            <p className="card-value">{formatCurrency(currentMonth.balance)}</p>
          </div>
        </div>
      </div>

      {/* Bar chart */}
      <div className="card chart-card">
        <h2>Income vs Expenses — Monthly Overview</h2>
        <div className="chart-box">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 20, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e5ea" />
            <XAxis dataKey="name" tick={{ fontSize: 13, fill: '#6e6e73' }} />
            <YAxis width={70} tickFormatter={v => (v >= 1000 ? `R${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `R${v}`)} tick={{ fontSize: 13, fill: '#6e6e73' }} />
            <Tooltip formatter={value => formatCurrency(value)} />
            <Legend />
            <Bar dataKey="Income"   fill="#34c759" radius={[5, 5, 0, 0]} />
            <Bar dataKey="Expenses" fill="#ff3b30" radius={[5, 5, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
        </div>
      </div>

      {/* Recent activity */}
      <div className="two-col">
        <div className="card">
          <h2>Recent Income</h2>
          {recentIncome.length === 0 ? (
            <p className="empty-state">No income recorded yet.</p>
          ) : (
            <table className="data-table compact">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Name</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {recentIncome.map(r => (
                  <tr key={r.id}>
                    <td>{dayjs(r.date).format('DD MMM')}</td>
                    <td>{r.name}</td>
                    <td className="num income-cell">{formatCurrency(r.totalPaid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <h2>Recent Expenses</h2>
          {recentExpenses.length === 0 ? (
            <p className="empty-state">No expenses recorded yet.</p>
          ) : (
            <table className="data-table compact">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {recentExpenses.map(r => (
                  <tr key={r.id}>
                    <td>{dayjs(r.date).format('DD MMM')}</td>
                    <td>{categoryLabel(data.settings.expenseCategories, r.categoryId)}</td>
                    <td className="num expense-cell">{formatCurrency(expenseTotal(r))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
