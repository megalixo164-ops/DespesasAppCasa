import { Expense, Workspace, WorkspaceInvite, WorkspaceMember } from '../types/finance';

export const DEMO_USER = {
  uid: 'demo_user_leandro',
  displayName: 'Leandro Guterres',
  email: 'leandro.guterres.70@gmail.com',
  photoURL: '',
};

export function getCurrentMonthKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function buildDemoInitialState(monthKey: string): {
  workspaces: Workspace[];
  membersByWorkspace: Record<string, WorkspaceMember[]>;
  expensesByWorkspace: Record<string, Expense[]>;
  invites: WorkspaceInvite[];
} {
  const wsHomeId = 'ws_nossa_casa';
  const wsTripId = 'ws_viagem_serra';

  const workspaces: Workspace[] = [
    {
      id: wsHomeId,
      name: 'Nossa Casa',
      icon: 'home',
      ownerId: DEMO_USER.uid,
      memberUids: [DEMO_USER.uid, 'demo_user_mariana', 'demo_user_rafael'],
    },
    {
      id: wsTripId,
      name: 'Viagem Fim de Ano',
      icon: 'plane',
      ownerId: DEMO_USER.uid,
      memberUids: [DEMO_USER.uid, 'demo_user_mariana'],
    },
  ];

  const membersByWorkspace: Record<string, WorkspaceMember[]> = {
    [wsHomeId]: [
      {
        id: DEMO_USER.uid,
        workspaceId: wsHomeId,
        uid: DEMO_USER.uid,
        displayName: 'Leandro Guterres',
        photoURL: '',
        role: 'owner',
        memberUids: [DEMO_USER.uid, 'demo_user_mariana', 'demo_user_rafael'],
      },
      {
        id: 'demo_user_mariana',
        workspaceId: wsHomeId,
        uid: 'demo_user_mariana',
        displayName: 'Mariana Costa',
        photoURL: '',
        role: 'member',
        memberUids: [DEMO_USER.uid, 'demo_user_mariana', 'demo_user_rafael'],
      },
      {
        id: 'demo_user_rafael',
        workspaceId: wsHomeId,
        uid: 'demo_user_rafael',
        displayName: 'Rafael Silva',
        photoURL: '',
        role: 'member',
        memberUids: [DEMO_USER.uid, 'demo_user_mariana', 'demo_user_rafael'],
      },
    ],
    [wsTripId]: [
      {
        id: DEMO_USER.uid,
        workspaceId: wsTripId,
        uid: DEMO_USER.uid,
        displayName: 'Leandro Guterres',
        photoURL: '',
        role: 'owner',
        memberUids: [DEMO_USER.uid, 'demo_user_mariana'],
      },
      {
        id: 'demo_user_mariana',
        workspaceId: wsTripId,
        uid: 'demo_user_mariana',
        displayName: 'Mariana Costa',
        photoURL: '',
        role: 'member',
        memberUids: [DEMO_USER.uid, 'demo_user_mariana'],
      },
    ],
  };

  const expensesByWorkspace: Record<string, Expense[]> = {
    [wsHomeId]: [
      {
        id: 'exp_home_1',
        workspaceId: wsHomeId,
        title: 'Aluguel Residencial',
        amountCents: 240000, // R$ 2.400,00
        category: 'housing',
        dueDate: `${monthKey}-05`,
        monthKey,
        status: 'paid',
        isRecurring: true,
        paidByUid: DEMO_USER.uid,
        paidByName: 'Leandro Guterres',
        createdByUid: DEMO_USER.uid,
        memberUids: [DEMO_USER.uid, 'demo_user_mariana', 'demo_user_rafael'],
      },
      {
        id: 'exp_home_2',
        workspaceId: wsHomeId,
        title: 'Taxa de Condomínio',
        amountCents: 68000, // R$ 680,00
        category: 'condo',
        dueDate: `${monthKey}-10`,
        monthKey,
        status: 'paid',
        isRecurring: true,
        paidByUid: 'demo_user_mariana',
        paidByName: 'Mariana Costa',
        createdByUid: 'demo_user_mariana',
        memberUids: [DEMO_USER.uid, 'demo_user_mariana', 'demo_user_rafael'],
      },
      {
        id: 'exp_home_3',
        workspaceId: wsHomeId,
        title: 'Conta de Luz',
        amountCents: 24590, // R$ 245,90
        category: 'electricity',
        dueDate: `${monthKey}-01`, // Vencida se hoje > dia 01
        monthKey,
        status: 'pending',
        isRecurring: true,
        paidByUid: 'demo_user_rafael',
        paidByName: 'Rafael Silva',
        createdByUid: DEMO_USER.uid,
        memberUids: [DEMO_USER.uid, 'demo_user_mariana', 'demo_user_rafael'],
      },
      {
        id: 'exp_home_4',
        workspaceId: wsHomeId,
        title: 'Compra do Mês Atacadista',
        amountCents: 92000, // R$ 920,00
        category: 'groceries',
        dueDate: `${monthKey}-12`,
        monthKey,
        status: 'paid',
        isRecurring: false,
        paidByUid: 'demo_user_mariana',
        paidByName: 'Mariana Costa',
        createdByUid: 'demo_user_mariana',
        memberUids: [DEMO_USER.uid, 'demo_user_mariana', 'demo_user_rafael'],
      },
      {
        id: 'exp_home_5',
        workspaceId: wsHomeId,
        title: 'Internet Fibra 600MB',
        amountCents: 13990, // R$ 139,90
        category: 'internet',
        dueDate: `${monthKey}-20`,
        monthKey,
        status: 'pending',
        isRecurring: true,
        paidByUid: DEMO_USER.uid,
        paidByName: 'Leandro Guterres',
        createdByUid: DEMO_USER.uid,
        memberUids: [DEMO_USER.uid, 'demo_user_mariana', 'demo_user_rafael'],
      },
      {
        id: 'exp_home_6',
        workspaceId: wsHomeId,
        title: 'Conta de Água e Esgoto',
        amountCents: 11250, // R$ 112,50
        category: 'water',
        dueDate: `${monthKey}-22`,
        monthKey,
        status: 'pending',
        isRecurring: true,
        paidByUid: 'demo_user_rafael',
        paidByName: 'Rafael Silva',
        createdByUid: DEMO_USER.uid,
        memberUids: [DEMO_USER.uid, 'demo_user_mariana', 'demo_user_rafael'],
      },
    ],
    [wsTripId]: [
      {
        id: 'exp_trip_1',
        workspaceId: wsTripId,
        title: 'Reserva Chalé na Serra',
        amountCents: 185000,
        category: 'housing',
        dueDate: `${monthKey}-15`,
        monthKey,
        status: 'paid',
        isRecurring: false,
        paidByUid: DEMO_USER.uid,
        paidByName: 'Leandro Guterres',
        createdByUid: DEMO_USER.uid,
        memberUids: [DEMO_USER.uid, 'demo_user_mariana'],
      },
      {
        id: 'exp_trip_2',
        workspaceId: wsTripId,
        title: 'Mercado e Bebidas Viagem',
        amountCents: 46000,
        category: 'groceries',
        dueDate: `${monthKey}-24`,
        monthKey,
        status: 'pending',
        isRecurring: false,
        paidByUid: 'demo_user_mariana',
        paidByName: 'Mariana Costa',
        createdByUid: 'demo_user_mariana',
        memberUids: [DEMO_USER.uid, 'demo_user_mariana'],
      },
    ],
  };

  const invites: WorkspaceInvite[] = [
    {
      id: 'inv_demo_1',
      workspaceId: wsHomeId,
      workspaceName: 'Nossa Casa',
      invitedEmail: 'camila.souza@gmail.com',
      invitedByUid: DEMO_USER.uid,
      invitedByName: 'Leandro Guterres',
      status: 'pending',
    },
  ];

  return {
    workspaces,
    membersByWorkspace,
    expensesByWorkspace,
    invites,
  };
}
