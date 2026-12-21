import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import dayjs from 'dayjs';
import {
  MONTHS, filterByMonth, getMonthlyTotals, sumAmounts, expenseTotal, expensesByCategory, formatCurrency,
} from './calculations';
import { categoryLabel, reportIncomeCategories, FY_START, FY_END } from './dataModel';

// ── Palette (matches the app) ───────────────────────────────────
const NAVY  = '#0b3d91';
const BLUE  = '#0a63ce';
const GREEN = '#1e8449';
const RED   = '#c0392b';
const INK   = '#1d1d1f';
const MUTED = '#5b6878';
const GRID  = '#e3e8ef';
const TINT  = '#f3f7fc';
const SERIES = ['#0a63ce', '#1e8449', '#e08e0b', '#8e44ad', '#16a085', '#d35400', '#34495e', '#c2185b'];

const CHURCH = 'AFM Dzingidzingi Throne of God';
const M = 14; // page margin (mm)

// ── Small helpers ───────────────────────────────────────────────
function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const fill = (doc, hex) => doc.setFillColor(...rgb(hex));
const stroke = (doc, hex) => doc.setDrawColor(...rgb(hex));
const ink = (doc, hex) => doc.setTextColor(...rgb(hex));

/** Mix a colour with white: t=0 → colour, t=1 → white. */
function lighten(hex, t) {
  const [r, g, b] = rgb(hex);
  const mix = c => Math.round(c + (255 - c) * t);
  return `#${[mix(r), mix(g), mix(b)].map(c => c.toString(16).padStart(2, '0')).join('')}`;
}

// The PDF standard fonts have no non-breaking space glyph.
const money = v => formatCurrency(v).replace(/\u00a0/g, ' ');

function moneyShort(v) {
  const a = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (a >= 1e6) return `${sign}R${(a / 1e6).toFixed(1)}m`;
  if (a >= 1e3) return `${sign}R${(a / 1e3).toFixed(a >= 1e4 ? 0 : 1)}k`;
  return `${sign}R${Math.round(a)}`;
}

function font(doc, size, style = 'normal', color = INK) {
  doc.setFont('helvetica', style);
  doc.setFontSize(size);
  ink(doc, color);
}

function fitText(doc, text, maxW) {
  if (doc.getTextWidth(text) <= maxW) return text;
  let t = text;
  while (t.length > 1 && doc.getTextWidth(`${t}...`) > maxW) t = t.slice(0, -1);
  return `${t}...`;
}

/** Round axis maximum up to a 1/2/2.5/5 × 10^k step. */
function niceScale(min, max, ticks = 4) {
  if (max === min) max = min + 1;
  const raw = (max - min) / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(s => s * mag).find(s => s >= raw);
  return {
    lo: Math.floor(min / step) * step,
    hi: Math.ceil(max / step) * step,
    step,
  };
}

/** Filled polygon from absolute points. */
function polygon(doc, pts, style = 'F') {
  const [x0, y0] = pts[0];
  const deltas = pts.slice(1).map(([x, y], i) => [x - pts[i][0], y - pts[i][1]]);
  doc.lines(deltas, x0, y0, [1, 1], style, true);
}

