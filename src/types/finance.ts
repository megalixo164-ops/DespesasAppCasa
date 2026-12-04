export type CategoryId =
  | 'housing'
  | 'electricity'
  | 'water'
  | 'internet'
  | 'groceries'
  | 'gas'
  | 'condo'
  | 'other';

export type ExpenseStatus = 'paid' | 'pending';

export type ExpenseComputedState = 'paid' | 'overdue' | 'pending';

export type ExpenseFilterTab = 'all' | 'pending' | 'overdue' | 'paid';

// Validation constants synchronized with firebase-blueprint.json
export const VALIDATION_LIMITS = {
  MAX_WORKSPACE_NAME_LEN: 80,
  MAX_WORKSPACE_ICON_LEN: 30,
  MAX_EXPENSE_TITLE_LEN: 100,
  MAX_MEMBER_NAME_LEN: 100,
  MAX_INVITE_EMAIL_LEN: 254,
  MAX_AMOUNT_CENTS: 1000000000,
  MAX_MEMBERS_PER_WORKSPACE: 10,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  MONTH_KEY_PATTERN: /^[0-9]{4}-[0-9]{2}$/,
} as const;

export interface Workspace {
  id: string;
  name: string;
  icon: string;
  ownerId: string;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  uid: string;
  displayName: string;
  photoURL: string;
  role: 'owner' | 'member';
  memberUids: string[];
  joinedAt?: unknown;
}

export interface WorkspaceInvite {
  id: string;
  workspaceId: string;
  workspaceName: string;
  invitedEmail: string;
  invitedByUid: string;
  invitedByName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Expense {
  id: string;
  workspaceId: string;
  title: string;
  amountCents: number;
  category: CategoryId;
  dueDate: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  status: ExpenseStatus;
  isRecurring: boolean;
  paidByUid: string;
  paidByName: string;
  createdByUid: string;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NewExpenseInput {
  title: string;
  amountCents: number;
  category: CategoryId;
  dueDate: string;
  status: ExpenseStatus;
  isRecurring: boolean;
  paidByUid: string;
  paidByName: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}
