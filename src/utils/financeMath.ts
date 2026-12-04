import {
  CategoryId,
  Expense,
  ExpenseComputedState,
  ExpenseFilterTab,
  VALIDATION_LIMITS,
  WorkspaceMember,
} from '../types/finance';
import { getCategoryMeta } from './categories';

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberMaskFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrencyBRL(amountCents: number): string {
  const safeCents = Number.isFinite(amountCents) ? Math.round(amountCents) : 0;
  // Replace non-breaking space with normal space for predictable testing and rendering
  return brlFormatter.format(safeCents / 100).replace(/\u00a0/g, ' ');
}

export function formatCurrencyInputMask(amountCents: number): string {
  const safeCents = Math.max(0, Number.isFinite(amountCents) ? Math.round(amountCents) : 0);
  return numberMaskFormatter.format(safeCents / 100);
}

export function parseCurrencyInputToCents(rawInput: string): number {
  const digitsOnly = rawInput.replace(/\D/g, '');
  if (!digitsOnly) return 0;
  const parsed = parseInt(digitsOnly, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(parsed, VALIDATION_LIMITS.MAX_AMOUNT_CENTS);
}

export function getExpenseComputedState(
  expense: Pick<Expense, 'status' | 'dueDate'>,
  todayISO: string
): ExpenseComputedState {
  if (expense.status === 'paid') {
    return 'paid';
  }
  if (expense.dueDate < todayISO) {
    return 'overdue';
  }
  return 'pending';
}

export interface MonthlySummary {
  totalExpectedCents: number;
  totalPaidCents: number;
  totalRemainingCents: number;
  totalOverdueCents: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
  totalCount: number;
  progressPercent: number;
}

export function calculateMonthlySummary(expenses: Expense[], todayISO: string): MonthlySummary {
  let totalExpectedCents = 0;
  let totalPaidCents = 0;
  let totalRemainingCents = 0;
  let totalOverdueCents = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let overdueCount = 0;

  for (const exp of expenses) {
    const cents = Math.max(0, Math.round(exp.amountCents));
    totalExpectedCents += cents;
    const state = getExpenseComputedState(exp, todayISO);
    if (state === 'paid') {
      totalPaidCents += cents;
      paidCount += 1;
    } else if (state === 'overdue') {
      totalRemainingCents += cents;
      totalOverdueCents += cents;
      overdueCount += 1;
      pendingCount += 1;
    } else {
      totalRemainingCents += cents;
      pendingCount += 1;
    }
  }

  const progressPercent =
    totalExpectedCents > 0
      ? Math.min(100, Math.round((totalPaidCents / totalExpectedCents) * 100))
      : 0;

  return {
    totalExpectedCents,
    totalPaidCents,
    totalRemainingCents,
    totalOverdueCents,
    paidCount,
    pendingCount,
    overdueCount,
    totalCount: expenses.length,
    progressPercent,
  };
}

export function filterAndSortExpenses(
  expenses: Expense[],
  filter: ExpenseFilterTab,
  todayISO: string
): Expense[] {
  const filtered = expenses.filter((exp) => {
    if (filter === 'all') return true;
    const state = getExpenseComputedState(exp, todayISO);
    if (filter === 'paid') return state === 'paid';
    if (filter === 'overdue') return state === 'overdue';
    if (filter === 'pending') return state === 'pending' || state === 'overdue';
    return true;
  });

  // Sort priority: Overdue first (earliest due date), then Pending (earliest due date), then Paid (latest due date)
  return [...filtered].sort((a, b) => {
    const stateA = getExpenseComputedState(a, todayISO);
    const stateB = getExpenseComputedState(b, todayISO);
    const rank = { overdue: 0, pending: 1, paid: 2 };
    if (rank[stateA] !== rank[stateB]) {
      return rank[stateA] - rank[stateB];
    }
    return a.dueDate.localeCompare(b.dueDate);
  });
}

export interface MemberSplitItem {
  uid: string;
  displayName: string;
  photoURL: string;
  paidCents: number;
  fairShareCents: number;
  netBalanceCents: number; // positive = has to receive, negative = owes
  sharePercentOfPaid: number;
}

export interface SettlementTransfer {
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  amountCents: number;
}

export interface MemberSplitReport {
  totalPaidCents: number;
  fairSharePerMemberCents: number;
  members: MemberSplitItem[];
  settlements: SettlementTransfer[];
}

export function calculateMemberSplits(
  expenses: Expense[],
  workspaceMembers: WorkspaceMember[]
): MemberSplitReport {
  const paidExpenses = expenses.filter((e) => e.status === 'paid');
  const totalPaidCents = paidExpenses.reduce((sum, e) => sum + Math.max(0, e.amountCents), 0);

  // Ensure every payer in expenses is represented even if member profile is still syncing
  const memberMap = new Map<string, { uid: string; displayName: string; photoURL: string }>();
  for (const m of workspaceMembers) {
    memberMap.set(m.uid, {
      uid: m.uid,
      displayName: m.displayName,
      photoURL: m.photoURL || '',
    });
  }
  for (const exp of expenses) {
    if (!memberMap.has(exp.paidByUid)) {
      memberMap.set(exp.paidByUid, {
        uid: exp.paidByUid,
        displayName: exp.paidByName || 'Membro',
        photoURL: '',
      });
    }
  }

  const allMembers = Array.from(memberMap.values());
  const memberCount = Math.max(1, allMembers.length);
  const fairSharePerMemberCents = Math.round(totalPaidCents / memberCount);

  const paidByMember = new Map<string, number>();
  for (const m of allMembers) {
    paidByMember.set(m.uid, 0);
  }
  for (const exp of paidExpenses) {
    const prev = paidByMember.get(exp.paidByUid) || 0;
    paidByMember.set(exp.paidByUid, prev + Math.max(0, exp.amountCents));
  }

  const members: MemberSplitItem[] = allMembers.map((m) => {
    const paidCents = paidByMember.get(m.uid) || 0;
    const netBalanceCents = paidCents - fairSharePerMemberCents;
    const sharePercentOfPaid =
      totalPaidCents > 0 ? Math.round((paidCents / totalPaidCents) * 100) : 0;
    return {
      uid: m.uid,
      displayName: m.displayName,
      photoURL: m.photoURL,
      paidCents,
      fairShareCents: fairSharePerMemberCents,
      netBalanceCents,
      sharePercentOfPaid,
    };
  });

  // Compute minimum settlement transfers between debtors and creditors
  const debtors = members
    .filter((m) => m.netBalanceCents < -1)
    .map((m) => ({ uid: m.uid, name: m.displayName, amount: Math.abs(m.netBalanceCents) }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = members
    .filter((m) => m.netBalanceCents > 1)
    .map((m) => ({ uid: m.uid, name: m.displayName, amount: m.netBalanceCents }))
    .sort((a, b) => b.amount - a.amount);

  const settlements: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const transferAmount = Math.min(debtors[i].amount, creditors[j].amount);
    if (transferAmount > 0) {
      settlements.push({
        fromUid: debtors[i].uid,
        fromName: debtors[i].name,
        toUid: creditors[j].uid,
        toName: creditors[j].name,
        amountCents: transferAmount,
      });
    }
    debtors[i].amount -= transferAmount;
    creditors[j].amount -= transferAmount;
    if (debtors[i].amount <= 1) i++;
    if (creditors[j].amount <= 1) j++;
  }

  return {
    totalPaidCents,
    fairSharePerMemberCents,
    members,
    settlements,
  };
}

export interface CategoryBreakdownItem {
  category: CategoryId;
  label: string;
  shortLabel: string;
  accentHex: string;
  amountCents: number;
  percentage: number;
  count: number;
}

export function calculateCategoryBreakdown(expenses: Expense[]): CategoryBreakdownItem[] {
  const totalCents = expenses.reduce((sum, e) => sum + Math.max(0, e.amountCents), 0);
  if (totalCents === 0) return [];

  const grouped = new Map<CategoryId, { amountCents: number; count: number }>();
  for (const exp of expenses) {
    const current = grouped.get(exp.category) || { amountCents: 0, count: 0 };
    grouped.set(exp.category, {
      amountCents: current.amountCents + Math.max(0, exp.amountCents),
      count: current.count + 1,
    });
  }

  const items: CategoryBreakdownItem[] = [];
  for (const [category, data] of grouped.entries()) {
    const meta = getCategoryMeta(category);
    items.push({
      category,
      label: meta.label,
      shortLabel: meta.shortLabel,
      accentHex: meta.accentHex,
      amountCents: data.amountCents,
      percentage: Math.round((data.amountCents / totalCents) * 100),
      count: data.count,
    });
  }

  return items.sort((a, b) => b.amountCents - a.amountCents);
}

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatMonthYearPtBR(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = parseInt(yearStr, 10);
  const monthIndex = parseInt(monthStr, 10) - 1;
  if (!Number.isFinite(year) || monthIndex < 0 || monthIndex > 11) {
    return monthKey;
  }
  return `${MONTH_NAMES_PT[monthIndex]} de ${year}`;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = parseInt(yearStr, 10);
  const monthIndex = parseInt(monthStr, 10) - 1;
  const date = new Date(Date.UTC(year, monthIndex + deltaMonths, 1));
  const nextYear = date.getUTCFullYear();
  const nextMonth = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${nextYear}-${nextMonth}`;
}

export function formatDueDatePtBR(dueDateISO: string): string {
  const parts = dueDateISO.split('-');
  if (parts.length !== 3) return dueDateISO;
  return `${parts[2]}/${parts[1]}`;
}