async function loadLogo() {
  if (typeof document === 'undefined') return null;
  try {
    const res = await fetch('/logo.png');
    const blob = await res.blob();
    const bmp = await createImageBitmap(blob);
    const size = 160;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    canvas.getContext('2d').drawImage(bmp, 0, 0, size, size);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

// ── Page furniture ──────────────────────────────────────────────
function header(doc, logo, title, subtitle) {
  const W = doc.internal.pageSize.getWidth();
  fill(doc, NAVY);
  doc.rect(0, 0, W, 32, 'F');
  fill(doc, BLUE);
  doc.rect(0, 32, W, 1.4, 'F');

  let tx = M;
  if (logo) {
    fill(doc, '#ffffff');
    doc.roundedRect(M, 6, 20, 20, 3, 3, 'F');
    doc.addImage(logo, 'PNG', M + 1.5, 7.5, 17, 17);
    tx = M + 25;
  }
  font(doc, 8.5, 'bold', '#b9cdf0');
  doc.text(CHURCH.toUpperCase(), tx, 11.5);
  font(doc, 18, 'bold', '#ffffff');
  doc.text(title, tx, 20);
  font(doc, 9.5, 'normal', '#dbe6f7');
  doc.text(subtitle, tx, 26.5);
  return 42;
}

function sectionTitle(doc, x, y, text, sub) {
  fill(doc, BLUE);
  doc.rect(x, y - 3.6, 1.2, 4.6, 'F');
  font(doc, 11, 'bold', INK);
  doc.text(text, x + 3.5, y);
  if (sub) {
    font(doc, 8, 'normal', MUTED);
    doc.text(sub, x + 3.5 + doc.getTextWidth(text) * (11 / 8) * 0 + 0, y + 4.2);
  }
  return y + (sub ? 8 : 5);
}

function kpiTiles(doc, y, tiles) {
  const W = doc.internal.pageSize.getWidth();
  const gap = 4;
  const w = (W - 2 * M - gap * (tiles.length - 1)) / tiles.length;
  tiles.forEach((t, i) => {
    const x = M + i * (w + gap);
    fill(doc, lighten(t.color, 0.92));
    doc.roundedRect(x, y, w, 21, 2.5, 2.5, 'F');
    fill(doc, t.color);
    doc.roundedRect(x, y, 1.6, 21, 0.8, 0.8, 'F');
    font(doc, 7.5, 'bold', MUTED);
    doc.text(t.label.toUpperCase(), x + 5, y + 6.5);
    font(doc, 13, 'bold', t.color);
    doc.text(fitText(doc, money(t.value), w - 8), x + 5, y + 14);
    if (t.note) {
      font(doc, 7, 'normal', MUTED);
      doc.text(fitText(doc, t.note, w - 8), x + 5, y + 18.5);
    }
  });
  return y + 21;
}

function footers(doc, stamp) {
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    stroke(doc, GRID);
    doc.setLineWidth(0.3);
    doc.line(M, H - 11, W - M, H - 11);
    font(doc, 7.5, 'normal', MUTED);
    doc.text(`${CHURCH}  |  Treasury report  |  Generated ${stamp}`, M, H - 6.5);
    doc.text(`Page ${i} of ${n}`, W - M, H - 6.5, { align: 'right' });
  }
}

// ── Charts ──────────────────────────────────────────────────────
function legend(doc, x, y, items) {
  font(doc, 7.5, 'normal', MUTED);
  let cx = x;
  items.forEach(it => {
    fill(doc, it.color);
    doc.roundedRect(cx, y - 2.4, 3, 3, 0.6, 0.6, 'F');
    doc.text(it.name, cx + 4.2, y);
    cx += 4.2 + doc.getTextWidth(it.name) + 5;
  });
  return cx - x;
}

function axes(doc, { x, y, w, h, scale, fmt = moneyShort }) {
  const { lo, hi, step } = scale;
  const yOf = v => y + h - ((v - lo) / (hi - lo)) * h;
  doc.setLineWidth(0.2);
  font(doc, 7, 'normal', MUTED);
  for (let v = lo; v <= hi + step / 2; v += step) {
    const yy = yOf(v);
    stroke(doc, v === 0 ? '#aab4c3' : GRID);
    doc.setLineWidth(v === 0 ? 0.35 : 0.2);
    doc.line(x, yy, x + w, yy);
    doc.text(fmt(v), x - 2, yy + 1, { align: 'right' });
  }
  return yOf;
}

/** Grouped (or stacked) bars per month. */
function barChart(doc, { x, y, w, h, labels, series, stacked = false }) {
  const totals = labels.map((_, i) => series.reduce((a, s) => a + Math.max(0, s.values[i]), 0));
  const max = stacked ? Math.max(...totals, 0) : Math.max(...series.flatMap(s => s.values), 0);
  const scale = niceScale(0, max || 1);
  const yOf = axes(doc, { x, y, w, h, scale });
  const slot = w / labels.length;
  const groupW = slot * 0.7;

  labels.forEach((label, i) => {
    const gx = x + i * slot + (slot - groupW) / 2;
    if (stacked) {
      let base = 0;
      series.forEach(s => {
        const v = Math.max(0, s.values[i]);
        if (!v) return;
        fill(doc, s.color);
        doc.rect(gx, yOf(base + v), groupW, yOf(base) - yOf(base + v), 'F');
        base += v;
      });
    } else {
      const bw = groupW / series.length;
      series.forEach((s, k) => {
        const v = Math.max(0, s.values[i]);
        if (!v) return;
        fill(doc, s.color);
        const top = yOf(v);
        doc.roundedRect(gx + k * bw + 0.25, top, bw - 0.5, yOf(0) - top, 0.6, 0.6, 'F');
        // square off the bottom corners
        doc.rect(gx + k * bw + 0.25, Math.max(top, yOf(0) - 0.6), bw - 0.5, Math.min(0.6, yOf(0) - top), 'F');
      });
    }
    font(doc, 7, 'normal', MUTED);
    doc.text(label, x + i * slot + slot / 2, y + h + 4, { align: 'center' });
  });

  const lw = (() => {
    font(doc, 7.5, 'normal', MUTED);
    return series.reduce((a, s) => a + 4.2 + doc.getTextWidth(s.name) + 5, 0) - 5;
  })();
  legend(doc, x + w - lw, y - 3, series);
}

/** Line with soft area fill; supports negative values. */
function lineChart(doc, { x, y, w, h, labels, values, color }) {
  const scale = niceScale(Math.min(0, ...values), Math.max(0, ...values));
  const yOf = axes(doc, { x, y, w, h, scale });
  const slot = w / labels.length;
  const pts = values.map((v, i) => [x + i * slot + slot / 2, yOf(v)]);

  fill(doc, lighten(color, 0.85));
  polygon(doc, [[pts[0][0], yOf(Math.max(scale.lo, 0))], ...pts, [pts[pts.length - 1][0], yOf(Math.max(scale.lo, 0))]]);

  stroke(doc, color);
  doc.setLineWidth(0.7);
  for (let i = 1; i < pts.length; i++) doc.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);

  pts.forEach(([px, py], i) => {
    fill(doc, '#ffffff');
    stroke(doc, values[i] < 0 ? RED : color);
    doc.setLineWidth(0.5);
    doc.circle(px, py, 0.9, 'FD');
    font(doc, 7, 'normal', MUTED);
    doc.text(labels[i], px, y + h + 4, { align: 'center' });
  });

  const last = pts[pts.length - 1];
  font(doc, 7.5, 'bold', values[values.length - 1] < 0 ? RED : color);
  doc.text(money(values[values.length - 1]), last[0], last[1] - 2.5, { align: 'right' });
}

