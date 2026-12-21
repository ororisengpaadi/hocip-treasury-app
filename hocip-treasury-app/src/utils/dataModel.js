import dayjs from 'dayjs';
import { v4 as uuidv4 } from 'uuid';
import { MONTHS } from './calculations';

export const DATA_VERSION = 2;

// Financial year bounds, derived from the month list so they never drift.
export const FY_START = `${MONTHS[0].key}-01`;
export const FY_END   = dayjs(`${MONTHS[MONTHS.length - 1].key}-01`).endOf('month').format('YYYY-MM-DD');

// Legacy income columns keep their field names as ids so old records map 1:1.
export const DEFAULT_INCOME_CATEGORIES = [
  { id: 'tithes',       label: 'Tithes' },
  { id: 'offerings',    label: 'Offerings' },
  { id: 'pledges',      label: 'Pledges' },
  { id: 'buildingFund', label: 'Building Fund' },
  { id: 'bankInterest', label: 'Bank Interest' },
];

// Matches the groups the treasurer described: stipends, maintenance, general.
export const DEFAULT_EXPENSE_CATEGORIES = [
  'Salaries & Stipends',
  'Church Maintenance',
  'Electricity',
  'Water',
  'Transport',
  'General Expenses',
  'Other',
];

const LEGACY_INCOME_FIELDS = ['tithes', 'offerings', 'pledges', 'bankInterest'];

export function newId() {
  return uuidv4();
}

function toNumber(v) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function cleanLabel(label) {
  return String(label ?? '').trim().replace(/\s+/g, ' ');
}

export function sameLabel(a, b) {
  return cleanLabel(a).toLowerCase() === cleanLabel(b).toLowerCase();
}

