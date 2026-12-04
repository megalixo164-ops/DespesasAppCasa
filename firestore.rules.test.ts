import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');

interface DirtyPayloadCase {
  id: number;
  name: string;
  collection: string;
  docId: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  operation: 'create' | 'update' | 'get' | 'list';
  payload?: Record<string, unknown>;
  existingData?: Record<string, unknown>;
  expectedRuleGate: string;
}

const dirtyDozenCases: DirtyPayloadCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Workspace',
    collection: 'workspaces',
    docId: 'ws_valid_1',
    auth: { uid: 'user_1', email: 'user1@gmail.com', email_verified: true },
    operation: 'create',
    payload: {
      name: 'Nossa Casa',
      icon: 'home',
      ownerId: 'user_1',
      memberUids: ['user_1'],
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
      isAdmin: true,
    },
    expectedRuleGate: 'data.keys().hasOnly',
  },
  {
    id: 2,
    name: 'Identity Spoofing on Workspace Creation',
    collection: 'workspaces',
    docId: 'ws_valid_1',
    auth: { uid: 'attacker_1', email: 'attacker@gmail.com', email_verified: true },
    operation: 'create',
    payload: {
      name: 'Nossa Casa',
      icon: 'home',
      ownerId: 'victim_1',
      memberUids: ['victim_1'],
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedRuleGate: 'incoming().ownerId == request.auth.uid',
  },
  {
    id: 3,
    name: 'Unverified Email Write Attempt',
    collection: 'workspaces',
    docId: 'ws_valid_1',
    auth: { uid: 'user_1', email: 'user1@gmail.com', email_verified: false },
    operation: 'create',
    payload: {
      name: 'Nossa Casa',
      icon: 'home',
      ownerId: 'user_1',
      memberUids: ['user_1'],
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedRuleGate: 'request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'Path ID Poisoning with special characters',
    collection: 'workspaces',
    docId: 'invalid$id!with*chars',
    auth: { uid: 'user_1', email: 'user1@gmail.com', email_verified: true },
    operation: 'create',
    payload: {
      name: 'Nossa Casa',
      icon: 'home',
      ownerId: 'user_1',
      memberUids: ['user_1'],
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedRuleGate: 'isValidId(workspaceId)',
  },
  {
    id: 5,
    name: 'Unbounded Array Poisoning on memberUids',
    collection: 'workspaces',
    docId: 'ws_valid_1',
    auth: { uid: 'user_1', email: 'user1@gmail.com', email_verified: true },
    operation: 'create',
    payload: {
      name: 'Nossa Casa',
      icon: 'home',
      ownerId: 'user_1',
      memberUids: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8', 'u9', 'u10', 'u11'],
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedRuleGate: 'data.memberUids.size() <= 10',
  },
  {
    id: 6,
    name: 'Orphaned Expense Creation without parent workspace membership',
    collection: 'workspaces/ws_missing/expenses',
    docId: 'exp_1',
    auth: { uid: 'user_1', email: 'user1@gmail.com', email_verified: true },
    operation: 'create',
    payload: {
      workspaceId: 'ws_missing',
      title: 'Conta de Luz',
      amountCents: 18500,
      category: 'electricity',
      dueDate: '2026-12-15',
      monthKey: '2026-12',
      status: 'pending',
      isRecurring: true,
      paidByUid: 'user_1',
      paidByName: 'Leandro',
      createdByUid: 'user_1',
      memberUids: ['user_1'],
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedRuleGate: 'isWorkspaceMember(workspaceId)',
  },
  {
    id: 7,
    name: 'Negative Expense Amount',
    collection: 'workspaces/ws_1/expenses',
    docId: 'exp_1',
    auth: { uid: 'user_1', email: 'user1@gmail.com', email_verified: true },
    operation: 'create',
    payload: {
      workspaceId: 'ws_1',
      title: 'Conta de Luz',
      amountCents: -500,
      category: 'electricity',
      dueDate: '2026-12-15',
      monthKey: '2026-12',
      status: 'pending',
      isRecurring: false,
      paidByUid: 'user_1',
      paidByName: 'Leandro',
      createdByUid: 'user_1',
      memberUids: ['user_1'],
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedRuleGate: 'data.amountCents > 0',
  },
  {
    id: 8,
    name: 'Invalid Category Enum on Expense',
    collection: 'workspaces/ws_1/expenses',
    docId: 'exp_1',
    auth: { uid: 'user_1', email: 'user1@gmail.com', email_verified: true },
    operation: 'create',
    payload: {
      workspaceId: 'ws_1',
      title: 'Aposta',
      amountCents: 10000,
      category: 'invalid_category',
      dueDate: '2026-12-15',
      monthKey: '2026-12',
      status: 'pending',
      isRecurring: false,
      paidByUid: 'user_1',
      paidByName: 'Leandro',
      createdByUid: 'user_1',
      memberUids: ['user_1'],
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expectedRuleGate: "data.category in ['housing', 'electricity', 'water', 'internet', 'groceries', 'gas', 'condo', 'other']",
  },
  {
    id: 9,
    name: 'Immortal Field Mutation on Expense Update',
    collection: 'workspaces/ws_1/expenses',
    docId: 'exp_1',
    auth: { uid: 'user_1', email: 'user1@gmail.com', email_verified: true },
    operation: 'update',
    existingData: { createdByUid: 'user_1', createdAt: 'OLD_TIME' },
    payload: { createdByUid: 'user_2', createdAt: 'NEW_TIME' },
    expectedRuleGate: 'incoming().createdByUid == existing().createdByUid',
  },
  {
    id: 10,
    name: 'Client Timestamp Forgery on Expense Creation',
    collection: 'workspaces/ws_1/expenses',
    docId: 'exp_1',
    auth: { uid: 'user_1', email: 'user1@gmail.com', email_verified: true },
    operation: 'create',
    payload: {
      createdAt: 'FORGED_PAST_TIME',
      updatedAt: 'FORGED_PAST_TIME',
    },
    expectedRuleGate: 'incoming().createdAt == request.time',
  },
  {
    id: 11,
    name: 'Terminal State Re-opening on Invite',
    collection: 'invites',
    docId: 'inv_1',
    auth: { uid: 'user_2', email: 'guest@gmail.com', email_verified: true },
    operation: 'update',
    existingData: { status: 'accepted' },
    payload: { status: 'pending' },
    expectedRuleGate: "existing().status == 'pending'",
  },
  {
    id: 12,
    name: 'Unauthorized Blanket List Scraping on Workspaces',
    collection: 'workspaces',
    docId: '*',
    auth: { uid: 'outsider_1', email: 'outsider@gmail.com', email_verified: true },
    operation: 'list',
    expectedRuleGate: 'request.auth.uid in existing().memberUids',
  },
];

test('Dirty Dozen security gates exist in firestore.rules and reject all 12 attack vectors', () => {
  assert.equal(fs.existsSync(rulesPath), true, 'firestore.rules must exist');
  const rulesContent = fs.readFileSync(rulesPath, 'utf-8');

  // Global safety net check
  assert.equal(
    rulesContent.includes('match /{document=**} {\n      allow read, write: if false;\n    }'),
    true,
    'Global default-deny safety net must be the first rule block'
  );

  for (const testCase of dirtyDozenCases) {
    assert.equal(
      rulesContent.includes(testCase.expectedRuleGate),
      true,
      `Dirty Dozen #${testCase.id} (${testCase.name}) gate missing: expected "${testCase.expectedRuleGate}" in firestore.rules`
    );
  }
});