/** Donut with a legend (label, %, amount) to its right. */
function donut(doc, { x, y, size, items, centreLabel }) {
  const total = items.reduce((a, it) => a + it.value, 0);
  const r = size / 2;
  const cx = x + r;
  const cy = y + r;

  if (total <= 0) {
    stroke(doc, GRID);
    doc.setLineWidth(r * 0.42);
    doc.circle(cx, cy, r * 0.79, 'S');
  } else {
    let a0 = -Math.PI / 2;
    items.forEach(it => {
      if (it.value <= 0) return;
      const a1 = a0 + (it.value / total) * Math.PI * 2;
      const steps = Math.max(2, Math.ceil(((a1 - a0) * 180) / Math.PI / 4));
      const outer = [];
      const inner = [];
      for (let k = 0; k <= steps; k++) {
        const a = a0 + ((a1 - a0) * k) / steps;
        outer.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
        inner.unshift([cx + r * 0.58 * Math.cos(a), cy + r * 0.58 * Math.sin(a)]);
      }
      fill(doc, it.color);
      polygon(doc, [...outer, ...inner]);
      a0 = a1;
    });
  }

  font(doc, 7, 'bold', MUTED);
  doc.text(centreLabel, cx, cy - 1.5, { align: 'center' });
  font(doc, 8.5, 'bold', INK);
  doc.text(moneyShort(total), cx, cy + 3, { align: 'center' });

  const lx = x + size + 4;
  let ly = y + 3;
  items.forEach(it => {
    fill(doc, it.color);
    doc.roundedRect(lx, ly - 2.6, 3, 3, 0.6, 0.6, 'F');
    const pct = total ? (it.value / total) * 100 : 0;
    font(doc, 8, 'normal', INK);
    doc.text(fitText(doc, it.label, 19), lx + 4.5, ly);
    font(doc, 8, 'bold', INK);
    doc.text(pct > 0 && pct < 1 ? '<1%' : `${Math.round(pct)}%`, lx + 32, ly, { align: 'right' });
    font(doc, 7.5, 'normal', MUTED);
    doc.text(moneyShort(it.value), lx + 45, ly, { align: 'right' });
    ly += 5.6;
  });
}