export function getDefaultData() {
  return {
    version: DATA_VERSION,
    financialYear: '2025-2026',
    settings: {
      incomeCategories: DEFAULT_INCOME_CATEGORIES.map(c => ({ ...c, archived: false })),
      expenseCategories: DEFAULT_EXPENSE_CATEGORIES.map(label => ({ id: newId(), label, archived: false })),
      approvers: ['Pastor', 'Treasurer'],
      openingBalance: 0,
    },
    income: [],
    expenses: [],
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * Bring any saved file (v1 flat fields or v2) up to the current shape.
 * Returns { data, migrated } so the caller can back up the original first.
 */
export function normaliseData(raw) {
  const base = getDefaultData();
  if (!raw || typeof raw !== 'object') return { data: base, migrated: false };

  const migrated = (raw.version ?? 1) < DATA_VERSION;
  const rawSettings = raw.settings ?? {};
  const rawIncome   = Array.isArray(raw.income)   ? raw.income   : [];
  const rawExpenses = Array.isArray(raw.expenses) ? raw.expenses : [];

  // ── Income categories ──────────────────────────────────────────
  const incomeCategories = Array.isArray(rawSettings.incomeCategories) && rawSettings.incomeCategories.length
    ? rawSettings.incomeCategories.map(c => ({ id: c.id, label: cleanLabel(c.label), archived: !!c.archived }))
    : base.settings.incomeCategories;

  // ── Expense categories (v1 had free-text "purpose") ───────────
  let expenseCategories;
  if (Array.isArray(rawSettings.expenseCategories) && rawSettings.expenseCategories.length) {
    expenseCategories = rawSettings.expenseCategories.map(c => ({ id: c.id, label: cleanLabel(c.label), archived: !!c.archived }));
  } else if (rawExpenses.some(e => e.purpose)) {
    // Seed from what the treasurer already typed, so nothing is lost or renamed.
    expenseCategories = [];
    rawExpenses.forEach(e => {
      const label = cleanLabel(e.purpose);
      if (label && !expenseCategories.some(c => sameLabel(c.label, label))) {
        expenseCategories.push({ id: newId(), label, archived: false });
      }
    });
    if (!expenseCategories.some(c => sameLabel(c.label, 'Other'))) {
      expenseCategories.push({ id: newId(), label: 'Other', archived: false });
    }
  } else {
    expenseCategories = base.settings.expenseCategories;
  }

  // ── Approvers (seed from past "Approved By" values) ───────────
  let approvers = Array.isArray(rawSettings.approvers) ? rawSettings.approvers.map(cleanLabel).filter(Boolean) : [];
  if (!Array.isArray(rawSettings.approvers)) {
    approvers = [...base.settings.approvers];
    rawExpenses.forEach(e => {
      const name = cleanLabel(e.approvedBy);
      if (name && !approvers.some(a => sameLabel(a, name))) approvers.push(name);
    });
  }

  // ── Records ────────────────────────────────────────────────────
  const income = rawIncome.map(r => {
    const amounts = {};
    if (r.amounts && typeof r.amounts === 'object') {
      Object.entries(r.amounts).forEach(([k, v]) => { if (toNumber(v)) amounts[k] = toNumber(v); });
    } else {
      LEGACY_INCOME_FIELDS.forEach(f => { if (toNumber(r[f])) amounts[f] = toNumber(r[f]); });
    }
    const total = Object.values(amounts).reduce((a, b) => a + b, 0);
    return {
      id:        r.id || newId(),
      date:      r.date,
      receiptNo: cleanLabel(r.receiptNo),
      name:      cleanLabel(r.name),
      amounts,
      totalPaid: Math.round(total * 100) / 100,
    };
  });

  const expenses = rawExpenses.map(r => {
    let categoryId = r.categoryId;
    if (!categoryId || !expenseCategories.some(c => c.id === categoryId)) {
      const match = expenseCategories.find(c => sameLabel(c.label, r.purpose))
        || expenseCategories.find(c => sameLabel(c.label, 'Other'));
      categoryId = match?.id;
    }
    return {
      id:          r.id || newId(),
      date:        r.date,
      categoryId,
      description: cleanLabel(r.description),
      bankCharges: toNumber(r.bankCharges),
      amount:      toNumber(r.amount),
      approvedBy:  cleanLabel(r.approvedBy),
    };
  });

  return {
    migrated,
    data: {
      ...raw,
      version: DATA_VERSION,
      financialYear: raw.financialYear || base.financialYear,
      settings: {
        ...rawSettings,
        incomeCategories,
        expenseCategories,
        approvers,
        openingBalance: toNumber(rawSettings.openingBalance),
      },
      income,
      expenses,
    },
  };
}

// ── Lookups ──────────────────────────────────────────────────────
export function activeCategories(list) {
  return list.filter(c => !c.archived);
}

export function categoryLabel(list, id) {
  return list.find(c => c.id === id)?.label ?? 'Uncategorised';
}

/** Categories to show as columns: active ones, plus archived ones that hold money. */
export function reportIncomeCategories(categories, income) {
  return categories.filter(c => !c.archived || income.some(r => toNumber(r.amounts?.[c.id])));
}

// ── Dates ────────────────────────────────────────────────────────
export function isInFinancialYear(date) {
  return !!date && date >= FY_START && date <= FY_END;
}

/** Today if it falls inside the financial year, otherwise the nearest FY boundary. */
export function defaultEntryDate() {
  const today = dayjs().format('YYYY-MM-DD');
  if (today < FY_START) return FY_START;
  if (today > FY_END) return FY_END;
  return today;
}

// ── Receipts ─────────────────────────────────────────────────────
/** Suggest the next receipt number, keeping the zero padding already in use. */
export function nextReceiptNo(income) {
  let max = 0;
  let width = 3;
  income.forEach(r => {
    const m = /^(\d+)$/.exec(r.receiptNo || '');
    if (m) {
      const n = parseInt(m[1], 10);
      if (n >= max) { max = n; width = Math.max(width, m[1].length); }
    }
  });
  return String(max + 1).padStart(width, '0');
}

// ── Settings helpers (pure: return new lists) ────────────────────
/** Find a category by label (restoring it if archived) or append a new one. */
export function addCategory(list, label) {
  const clean = cleanLabel(label);
  const existing = list.find(c => sameLabel(c.label, clean));
  if (existing) {
    return {
      id: existing.id,
      list: existing.archived ? list.map(c => (c.id === existing.id ? { ...c, archived: false } : c)) : list,
    };
  }
  const id = newId();
  return { id, list: [...list, { id, label: clean, archived: false }] };
}

export function addName(list, name) {
  const clean = cleanLabel(name);
  const existing = list.find(n => sameLabel(n, clean));
  return existing ? { value: existing, list } : { value: clean, list: [...list, clean] };
}
