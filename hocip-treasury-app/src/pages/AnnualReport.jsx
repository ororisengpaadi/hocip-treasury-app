import { useData } from '../context/DataContext';
import { getMonthlyTotals, formatCurrency } from '../utils/calculations';
import { reportIncomeCategories, FY_START, FY_END } from '../utils/dataModel';
import ExportButtons from '../components/ExportButtons';
import dayjs from 'dayjs';
import './Page.css';

export default function AnnualReport() {
  const { data } = useData();
  const opening    = data.settings.openingBalance || 0;
  const categories = reportIncomeCategories(data.settings.incomeCategories, data.income);
  const monthly    = getMonthlyTotals(data.income, data.expenses, categories);

  let running = opening;
  const rows = monthly.map(m => {
    running += m.balance;
    return { ...m, runningBalance: running };
  });

  const totalIncome   = rows.reduce((acc, r) => acc + r.totalIncome,   0);
  const totalExpenses = rows.reduce((acc, r) => acc + r.totalExpenses, 0);
  const net           = totalIncome - totalExpenses;
  const closing       = opening + net;
  const catTotal      = id => rows.reduce((acc, r) => acc + r.byCategory[id], 0);

  return (
    <div className="page annual-page">
      <div className="page-header">
        <h1>Annual Report</h1>
        <p>
          Financial year {dayjs(FY_START).format('MMMM YYYY')} to {dayjs(FY_END).format('MMMM YYYY')}.
          The closing balance should match the bank statement on {dayjs(FY_END).format('D MMMM YYYY')}.
        </p>
        <div className="header-actions">
          <ExportButtons data={data} />
        </div>
      </div>

      <div className="annual-summary">
        <div><span>Opening balance</span><strong>{formatCurrency(opening)}</strong></div>
        <div className="pos"><span>Total income</span><strong>{formatCurrency(totalIncome)}</strong></div>
        <div className="neg"><span>Total expenses</span><strong>{formatCurrency(totalExpenses)}</strong></div>
        <div className={closing >= 0 ? 'closing' : 'closing neg'}><span>Closing balance</span><strong>{formatCurrency(closing)}</strong></div>
      </div>

      <div className="card annual-card">
        <div className="table-wrap">
          <table className="data-table annual-table">
            <thead>
              <tr>
                <th>Month</th>
                {categories.map(c => <th key={c.id} className="num">{c.label}</th>)}
                <th className="num">Total Income</th>
                <th className="num">Total Expenses</th>
                <th className="num">Monthly Balance</th>
                <th className="num">Running Balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.key} className={r.balance < 0 ? 'row-deficit' : ''}>
                  <td><strong>{r.label}</strong></td>
                  {categories.map(c => (
                    <td key={c.id} className={`num ${r.byCategory[c.id] ? '' : 'muted'}`}>{formatCurrency(r.byCategory[c.id])}</td>
                  ))}
                  <td className="num income-cell">{formatCurrency(r.totalIncome)}</td>
                  <td className="num expense-cell">{formatCurrency(r.totalExpenses)}</td>
                  <td className={`num ${r.balance >= 0 ? 'income-cell' : 'expense-cell'}`}>{formatCurrency(r.balance)}</td>
                  <td className={`num ${r.runningBalance >= 0 ? 'income-cell' : 'expense-cell'}`}>
                    <strong>{formatCurrency(r.runningBalance)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="total-row">
                <td><strong>Year total</strong></td>
                {categories.map(c => <td key={c.id} className="num"><strong>{formatCurrency(catTotal(c.id))}</strong></td>)}
                <td className="num income-cell"><strong>{formatCurrency(totalIncome)}</strong></td>
                <td className="num expense-cell"><strong>{formatCurrency(totalExpenses)}</strong></td>
                <td className={`num ${net >= 0 ? 'income-cell' : 'expense-cell'}`}><strong>{formatCurrency(net)}</strong></td>
                <td className={`num ${closing >= 0 ? 'income-cell' : 'expense-cell'}`}><strong>{formatCurrency(closing)}</strong></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