/** Horizontal bars, largest first, with value labels. */
function hBars(doc, { x, y, w, items, color, empty }) {
  if (!items.length) {
    font(doc, 8.5, 'normal', MUTED);
    doc.text(empty, x, y + 5);
    return;
  }
  const labelW = 34;
  const valueW = 22;
  const barW = w - labelW - valueW;
  const max = Math.max(...items.map(i => i.value), 1);
  items.forEach((it, i) => {
    const yy = y + i * 7;
    font(doc, 8, 'normal', INK);
    doc.text(fitText(doc, it.label, labelW - 3), x, yy + 3.4);
    fill(doc, TINT);
    doc.roundedRect(x + labelW, yy, barW, 4.6, 1, 1, 'F');
    fill(doc, i === 0 ? color : lighten(color, 0.25 + Math.min(i, 5) * 0.08));
    doc.roundedRect(x + labelW, yy, Math.max(1.5, (it.value / max) * barW), 4.6, 1, 1, 'F');
    font(doc, 7.5, 'bold', INK);
    doc.text(moneyShort(it.value), x + w, yy + 3.6, { align: 'right' });
  });
}

// ── Tables ──────────────────────────────────────────────────────
const tableTheme = {
  theme: 'grid',
  styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.8, lineColor: rgb(GRID), lineWidth: 0.15, textColor: rgb(INK) },
  headStyles: { fillColor: rgb(NAVY), textColor: [255, 255, 255], fontStyle: 'bold', lineWidth: 0 },
  footStyles: { fillColor: rgb('#e8eef7'), textColor: rgb(INK), fontStyle: 'bold' },
  alternateRowStyles: { fillColor: rgb('#f7f9fc') },
  margin: { left: M, right: M, bottom: 16 },
  showFoot: 'lastPage',
};

function table(doc, startY, { head, body, foot, numericFrom, columnStyles = {}, ...rest }) {
  const cs = { ...columnStyles };
  if (numericFrom != null) {
    for (let i = numericFrom; i < head[0].length; i++) cs[i] = { halign: 'right', ...(cs[i] || {}) };
  }
  autoTable(doc, {
    ...tableTheme,
    startY,
    head,
    body,
    foot,
    columnStyles: cs,
    didParseCell: d => {
      if (d.section !== 'body' && cs[d.column.index]?.halign) d.cell.styles.halign = cs[d.column.index].halign;
    },
    ...rest,
  });
  return doc.lastAutoTable.finalY;
}

function ensureSpace(doc, y, needed) {
  if (y + needed > doc.internal.pageSize.getHeight() - 18) {
    doc.addPage('a4', 'portrait');
    return M + 4;
  }
  return y;
}

