import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCategoryBreakdown,
  calculateMemberSplits,
  calculateMonthlySummary,
  filterAndSortExpenses,
  formatCurrencyBRL,
  formatMonthYearPtBR,
  getExpenseComputedState,
  parseCurrencyInputToCents,
  shiftMonthKey,
} from './financeMath';
import { Expense, WorkspaceMember } from '../types/finance';

const sampleMembers: WorkspaceMember[] = [
  {
    id: 'u1',
    workspaceId: 'ws_1',
    uid: 'u1',
    displayName: 'Leandro',
    photoURL: '',
    role: 'owner',
    memberUids: ['u1', 'u2'],
  },
  {
    id: 'u2',
    workspaceId: 'ws_1',
    uid: 'u2',
    displayName: 'Mariana',
    photoURL: '',
    role: 'member',
    memberUids: ['u1', 'u2'],
  },
];

const sampleExpenses: Expense[] = [
  {
    id: 'e1',
    workspaceId: 'ws_1',
    title: 'Aluguel',
    amountCents: 240000, // R$ 2.400,00
    category: 'housing',
    dueDate: '2026-12-05',
    monthKey: '2026-12',
    status: 'paid',
    isRecurring: true,
    paidByUid: 'u1',
    paidByName: 'Leandro',
    createdByUid: 'u1',
    memberUids: ['u1', 'u2'],
  },
  {
    id: 'e2',
    workspaceId: 'ws_1',
    title: 'Conta de Luz',
    amountCents: 26000, // R$ 260,00
    category: 'electricity',
    dueDate: '2026-12-01',
    monthKey: '2026-12',
    status: 'pending',
    isRecurring: true,
    paidByUid: 'u2',
    paidByName: 'Mariana',
    createdByUid: 'u1',
    memberUids: ['u1', 'u2'],
  },
  {
    id: 'e3',
    workspaceId: 'ws_1',
    title: 'Compra do Mês',
    amountCents: 80000, // R$ 800,00
    category: 'groceries',
    dueDate: '2026-12-10',
    monthKey: '2026-12',
    status: 'paid',
    isRecurring: false,
    paidByUid: 'u2',
    paidByName: 'Mariana',
    createdByUid: 'u2',
    memberUids: ['u1', 'u2'],
  },
  {
    id: 'e4',
    workspaceId: 'ws_1',
    title: 'Internet Fibra',
    amountCents: 14000, // R$ 140,00
    category: 'internet',
    dueDate: '2026-12-20',
    monthKey: '2026-12',
    status: 'pending',
    isRecurring: true,
    paidByUid: 'u1',
    paidByName: 'Leandro',
    createdByUid: 'u1',
    memberUids: ['u1', 'u2'],
  },
];

test('formatCurrencyBRL and parseCurrencyInputToCents handle Brazilian Real formatting accurately', () => {
  assert.equal(formatCurrencyBRL(0), 'R$ 0,00');
  assert.equal(formatCurrencyBRL(18590), 'R$ 185,90');
  assert.equal(formatCurrencyBRL(240000), 'R$ 2.400,00');
  assert.equal(parseCurrencyInputToCents('R$ 1.250,90'), 125090);
  assert.equal(parseCurrencyInputToCents('abc'), 0);
});

test('getExpenseComputedState identifies paid, overdue, and pending bills relative to today', () => {
  const today = '2026-12-03';
  assert.equal(getExpenseComputedState(sampleExpenses[0], today), 'paid');
  assert.equal(getExpenseComputedState(sampleExpenses[1], today), 'overdue'); // due 2026-12-01 < 2026-12-03
  assert.equal(getExpenseComputedState(sampleExpenses[3], today), 'pending'); // due 2026-12-20 >= 2026-12-03
});

test('calculateMonthlySummary computes expected, paid, remaining, overdue and percentage', () => {
  const summary = calculateMonthlySummary(sampleExpenses, '2026-12-03');
  assert.equal(summary.totalExpectedCents, 360000); // R$ 3.600,00
  assert.equal(summary.totalPaidCents, 320000); // R$ 3.200,00
  assert.equal(summary.totalRemainingCents, 40000); // R$ 400,00
  assert.equal(summary.totalOverdueCents, 26000); // R$ 260,00
  assert.equal(summary.paidCount, 2);
  assert.equal(summary.overdueCount, 1);
  assert.equal(summary.pendingCount, 2); // 1 overdue + 1 upcoming pending
  assert.equal(summary.progressPercent, 89); // 320000 / 360000 = 88.88% -> 89%
});

test('calculateMemberSplits computes individual paid totals and exact settlement transfers', () => {
  const report = calculateMemberSplits(sampleExpenses, sampleMembers);
  // Paid expenses: Leandro paid 240000, Mariana paid 80000 -> Total Paid = 320000, Fair Share = 160000 each
  assert.equal(report.totalPaidCents, 320000);
  assert.equal(report.fairSharePerMemberCents, 160000);
  assert.equal(report.settlements.length, 1);
  assert.equal(report.settlements[0].fromName, 'Mariana');
  assert.equal(report.settlements[0].toName, 'Leandro');
  assert.equal(report.settlements[0].amountCents, 80000); // Mariana owes Leandro R$ 800,00
});

test('filterAndSortExpenses orders overdue first, then pending, then paid', () => {
  const sortedAll = filterAndSortExpenses(sampleExpenses, 'all', '2026-12-03');
  assert.equal(sortedAll[0].id, 'e2'); // overdue first
  assert.equal(sortedAll[1].id, 'e4'); // pending next
  assert.equal(sortedAll[2].id, 'e1'); // paid

  const overdueOnly = filterAndSortExpenses(sampleExpenses, 'overdue', '2026-12-03');
  assert.equal(overdueOnly.length, 1);
  assert.equal(overdueOnly[0].id, 'e2');
});

test('calculateCategoryBreakdown and month navigation helpers work properly', () => {
  const breakdown = calculateCategoryBreakdown(sampleExpenses);
  assert.equal(breakdown[0].category, 'housing');
  assert.equal(breakdown[0].amountCents, 240000);
  assert.equal(shiftMonthKey('2026-12', 1), '2027-01');
  assert.equal(shiftMonthKey('2026-01', -1), '2025-12');
  assert.equal(formatMonthYearPtBR('2026-12'), 'Dezembro de 2026');
});