// ── Shared sections ─────────────────────────────────────────────
function transactionTables(doc, y, income, expenses, data, categories) {
  const { expenseCategories } = data.settings;

  y = ensureSpace(doc, y + 8, 30);
  y = sectionTitle(doc, M, y, `Income transactions (${income.length})`);
  if (income.length) {
    y = table(doc, y + 1, {
      head: [['Date', 'Receipt', 'Name', 'Total', ...categories.map(c => c.label)]],
      body: income.map(r => [
        dayjs(r.date).format('DD MMM YYYY'), r.receiptNo || '-', r.name, money(r.totalPaid),
        ...categories.map(c => (r.amounts?.[c.id] ? money(r.amounts[c.id]) : '-')),
      ]),
      foot: [['', '', 'Total', money(income.reduce((a, r) => a + r.totalPaid, 0)),
        ...categories.map(c => money(sumAmounts(income, c.id)))]],
      numericFrom: 3,
      columnStyles: { 3: { fontStyle: 'bold' } },
      styles: { ...tableTheme.styles, fontSize: categories.length > 5 ? 7 : 7.5 },
    });
  } else {
    font(doc, 8.5, 'normal', MUTED);
    doc.text('No income recorded.', M + 3.5, y + 4);
    y += 6;
  }

  y = ensureSpace(doc, y + 10, 30);
  y = sectionTitle(doc, M, y, `Expense transactions (${expenses.length})`);
  if (expenses.length) {
    y = table(doc, y + 1, {
      head: [['Date', 'Category', 'Description', 'Approved by', 'Bank charges', 'Amount', 'Total']],
      body: expenses.map(r => [
        dayjs(r.date).format('DD MMM YYYY'),
        categoryLabel(expenseCategories, r.categoryId),
        r.description || '-',
        r.approvedBy || '-',
        money(r.bankCharges),
        money(r.amount),
        money(expenseTotal(r)),
      ]),
      foot: [['', '', '', 'Total',
        money(expenses.reduce((a, r) => a + r.bankCharges, 0)),
        money(expenses.reduce((a, r) => a + r.amount, 0)),
        money(expenses.reduce((a, r) => a + expenseTotal(r), 0))]],
      numericFrom: 4,
      columnStyles: { 6: { fontStyle: 'bold' } },
    });
  } else {
    font(doc, 8.5, 'normal', MUTED);
    doc.text('No expenses recorded.', M + 3.5, y + 4);
    y += 6;
  }
  return y;
}

function compositionRow(doc, y, income, expenses, data, categories) {
  const W = doc.internal.pageSize.getWidth();
  const half = (W - 2 * M - 8) / 2;

  sectionTitle(doc, M, y, 'Where the income came from');
  sectionTitle(doc, M + half + 8, y, 'Where the money went');
  const items = categories.map((c, i) => ({ label: c.label, value: sumAmounts(income, c.id), color: SERIES[i % SERIES.length] }));
  donut(doc, { x: M + 2, y: y + 5, size: 34, items, centreLabel: 'INCOME' });

  const top = expensesByCategory(expenses, data.settings.expenseCategories)
    .slice(0, 6)
    .map(c => ({ label: c.label, value: c.total }));
  hBars(doc, { x: M + half + 8, y: y + 6, w: half, items: top, color: RED, empty: 'No expenses recorded.' });
  return y + 5 + Math.max(36, items.length * 5.6, top.length * 7);
}

// ── Reports ─────────────────────────────────────────────────────
async function annualPdf(doc, data, logo) {
  const { openingBalance = 0, incomeCategories } = data.settings;
  const categories = reportIncomeCategories(incomeCategories, data.income);
  const monthly = getMonthlyTotals(data.income, data.expenses, categories);
  const W = doc.internal.pageSize.getWidth();

  let running = openingBalance;
  const runningValues = monthly.map(m => (running += m.balance));
  const totalIncome = monthly.reduce((a, m) => a + m.totalIncome, 0);
  const totalExpenses = monthly.reduce((a, m) => a + m.totalExpenses, 0);
  const closing = openingBalance + totalIncome - totalExpenses;
  const labels = monthly.map(m => m.short.split(' ')[0]);

  let y = header(doc, logo, 'Annual Financial Report',
    `Financial year ${dayjs(FY_START).format('1 MMMM YYYY')} to ${dayjs(FY_END).format('D MMMM YYYY')}`);

  y = kpiTiles(doc, y, [
    { label: 'Opening balance', value: openingBalance, color: NAVY, note: `At ${dayjs(FY_START).format('D MMM YYYY')}` },
    { label: 'Total income', value: totalIncome, color: GREEN, note: `${data.income.length} receipts` },
    { label: 'Total expenses', value: totalExpenses, color: RED, note: `${data.expenses.length} payments` },
    { label: 'Closing balance', value: closing, color: closing >= 0 ? BLUE : RED, note: 'Check against bank statement' },
  ]) + 11;

  sectionTitle(doc, M, y, 'Income vs expenses by month');
  barChart(doc, {
    x: M + 14, y: y + 6, w: W - 2 * M - 16, h: 48, labels,
    series: [
      { name: 'Income', color: GREEN, values: monthly.map(m => m.totalIncome) },
      { name: 'Expenses', color: RED, values: monthly.map(m => m.totalExpenses) },
    ],
  });
  y += 66;

  sectionTitle(doc, M, y, 'Running balance (cash on hand at month end)');
  lineChart(doc, { x: M + 14, y: y + 6, w: W - 2 * M - 16, h: 38, labels, values: runningValues, color: BLUE });
  y += 56;

  compositionRow(doc, y, data.income, data.expenses, data, categories);

  // ── Page 2 (landscape): monthly breakdown ─────────────────────
  doc.addPage('a4', 'landscape');
  const LW = doc.internal.pageSize.getWidth();
  y = header(doc, logo, 'Monthly Breakdown', 'Income by category, expenses and balances for each month');

  sectionTitle(doc, M, y, 'Income by category, month by month');
  barChart(doc, {
    x: M + 14, y: y + 6, w: LW - 2 * M - 16, h: 30, labels, stacked: true,
    series: categories.map((c, i) => ({ name: c.label, color: SERIES[i % SERIES.length], values: monthly.map(m => m.byCategory[c.id]) })),
  });
  y += 45;

  let run = openingBalance;
  table(doc, y, {
    head: [['Month', ...categories.map(c => c.label), 'Total income', 'Total expenses', 'Monthly balance', 'Running balance']],
    body: [
      ['Opening balance', ...categories.map(() => ''), '', '', '', money(openingBalance)],
      ...monthly.map(m => {
        run += m.balance;
        return [m.label, ...categories.map(c => money(m.byCategory[c.id])), money(m.totalIncome), money(m.totalExpenses), money(m.balance), money(run)];
      }),
    ],
    foot: [['Year total', ...categories.map(c => money(monthly.reduce((a, m) => a + m.byCategory[c.id], 0))),
      money(totalIncome), money(totalExpenses), money(totalIncome - totalExpenses), money(closing)]],
    numericFrom: 1,
    styles: { ...tableTheme.styles, cellPadding: 1.45 },
    columnStyles: { 0: { fontStyle: 'bold' } },
    didParseCell: d => {
      const ncol = categories.length + 5;
      if (d.section !== 'body' && d.column.index > 0) d.cell.styles.halign = 'right';
      if (d.section === 'body' && d.column.index >= ncol - 2 && String(d.cell.raw).startsWith('-')) {
        d.cell.styles.textColor = rgb(RED);
      }
    },
  });

  // ── Transactions (portrait) ───────────────────────────────────
  doc.addPage('a4', 'portrait');
  y = header(doc, logo, 'Transactions', 'Every income and expense record for the financial year');
  const sortByDate = list => [...list].sort((a, b) => a.date.localeCompare(b.date));
  transactionTables(doc, y - 4, sortByDate(data.income), sortByDate(data.expenses), data, categories);
}

async function monthlyPdf(doc, data, logo, monthKey) {
  const { openingBalance = 0, incomeCategories } = data.settings;
  const categories = reportIncomeCategories(incomeCategories, data.income);
  const idx = MONTHS.findIndex(m => m.key === monthKey);
  const month = MONTHS[idx];
  const income = filterByMonth(data.income, monthKey).sort((a, b) => a.date.localeCompare(b.date));
  const expenses = filterByMonth(data.expenses, monthKey).sort((a, b) => a.date.localeCompare(b.date));
  const monthly = getMonthlyTotals(data.income, data.expenses, categories);
  const W = doc.internal.pageSize.getWidth();

  const totalIncome = income.reduce((a, r) => a + r.totalPaid, 0);
  const totalExpenses = expenses.reduce((a, r) => a + expenseTotal(r), 0);
  const broughtForward = openingBalance + monthly.slice(0, idx).reduce((a, m) => a + m.balance, 0);
  const carried = broughtForward + totalIncome - totalExpenses;

  let y = header(doc, logo, `Monthly Report: ${month.label}`,
    `Financial year ${dayjs(FY_START).format('YYYY')}/${dayjs(FY_END).format('YYYY')}`);

  y = kpiTiles(doc, y, [
    { label: 'Brought forward', value: broughtForward, color: NAVY, note: `From ${idx ? MONTHS[idx - 1].label : 'opening balance'}` },
    { label: 'Income', value: totalIncome, color: GREEN, note: `${income.length} receipts` },
    { label: 'Expenses', value: totalExpenses, color: RED, note: `${expenses.length} payments` },
    { label: 'Carried forward', value: carried, color: carried >= 0 ? BLUE : RED, note: `Net ${money(totalIncome - totalExpenses)}` },
  ]) + 11;

  // Income per service date
  const byDate = new Map();
  income.forEach(r => byDate.set(r.date, (byDate.get(r.date) || 0) + r.totalPaid));
  const dates = [...byDate.keys()].sort();
  sectionTitle(doc, M, y, 'Income per service');
  if (dates.length) {
    barChart(doc, {
      x: M + 14, y: y + 6, w: W - 2 * M - 16, h: 36,
      labels: dates.map(d => dayjs(d).format('D MMM')),
      series: [{ name: 'Income', color: GREEN, values: dates.map(d => byDate.get(d)) }],
    });
    y += 54;
  } else {
    font(doc, 8.5, 'normal', MUTED);
    doc.text('No income recorded this month.', M + 3.5, y + 6);
    y += 14;
  }

  y = compositionRow(doc, y, income, expenses, data, categories) + 6;

  const half = (W - 2 * M - 8) / 2;
  y = ensureSpace(doc, y, 50);
  sectionTitle(doc, M, y, 'Income by category');
  sectionTitle(doc, M + half + 8, y, 'Expenses by category');
  const yIncome = table(doc, y + 2, {
    head: [['Category', 'Amount']],
    body: categories.map(c => [c.label, money(sumAmounts(income, c.id))]),
    foot: [['Total income', money(totalIncome)]],
    numericFrom: 1,
    tableWidth: half,
    margin: { ...tableTheme.margin, right: W - M - half },
  });
  const expCats = expensesByCategory(expenses, data.settings.expenseCategories);
  const yExp = table(doc, y + 2, {
    head: [['Category', 'Amount']],
    body: expCats.length ? expCats.map(c => [c.label, money(c.total)]) : [['None', money(0)]],
    foot: [['Total expenses', money(totalExpenses)]],
    numericFrom: 1,
    tableWidth: half,
    margin: { ...tableTheme.margin, left: M + half + 8 },
  });
  y = Math.max(yIncome, yExp);

  transactionTables(doc, y, income, expenses, data, categories);
}

/**
 * Build and download a PDF report.
 * Without monthKey: full financial-year report. With monthKey ('2025-10'): that month.
 */
export async function exportPdf(data, { monthKey = null, save = true } = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  const logo = await loadLogo();
  const stamp = dayjs().format('D MMM YYYY HH:mm');

  doc.setProperties({
    title: monthKey ? `Treasury report ${monthKey}` : 'Annual treasury report',
    subject: CHURCH,
    creator: 'HOCIP Treasury App',
  });

  if (monthKey) await monthlyPdf(doc, data, logo, monthKey);
  else await annualPdf(doc, data, logo);

  footers(doc, stamp);

  const name = monthKey
    ? `AFM_Treasury_${MONTHS.find(m => m.key === monthKey)?.label.replace(' ', '_')}.pdf`
    : `AFM_Treasury_Annual_Report_${dayjs().format('YYYY-MM-DD')}.pdf`;
  if (!save) return doc;
  doc.save(name);
  return doc;
}
