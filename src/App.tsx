/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderPlus,
  LogOut,
  MailCheck,
  Pencil,
  Plus,
  Repeat,
  Settings,
  UserPlus,
  Wallet,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  Expense,
  ExpenseFilterTab,
  NewExpenseInput,
  ToastMessage,
  VALIDATION_LIMITS,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
} from './types/finance';
import { getCategoryMeta } from './utils/categories';
import {
  buildDemoInitialState,
  DEMO_USER,
  getCurrentMonthKey,
  getTodayISO,
} from './utils/demoSeed';
import {
  calculateMonthlySummary,
  filterAndSortExpenses,
  formatCurrencyBRL,
  formatDueDatePtBR,
  formatMonthYearPtBR,
  getExpenseComputedState,
  shiftMonthKey,
} from './utils/financeMath';
import {
  clearInviteParamsFromBrowserUrl,
  loadPendingInviteFromStorage,
  parseInviteFromSearch,
  PendingInviteLinkData,
  savePendingInviteToStorage,
} from './utils/inviteLinks';
import { CategoryIcon, WorkspaceIcon } from './components/CategoryIcon';
import { SkeletonDashboard } from './components/SkeletonDashboard';
import { ToastContainer } from './components/ToastContainer';
import { LoginScreen } from './components/LoginScreen';
import { DonutChartCard } from './components/DonutChartCard';
import { MemberSplitCard } from './components/MemberSplitCard';
import { QuickExpenseModal } from './components/QuickExpenseModal';
import { WorkspaceModal } from './components/WorkspaceModal';
import { InvitePromptModal } from './components/InvitePromptModal';

const LOCAL_USER_STORAGE_KEY = 'casaemdia_local_user_v1';
const LOCAL_STORE_STORAGE_KEY = 'casaemdia_local_store_v1';

interface LocalUserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
}

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Persisted direct login profile (used when accessing from external domains like Vercel or without popup)
  const [localProfile, setLocalProfile] = useState<LocalUserProfile | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(LOCAL_USER_STORAGE_KEY);
        if (raw) {
          return JSON.parse(raw) as LocalUserProfile;
        }
      } catch {
        // ignore storage errors
      }
    }
    return null;
  });

  // Detect invite link from URL query string or localStorage before login
  const [pendingLinkInvite, setPendingLinkInvite] = useState<PendingInviteLinkData | null>(() => {
    if (typeof window !== 'undefined') {
      const fromUrl = parseInviteFromSearch(window.location.search);
      if (fromUrl) {
        savePendingInviteToStorage(fromUrl);
        return fromUrl;
      }
      return loadPendingInviteFromStorage();
    }
    return null;
  });

  // Interactive demo / local persistence mode
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' || params.get('demo') === '1') {
        return true;
      }
      try {
        if (window.localStorage.getItem(LOCAL_USER_STORAGE_KEY)) {
          return true;
        }
      } catch {
        // ignore
      }
    }
    return false;
  });

  const todayISO = useMemo(() => getTodayISO(), []);
  const [activeMonthKey, setActiveMonthKey] = useState<string>(() => getCurrentMonthKey());
  const [filterTab, setFilterTab] = useState<ExpenseFilterTab>('all');

  // State for Workspaces, Members, Expenses, Invites
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>('');
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [allWorkspaceExpenses, setAllWorkspaceExpenses] = useState<Expense[]>([]);
  const [receivedInvites, setReceivedInvites] = useState<WorkspaceInvite[]>([]);
  const [sentInvites, setSentInvites] = useState<WorkspaceInvite[]>([]);
  const [isDataLoading, setIsDataLoading] = useState<boolean>(true);

  // Local / Demo store persisted in localStorage
  const [demoStore, setDemoStore] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(LOCAL_STORE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.workspaces) && parsed.workspaces.length > 0) {
            return parsed as ReturnType<typeof buildDemoInitialState>;
          }
        }
      } catch {
        // fallback to default initial state
      }
    }
    return buildDemoInitialState(getCurrentMonthKey());
  });

  // Save demoStore changes to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LOCAL_STORE_STORAGE_KEY, JSON.stringify(demoStore));
      } catch {
        // ignore quota error
      }
    }
  }, [demoStore]);

  // UI Modals & Dropdowns
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState<boolean>(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState<boolean>(false);
  const [workspaceModalTab, setWorkspaceModalTab] = useState<'invite' | 'create'>('invite');
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const creatingDefaultWorkspaceRef = useRef<boolean>(false);
  const dismissedEmailInviteIdsRef = useRef<Set<string>>(new Set());

  const pushToast = useCallback(
    (
      title: string,
      description?: string,
      variant: ToastMessage['variant'] = 'success'
    ) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, title, description, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // 1. Firebase Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setIsAuthReady(true);
      if (user) {
        setIsDemoMode(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // 2. Demo / Local Mode synchronization
  useEffect(() => {
    if (!isDemoMode) return;
    setWorkspaces(demoStore.workspaces);
    const targetWsId =
      activeWorkspaceId && demoStore.workspaces.some((w) => w.id === activeWorkspaceId)
        ? activeWorkspaceId
        : demoStore.workspaces[0]?.id || '';
    if (targetWsId !== activeWorkspaceId) {
      setActiveWorkspaceId(targetWsId);
    }
    setMembers(demoStore.membersByWorkspace[targetWsId] || []);
    setAllWorkspaceExpenses(demoStore.expensesByWorkspace[targetWsId] || []);
    setSentInvites(demoStore.invites);
    setReceivedInvites([]);
    setIsDataLoading(false);
  }, [isDemoMode, demoStore, activeWorkspaceId]);

  // 3. Real Firestore listeners when authenticated with Google
  useEffect(() => {
    if (!isAuthReady || !firebaseUser || isDemoMode) return;

    setIsDataLoading(true);
    const wsQuery = query(
      collection(db, 'workspaces'),
      where('memberUids', 'array-contains', firebaseUser.uid)
    );

    const unsubWorkspaces = onSnapshot(
      wsQuery,
      async (snapshot) => {
        const list: Workspace[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || 'Nossa Casa'),
            icon: String(data.icon || 'home'),
            ownerId: String(data.ownerId || firebaseUser.uid),
            memberUids: Array.isArray(data.memberUids) ? data.memberUids : [firebaseUser.uid],
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });

        // Do not auto-create default workspace if user arrived with a pending invite link they are about to accept
        if (list.length === 0 && !creatingDefaultWorkspaceRef.current && !pendingLinkInvite) {
          creatingDefaultWorkspaceRef.current = true;
          const defaultWsId = `ws_${firebaseUser.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)}_casa`;
          const wsPath = `workspaces/${defaultWsId}`;
          const memberPath = `workspaces/${defaultWsId}/members/${firebaseUser.uid}`;
          try {
            await setDoc(doc(db, 'workspaces', defaultWsId), {
              name: 'Nossa Casa',
              icon: 'home',
              ownerId: firebaseUser.uid,
              memberUids: [firebaseUser.uid],
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await setDoc(doc(db, 'workspaces', defaultWsId, 'members', firebaseUser.uid), {
              workspaceId: defaultWsId,
              uid: firebaseUser.uid,
              displayName: (firebaseUser.displayName || 'Morador Principal').slice(
                0,
                VALIDATION_LIMITS.MAX_MEMBER_NAME_LEN
              ),
              photoURL: (firebaseUser.photoURL || '').slice(0, 500),
              role: 'owner',
              memberUids: [firebaseUser.uid],
              joinedAt: serverTimestamp(),
            });
            pushToast('Área "Nossa Casa" criada!', 'Pronta para registrar e dividir suas contas.');
          } catch (error) {
            creatingDefaultWorkspaceRef.current = false;
            handleFirestoreError(error, OperationType.CREATE, wsPath || memberPath);
          }
          return;
        }

        setWorkspaces(list);
        setActiveWorkspaceId((prev) =>
          prev && list.some((w) => w.id === prev) ? prev : list[0]?.id || ''
        );
        setIsDataLoading(false);
      },
      (error) => {
        setIsDataLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'workspaces');
      }
    );

    // Invites received by user's Google email
    const userEmail = (firebaseUser.email || '').toLowerCase();
    let unsubReceivedInvites = () => {};
    if (userEmail) {
      const receivedQuery = query(
        collection(db, 'invites'),
        where('invitedEmail', '==', userEmail)
      );
      unsubReceivedInvites = onSnapshot(
        receivedQuery,
        (snap) => {
          const items: WorkspaceInvite[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                workspaceId: String(data.workspaceId),
                workspaceName: String(data.workspaceName),
                invitedEmail: String(data.invitedEmail),
                invitedByUid: String(data.invitedByUid),
                invitedByName: String(data.invitedByName),
                status: data.status as WorkspaceInvite['status'],
              };
            })
            .filter((inv) => inv.status === 'pending');
          setReceivedInvites(items);

          // Automatically prompt the user if they have a pending email invite and no link prompt is open
          const firstUnprompted = items.find(
            (inv) => !dismissedEmailInviteIdsRef.current.has(inv.id)
          );
          if (firstUnprompted) {
            setPendingLinkInvite((prev) =>
              prev || {
                workspaceId: firstUnprompted.workspaceId,
                workspaceName: firstUnprompted.workspaceName,
                invitedByName: firstUnprompted.invitedByName,
                inviteId: firstUnprompted.id,
                invitedEmail: firstUnprompted.invitedEmail,
              }
            );
          }
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'invites');
        }
      );
    }

    // Invites sent by user
    const sentQuery = query(
      collection(db, 'invites'),
      where('invitedByUid', '==', firebaseUser.uid)
    );
    const unsubSentInvites = onSnapshot(
      sentQuery,
      (snap) => {
        const items: WorkspaceInvite[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            workspaceId: String(data.workspaceId),
            workspaceName: String(data.workspaceName),
            invitedEmail: String(data.invitedEmail),
            invitedByUid: String(data.invitedByUid),
            invitedByName: String(data.invitedByName),
            status: data.status as WorkspaceInvite['status'],
          };
        });
        setSentInvites(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'invites');
      }
    );

    return () => {
      unsubWorkspaces();
      unsubReceivedInvites();
      unsubSentInvites();
    };
  }, [isAuthReady, firebaseUser, isDemoMode, pendingLinkInvite, pushToast]);

  // 4. Real-time listeners for active workspace's members and expenses
  useEffect(() => {
    if (!isAuthReady || !firebaseUser || isDemoMode || !activeWorkspaceId) return;

    const membersPath = `workspaces/${activeWorkspaceId}/members`;
    const expensesPath = `workspaces/${activeWorkspaceId}/expenses`;

    const membersQuery = query(
      collection(db, 'workspaces', activeWorkspaceId, 'members'),
      where('memberUids', 'array-contains', firebaseUser.uid)
    );

    const expensesQuery = query(
      collection(db, 'workspaces', activeWorkspaceId, 'expenses'),
      where('memberUids', 'array-contains', firebaseUser.uid)
    );

    const unsubMembers = onSnapshot(
      membersQuery,
      (snap) => {
        const list: WorkspaceMember[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            workspaceId: String(data.workspaceId || activeWorkspaceId),
            uid: String(data.uid || d.id),
            displayName: String(data.displayName || 'Membro'),
            photoURL: String(data.photoURL || ''),
            role: data.role === 'owner' ? 'owner' : 'member',
            memberUids: Array.isArray(data.memberUids) ? data.memberUids : [firebaseUser.uid],
          };
        });
        setMembers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, membersPath);
      }
    );

    const unsubExpenses = onSnapshot(
      expensesQuery,
      (snap) => {
        const list: Expense[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            workspaceId: String(data.workspaceId || activeWorkspaceId),
            title: String(data.title || 'Despesa'),
            amountCents: Number(data.amountCents) || 0,
            category: data.category || 'other',
            dueDate: String(data.dueDate || todayISO),
            monthKey: String(data.monthKey || activeMonthKey),
            status: data.status === 'paid' ? 'paid' : 'pending',
            isRecurring: Boolean(data.isRecurring),
            paidByUid: String(data.paidByUid || firebaseUser.uid),
            paidByName: String(data.paidByName || 'Membro'),
            createdByUid: String(data.createdByUid || firebaseUser.uid),
            memberUids: Array.isArray(data.memberUids) ? data.memberUids : [firebaseUser.uid],
          };
        });
        setAllWorkspaceExpenses(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, expensesPath);
      }
    );

    return () => {
      unsubMembers();
      unsubExpenses();
    };
  }, [isAuthReady, firebaseUser, isDemoMode, activeWorkspaceId, todayISO, activeMonthKey]);

  // 5. Auto-sync memberUids across expenses & member docs when a new member joins the workspace
  useEffect(() => {
    if (isDemoMode || !firebaseUser || !activeWorkspaceId) return;
    const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
    if (!activeWs || activeWs.memberUids.length <= 1) return;

    const wsUids = activeWs.memberUids;

    for (const exp of allWorkspaceExpenses) {
      const missing = wsUids.some((uid) => !exp.memberUids.includes(uid));
      if (missing) {
        updateDoc(doc(db, 'workspaces', activeWorkspaceId, 'expenses', exp.id), {
          memberUids: wsUids,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }

    for (const mem of members) {
      const missing = wsUids.some((uid) => !mem.memberUids.includes(uid));
      if (missing) {
        updateDoc(doc(db, 'workspaces', activeWorkspaceId, 'members', mem.id), {
          memberUids: wsUids,
        }).catch(() => {});
      }
    }
  }, [isDemoMode, firebaseUser, activeWorkspaceId, workspaces, allWorkspaceExpenses, members]);

  // Active user profile object (works seamlessly in Google Auth, Direct Email Login on Vercel, and Demo Mode)
  const currentUser = useMemo(() => {
    if (firebaseUser && !isDemoMode) {
      return {
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName || 'Usuário Google',
        email: firebaseUser.email || '',
        photoURL: firebaseUser.photoURL || '',
      };
    }
    if (localProfile) {
      return localProfile;
    }
    return DEMO_USER;
  }, [firebaseUser, isDemoMode, localProfile]);

  const currentWorkspace = useMemo(() => {
    return (
      workspaces.find((w) => w.id === activeWorkspaceId) ||
      workspaces[0] || {
        id: 'ws_default',
        name: 'Nossa Casa',
        icon: 'home',
        ownerId: currentUser.uid,
        memberUids: [currentUser.uid],
      }
    );
  }, [workspaces, activeWorkspaceId, currentUser.uid]);

  // Filter expenses for the selected Month/Year
  const monthExpenses = useMemo(() => {
    return allWorkspaceExpenses.filter((e) => e.monthKey === activeMonthKey);
  }, [allWorkspaceExpenses, activeMonthKey]);

  const summary = useMemo(
    () => calculateMonthlySummary(monthExpenses, todayISO),
    [monthExpenses, todayISO]
  );

  const visibleExpenses = useMemo(
    () => filterAndSortExpenses(monthExpenses, filterTab, todayISO),
    [monthExpenses, filterTab, todayISO]
  );

  // Handlers
  const handleGoogleLogin = async () => {
    setAuthError(null);
    setIsLoggingIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      pushToast('Bem-vindo ao CasaEmDia!', 'Sincronização em tempo real ativada.');
    } catch (err) {
      const errStr = err instanceof Error ? err.message : String(err);
      if (errStr.includes('popup-closed-by-user')) {
        setAuthError('A janela de login do Google foi fechada antes de concluir.');
      } else if (errStr.includes('unauthorized-domain')) {
        setAuthError(
          'Este domínio da Vercel ainda não está na lista de domínios autorizados do console Firebase. Use o Acesso Rápido com seu Nome e E-mail abaixo para entrar imediatamente!'
        );
      } else {
        setAuthError(
          'Use o Acesso Rápido com seu Nome e E-mail abaixo para entrar imediatamente neste navegador.'
        );
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDirectEmailLogin = (name: string, email: string) => {
    const cleanUid = `user_${email.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 28)}`;
    const profile: LocalUserProfile = {
      uid: cleanUid,
      displayName: name.slice(0, VALIDATION_LIMITS.MAX_MEMBER_NAME_LEN),
      email: email.slice(0, VALIDATION_LIMITS.MAX_INVITE_EMAIL_LEN),
      photoURL: '',
    };
    setLocalProfile(profile);
    try {
      window.localStorage.setItem(LOCAL_USER_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
    setIsDemoMode(true);
    setAuthError(null);

    // Check if there is a pending email invite in demoStore matching this user's email
    const matchingInvite = demoStore.invites.find(
      (inv) => inv.invitedEmail.toLowerCase() === email.toLowerCase() && inv.status === 'pending'
    );
    if (matchingInvite && !pendingLinkInvite) {
      setPendingLinkInvite({
        workspaceId: matchingInvite.workspaceId,
        workspaceName: matchingInvite.workspaceName,
        invitedByName: matchingInvite.invitedByName,
        inviteId: matchingInvite.id,
        invitedEmail: matchingInvite.invitedEmail,
      });
    }

    pushToast(
      `Olá, ${profile.displayName}!`,
      pendingLinkInvite
        ? `Confirme abaixo sua entrada no grupo "${pendingLinkInvite.workspaceName}".`
        : 'Acesso liberado ao CasaEmDia.'
    );
  };

  const handleSignOut = async () => {
    setLocalProfile(null);
    try {
      window.localStorage.removeItem(LOCAL_USER_STORAGE_KEY);
    } catch {
      // ignore
    }
    if (isDemoMode) {
      setIsDemoMode(false);
      return;
    }
    await signOut(auth);
    pushToast('Sessão encerrada', 'Até breve!', 'info');
  };

  // Unified handler to confirm joining a workspace via Invite Link or Email Invite
  const handleConfirmJoinInvite = async (inviteData: PendingInviteLinkData) => {
    if (inviteData.inviteId) {
      dismissedEmailInviteIdsRef.current.add(inviteData.inviteId);
    }
    savePendingInviteToStorage(null);
    clearInviteParamsFromBrowserUrl();
    setPendingLinkInvite(null);

    if (isDemoMode) {
      const joiningUid = localProfile ? localProfile.uid : 'demo_guest_joined';
      const joiningName = localProfile ? localProfile.displayName : 'Convidado via Link';

      setDemoStore((prev) => {
        const existsWs = prev.workspaces.find((w) => w.id === inviteData.workspaceId);
        if (existsWs) {
          const currentMembers = prev.membersByWorkspace[existsWs.id] || [];
          const hasMember = currentMembers.some((m) => m.uid === joiningUid);
          const nextMemberUids = Array.from(new Set([...existsWs.memberUids, joiningUid]));
          const nextMembers: WorkspaceMember[] = hasMember
            ? currentMembers
            : [
                ...currentMembers,
                {
                  id: joiningUid,
                  workspaceId: existsWs.id,
                  uid: joiningUid,
                  displayName: joiningName,
                  photoURL: '',
                  role: 'member',
                  memberUids: nextMemberUids,
                },
              ];
          return {
            ...prev,
            workspaces: prev.workspaces.map((w) =>
              w.id === existsWs.id ? { ...w, memberUids: nextMemberUids } : w
            ),
            membersByWorkspace: {
              ...prev.membersByWorkspace,
              [existsWs.id]: nextMembers,
            },
            invites: prev.invites.map((inv) =>
              inv.id === inviteData.inviteId ||
              (inv.workspaceId === existsWs.id &&
                inv.invitedEmail.toLowerCase() === (currentUser.email || '').toLowerCase())
                ? { ...inv, status: 'accepted' }
                : inv
            ),
          };
        } else {
          const newWs: Workspace = {
            id: inviteData.workspaceId,
            name: inviteData.workspaceName,
            icon: 'home',
            ownerId: currentUser.uid,
            memberUids: [currentUser.uid],
          };
          const ownerFromInvite: WorkspaceMember = {
            id: 'owner_invited_group',
            workspaceId: inviteData.workspaceId,
            uid: 'owner_invited_group',
            displayName: inviteData.invitedByName,
            photoURL: '',
            role: 'owner',
            memberUids: ['owner_invited_group', currentUser.uid],
          };
          const newMember: WorkspaceMember = {
            id: currentUser.uid,
            workspaceId: inviteData.workspaceId,
            uid: currentUser.uid,
            displayName: currentUser.displayName,
            photoURL: currentUser.photoURL,
            role: 'member',
            memberUids: ['owner_invited_group', currentUser.uid],
          };
          return {
            ...prev,
            workspaces: [...prev.workspaces, newWs],
            membersByWorkspace: {
              ...prev.membersByWorkspace,
              [inviteData.workspaceId]:
                inviteData.invitedByName &&
                inviteData.invitedByName !== currentUser.displayName
                  ? [ownerFromInvite, newMember]
                  : [newMember],
            },
            expensesByWorkspace: {
              ...prev.expensesByWorkspace,
              [inviteData.workspaceId]: [],
            },
          };
        }
      });
      setActiveWorkspaceId(inviteData.workspaceId);
      pushToast(
        `Você entrou em "${inviteData.workspaceName}"!`,
        'Agora você faz parte do grupo e pode acompanhar todas as despesas.'
      );
      return;
    }

    if (!firebaseUser) return;

    const wsRef = doc(db, 'workspaces', inviteData.workspaceId);
    try {
      await updateDoc(wsRef, {
        memberUids: arrayUnion(firebaseUser.uid),
        updatedAt: serverTimestamp(),
      });

      const updatedWsSnap = await getDoc(wsRef);
      const updatedMemberUids: string[] =
        updatedWsSnap.exists() && Array.isArray(updatedWsSnap.data().memberUids)
          ? updatedWsSnap.data().memberUids
          : [firebaseUser.uid];

      await setDoc(doc(db, 'workspaces', inviteData.workspaceId, 'members', firebaseUser.uid), {
        workspaceId: inviteData.workspaceId,
        uid: firebaseUser.uid,
        displayName: (firebaseUser.displayName || 'Novo Membro').slice(
          0,
          VALIDATION_LIMITS.MAX_MEMBER_NAME_LEN
        ),
        photoURL: (firebaseUser.photoURL || '').slice(0, 500),
        role: 'member',
        memberUids: updatedMemberUids,
        joinedAt: serverTimestamp(),
      });

      const matchingInviteId =
        inviteData.inviteId ||
        receivedInvites.find((i) => i.workspaceId === inviteData.workspaceId)?.id;
      if (matchingInviteId) {
        await updateDoc(doc(db, 'invites', matchingInviteId), {
          status: 'accepted',
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      setActiveWorkspaceId(inviteData.workspaceId);
      pushToast(
        `Você entrou em "${inviteData.workspaceName}"!`,
        'As despesas compartilhadas já estão sincronizadas.'
      );
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `workspaces/${inviteData.workspaceId}`
      );
    }
  };

  const handleDeclineJoinInvite = (inviteData: PendingInviteLinkData) => {
    if (inviteData.inviteId) {
      dismissedEmailInviteIdsRef.current.add(inviteData.inviteId);
    }
    savePendingInviteToStorage(null);
    clearInviteParamsFromBrowserUrl();
    setPendingLinkInvite(null);
    pushToast('Convite fechado', 'Você pode aceitá-lo mais tarde pelo link.', 'info');
  };

  const handleSaveExpense = async (input: NewExpenseInput, existingExpenseId?: string) => {
    const monthKey = input.dueDate.slice(0, 7);
    const expId =
      existingExpenseId ||
      `exp_${Date.now()}_${Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 6)}`;

    if (isDemoMode) {
      setDemoStore((prev) => {
        const list = prev.expensesByWorkspace[currentWorkspace.id] || [];
        const newRecord: Expense = {
          id: expId,
          workspaceId: currentWorkspace.id,
          title: input.title,
          amountCents: input.amountCents,
          category: input.category,
          dueDate: input.dueDate,
          monthKey,
          status: input.status,
          isRecurring: input.isRecurring,
          paidByUid: input.paidByUid,
          paidByName: input.paidByName,
          createdByUid: currentUser.uid,
          memberUids: currentWorkspace.memberUids,
        };
        const updatedList = existingExpenseId
          ? list.map((item) => (item.id === existingExpenseId ? newRecord : item))
          : [newRecord, ...list];

        return {
          ...prev,
          expensesByWorkspace: {
            ...prev.expensesByWorkspace,
            [currentWorkspace.id]: updatedList,
          },
        };
      });
      if (monthKey !== activeMonthKey) {
        setActiveMonthKey(monthKey);
      }
      pushToast(
        existingExpenseId ? 'Despesa atualizada!' : 'Despesa adicionada!',
        `${input.title} · ${formatCurrencyBRL(input.amountCents)}`
      );
      return;
    }

    const path = `workspaces/${currentWorkspace.id}/expenses/${expId}`;
    try {
      if (existingExpenseId) {
        await updateDoc(doc(db, 'workspaces', currentWorkspace.id, 'expenses', expId), {
          title: input.title,
          amountCents: input.amountCents,
          category: input.category,
          dueDate: input.dueDate,
          monthKey,
          status: input.status,
          isRecurring: input.isRecurring,
          paidByUid: input.paidByUid,
          paidByName: input.paidByName,
          memberUids: currentWorkspace.memberUids,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'workspaces', currentWorkspace.id, 'expenses', expId), {
          workspaceId: currentWorkspace.id,
          title: input.title,
          amountCents: input.amountCents,
          category: input.category,
          dueDate: input.dueDate,
          monthKey,
          status: input.status,
          isRecurring: input.isRecurring,
          paidByUid: input.paidByUid,
          paidByName: input.paidByName,
          createdByUid: currentUser.uid,
          memberUids: currentWorkspace.memberUids,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      if (monthKey !== activeMonthKey) {
        setActiveMonthKey(monthKey);
      }
      pushToast(
        existingExpenseId ? 'Despesa atualizada!' : 'Despesa salva em tempo real!',
        `${input.title} · ${formatCurrencyBRL(input.amountCents)}`
      );
    } catch (error) {
      handleFirestoreError(
        error,
        existingExpenseId ? OperationType.UPDATE : OperationType.CREATE,
        path
      );
    }
  };

  const handleToggleExpenseStatus = async (expense: Expense) => {
    const nextStatus = expense.status === 'paid' ? 'pending' : 'paid';
    const nextPaidByUid =
      nextStatus === 'paid' ? expense.paidByUid || currentUser.uid : expense.paidByUid;
    const nextPaidByName =
      nextStatus === 'paid' ? expense.paidByName || currentUser.displayName : expense.paidByName;

    if (isDemoMode) {
      setDemoStore((prev) => {
        const list = prev.expensesByWorkspace[currentWorkspace.id] || [];
        return {
          ...prev,
          expensesByWorkspace: {
            ...prev.expensesByWorkspace,
            [currentWorkspace.id]: list.map((item) =>
              item.id === expense.id
                ? {
                    ...item,
                    status: nextStatus,
                    paidByUid: nextPaidByUid,
                    paidByName: nextPaidByName,
                  }
                : item
            ),
          },
        };
      });
      pushToast(
        nextStatus === 'paid' ? 'Conta marcada como Paga!' : 'Conta voltou para Pendente',
        `${expense.title} · ${formatCurrencyBRL(expense.amountCents)}`,
        nextStatus === 'paid' ? 'success' : 'info'
      );
      return;
    }

    const path = `workspaces/${currentWorkspace.id}/expenses/${expense.id}`;
    try {
      await updateDoc(doc(db, 'workspaces', currentWorkspace.id, 'expenses', expense.id), {
        status: nextStatus,
        paidByUid: nextPaidByUid,
        paidByName: nextPaidByName,
        updatedAt: serverTimestamp(),
      });
      pushToast(
        nextStatus === 'paid' ? 'Conta marcada como Paga!' : 'Conta marcada como Pendente',
        `${expense.title} · ${formatCurrencyBRL(expense.amountCents)}`,
        nextStatus === 'paid' ? 'success' : 'info'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    const target = allWorkspaceExpenses.find((e) => e.id === expenseId);
    if (isDemoMode) {
      setDemoStore((prev) => {
        const list = prev.expensesByWorkspace[currentWorkspace.id] || [];
        return {
          ...prev,
          expensesByWorkspace: {
            ...prev.expensesByWorkspace,
            [currentWorkspace.id]: list.filter((item) => item.id !== expenseId),
          },
        };
      });
      pushToast('Despesa excluída', target?.title || 'Item removido da lista', 'info');
      return;
    }

    const path = `workspaces/${currentWorkspace.id}/expenses/${expenseId}`;
    try {
      await deleteDoc(doc(db, 'workspaces', currentWorkspace.id, 'expenses', expenseId));
      pushToast('Despesa excluída', target?.title || 'Item removido da lista', 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleCreateWorkspace = async (name: string, icon: string) => {
    const wsId = `ws_${Date.now()}_${Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 6)}`;
    if (isDemoMode) {
      const newWs: Workspace = {
        id: wsId,
        name,
        icon,
        ownerId: currentUser.uid,
        memberUids: [currentUser.uid],
      };
      const newMember: WorkspaceMember = {
        id: currentUser.uid,
        workspaceId: wsId,
        uid: currentUser.uid,
        displayName: currentUser.displayName,
        photoURL: currentUser.photoURL,
        role: 'owner',
        memberUids: [currentUser.uid],
      };
      setDemoStore((prev) => ({
        ...prev,
        workspaces: [...prev.workspaces, newWs],
        membersByWorkspace: {
          ...prev.membersByWorkspace,
          [wsId]: [newMember],
        },
        expensesByWorkspace: {
          ...prev.expensesByWorkspace,
          [wsId]: [],
        },
      }));
      setActiveWorkspaceId(wsId);
      pushToast(`Área "${name}" criada!`, 'Você já pode adicionar despesas e convidar membros.');
      return;
    }

    const wsPath = `workspaces/${wsId}`;
    try {
      await setDoc(doc(db, 'workspaces', wsId), {
        name,
        icon,
        ownerId: currentUser.uid,
        memberUids: [currentUser.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'workspaces', wsId, 'members', currentUser.uid), {
        workspaceId: wsId,
        uid: currentUser.uid,
        displayName: currentUser.displayName.slice(0, VALIDATION_LIMITS.MAX_MEMBER_NAME_LEN),
        photoURL: currentUser.photoURL.slice(0, 500),
        role: 'owner',
        memberUids: [currentUser.uid],
        joinedAt: serverTimestamp(),
      });
      setActiveWorkspaceId(wsId);
      pushToast(`Área "${name}" criada!`, 'Pronta para receber despesas.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, wsPath);
    }
  };

  const handleSendInvite = async (email: string): Promise<string> => {
    const invId = `inv_${Date.now()}_${Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 6)}`;
    if (isDemoMode) {
      const newInv: WorkspaceInvite = {
        id: invId,
        workspaceId: currentWorkspace.id,
        workspaceName: currentWorkspace.name,
        invitedEmail: email,
        invitedByUid: currentUser.uid,
        invitedByName: currentUser.displayName,
        status: 'pending',
      };
      setDemoStore((prev) => ({
        ...prev,
        invites: [newInv, ...prev.invites],
      }));
      pushToast(
        'Convite criado e link copiado!',
        `Envie o link copiado para ${email} entrar em ${currentWorkspace.name}.`
      );
      return invId;
    }

    const invPath = `invites/${invId}`;
    try {
      await setDoc(doc(db, 'invites', invId), {
        workspaceId: currentWorkspace.id,
        workspaceName: currentWorkspace.name,
        invitedEmail: email,
        invitedByUid: currentUser.uid,
        invitedByName: currentUser.displayName.slice(0, VALIDATION_LIMITS.MAX_MEMBER_NAME_LEN),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast(
        'Convite salvo e link copiado!',
        `Envie o link copiado ou abra o e-mail para convidar ${email}.`
      );
      return invId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, invPath);
    }
  };

  const handleDeleteInvite = async (inviteId: string) => {
    if (isDemoMode) {
      setDemoStore((prev) => ({
        ...prev,
        invites: prev.invites.filter((i) => i.id !== inviteId),
      }));
      pushToast('Convite removido', undefined, 'info');
      return;
    }

    const path = `invites/${inviteId}`;
    try {
      await deleteDoc(doc(db, 'invites', inviteId));
      pushToast('Convite cancelado', undefined, 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  // Render Skeleton while initializing Auth
  if (!isAuthReady && !isDemoMode) {
    return <SkeletonDashboard />;
  }

  // Render Login Screen if not signed in and not in Demo Mode
  if (!firebaseUser && !isDemoMode) {
    return (
      <>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <LoginScreen
          onGoogleLogin={handleGoogleLogin}
          onDirectEmailLogin={handleDirectEmailLogin}
          onStartDemo={() => {
            setIsDemoMode(true);
            pushToast(
              'Modo Demonstração Ativado',
              pendingLinkInvite
                ? `Confirme sua entrada no grupo "${pendingLinkInvite.workspaceName}".`
                : 'Explore lançamentos rápidos, divisão entre moradores e áreas compartilhadas.',
              'info'
            );
          }}
          isLoading={isLoggingIn}
          errorMsg={authError}
          pendingInvite={pendingLinkInvite}
        />
      </>
    );
  }

  // Render Skeleton while Firestore workspace loads
  if (isDataLoading) {
    return <SkeletonDashboard />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#021551] via-[#061A5E] to-[#091E6D] text-white pb-24">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Post-Registration / Post-Login Invite Prompt Modal: "Gostaria de participar do: [Nome do Grupo]?" */}
      <InvitePromptModal
        pendingInvite={pendingLinkInvite}
        currentUserName={currentUser.displayName}
        currentUserEmail={currentUser.email}
        onConfirmJoin={handleConfirmJoinInvite}
        onDeclineJoin={handleDeclineJoinInvite}
      />

      {/* Compact Sticky Top App Bar (<= 56px height to respect 15% mobile sticky cap) */}
      <header className="sticky top-0 z-30 h-14 bg-[#021551]/90 backdrop-blur-xl border-b border-white/10 px-4 md:px-8 flex items-center justify-between gap-4">
        {/* Zone 1: Brand + Fast Workspace Selector */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsWorkspaceMenuOpen((prev) => !prev)}
              aria-expanded={isWorkspaceMenuOpen}
              aria-label={`Alternar área de trabalho: ${currentWorkspace.name}`}
              className="min-h-[40px] px-3 py-1.5 rounded-2xl bg-[#1E2150]/90 hover:bg-[#1E2150] border border-cyan-400/30 flex items-center gap-2 text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-6 h-6 rounded-lg bg-cyan-400/20 text-cyan-300 flex items-center justify-center shrink-0">
                <WorkspaceIcon icon={currentWorkspace.icon} className="w-3.5 h-3.5" />
              </span>
              <span className="truncate max-w-[130px] sm:max-w-[200px]">
                {currentWorkspace.name}
              </span>
              <ChevronDown className="w-4 h-4 text-cyan-300 shrink-0" />
            </button>

            {isWorkspaceMenuOpen && (
              <div
                className="absolute left-0 mt-2 w-64 rounded-2xl bg-[#1E2150] border border-cyan-400/30 shadow-2xl p-2 z-50 space-y-1"
                role="menu"
              >
                <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-300">
                  Suas Áreas de Trabalho
                </p>
                {workspaces.map((ws) => {
                  const isCurrent = ws.id === currentWorkspace.id;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActiveWorkspaceId(ws.id);
                        setIsWorkspaceMenuOpen(false);
                        pushToast(`Área: ${ws.name}`, 'Despesas sincronizadas.', 'info');
                      }}
                      className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/30'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <WorkspaceIcon icon={ws.icon} className="w-4 h-4 text-cyan-300 shrink-0" />
                        <span className="truncate">{ws.name}</span>
                      </span>
                      {isCurrent && <Check className="w-4 h-4 text-cyan-300 shrink-0" />}
                    </button>
                  );
                })}
                <div className="pt-1 mt-1 border-t border-white/10 flex flex-col gap-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsWorkspaceMenuOpen(false);
                      setWorkspaceModalTab('create');
                      setIsWorkspaceModalOpen(true);
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-cyan-300 hover:bg-cyan-400/15 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4" />
                    <span>Criar Nova Área</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsWorkspaceMenuOpen(false);
                      setWorkspaceModalTab('invite');
                      setIsWorkspaceModalOpen(true);
                    }}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-emerald-300 hover:bg-emerald-400/15 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Convidar por Link ou E-mail</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Zone 2: Active Member Avatars Stack */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setWorkspaceModalTab('invite');
              setIsWorkspaceModalOpen(true);
            }}
            aria-label="Gerenciar membros e convites da área de trabalho"
            className="flex items-center -space-x-2 hover:opacity-95 transition-opacity cursor-pointer"
          >
            {members.slice(0, 4).map((m) =>
              m.photoURL ? (
                <img
                  key={m.uid}
                  src={m.photoURL}
                  alt={m.displayName}
                  title={m.displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border-2 border-[#021551]"
                />
              ) : (
                <span
                  key={m.uid}
                  title={m.displayName}
                  className="w-8 h-8 rounded-full bg-[#1E2150] border-2 border-[#021551] text-cyan-200 text-[11px] font-bold flex items-center justify-center"
                >
                  {m.displayName.slice(0, 2).toUpperCase()}
                </span>
              )
            )}
            <span className="w-8 h-8 rounded-full bg-cyan-400/20 border-2 border-[#021551] text-cyan-300 text-xs font-bold flex items-center justify-center">
              +
            </span>
          </button>

          {/* Zone 3: Logged-in User Profile Info & Sign out */}
          <div className="hidden md:flex items-center gap-2.5 pl-2 border-l border-white/10">
            <div className="text-right">
              <p className="text-xs font-bold text-white leading-tight truncate max-w-[140px]">
                {currentUser.displayName}
              </p>
              <p className="text-[11px] text-slate-300 leading-tight truncate max-w-[160px]">
                {currentUser.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            aria-label={isDemoMode ? 'Sair da sessão' : 'Sair da conta Google'}
            title="Sair da conta"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1E2150]/80 hover:bg-[#1E2150] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 md:px-8 pt-5 space-y-6">
        {/* Pending Invitations Banner for Logged-In User */}
        {receivedInvites.length > 0 && (
          <section
            aria-label="Convites pendentes recebidos"
            className="p-4 rounded-3xl bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 border border-cyan-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            {receivedInvites.map((inv) => (
              <div
                key={inv.id}
                className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-cyan-400/20 border border-cyan-400/40 flex items-center justify-center text-cyan-200 shrink-0">
                    <MailCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">
                      Gostaria de participar do: {inv.workspaceName}?
                    </p>
                    <p className="text-xs text-slate-200">
                      Convidado por {inv.invitedByName} ({inv.invitedEmail})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleConfirmJoinInvite({
                      workspaceId: inv.workspaceId,
                      workspaceName: inv.workspaceName,
                      invitedByName: inv.invitedByName,
                      inviteId: inv.id,
                      invitedEmail: inv.invitedEmail,
                    })
                  }
                  className="min-h-[44px] px-4 py-2 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-[#021551] font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Aceitar e Entrar no Grupo</span>
                </button>
              </div>
            ))}
          </section>
        )}

        {/* Month Selector Bar + User Identity Strip on Mobile */}
        <section
          aria-label="Seletor de mês e ano"
          className="bg-[#1E2150]/85 backdrop-blur-md border border-white/10 rounded-3xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center justify-between sm:justify-start gap-3">
            <button
              type="button"
              onClick={() => setActiveMonthKey((prev) => shiftMonthKey(prev, -1))}
              aria-label="Mês anterior"
              className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#091E6D]/80 hover:bg-[#091E6D] border border-white/10 flex items-center justify-center text-cyan-200 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="text-center sm:text-left px-2">
              <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs text-cyan-300 font-semibold">
                <Calendar className="w-3.5 h-3.5" />
                <span>Resumo Mensal</span>
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                {formatMonthYearPtBR(activeMonthKey)}
              </h1>
            </div>

            <button
              type="button"
              onClick={() => setActiveMonthKey((prev) => shiftMonthKey(prev, 1))}
              aria-label="Próximo mês"
              className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#091E6D]/80 hover:bg-[#091E6D] border border-white/10 flex items-center justify-center text-cyan-200 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Progress Bar Summary inside Month Card */}
          <div className="flex-1 max-w-md space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">
                Progresso de quitação do mês ({summary.paidCount}/{summary.totalCount} contas)
              </span>
              <span className="font-mono-tabular font-bold text-emerald-300">
                {summary.progressPercent}% pago
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#021551] border border-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-200"
                style={{ width: `${summary.progressPercent}%` }}
              />
            </div>
          </div>
        </section>

        {/* 3 Clean Summary Cards: Total Previsto, Total Pago, Falta Pagar */}
        <section
          aria-label="Indicadores financeiros do mês"
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          {/* Card 1: Total Previsto */}
          <div className="bg-[#1E2150]/85 backdrop-blur-md border border-white/10 rounded-3xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">Total Previsto</span>
              <Wallet className="w-4 h-4 text-cyan-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold font-mono-tabular text-white">
              {formatCurrencyBRL(summary.totalExpectedCents)}
            </p>
            <p className="text-xs text-slate-300">
              {summary.totalCount}{' '}
              {summary.totalCount === 1 ? 'conta registrada' : 'contas registradas'}
            </p>
          </div>

          {/* Card 2: Total Pago */}
          <div className="bg-[#1E2150]/85 backdrop-blur-md border border-emerald-400/25 rounded-3xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-300">Total Pago</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold font-mono-tabular text-emerald-300">
              {formatCurrencyBRL(summary.totalPaidCents)}
            </p>
            <p className="text-xs text-slate-300">
              {summary.paidCount}{' '}
              {summary.paidCount === 1 ? 'conta quitada' : 'contas quitadas'}
            </p>
          </div>

          {/* Card 3: Falta Pagar */}
          <div
            className={`bg-[#1E2150]/85 backdrop-blur-md border rounded-3xl p-5 space-y-2 ${
              summary.overdueCount > 0 ? 'border-amber-400/35' : 'border-white/10'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">Falta Pagar</span>
              {summary.overdueCount > 0 ? (
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              ) : (
                <Clock className="w-4 h-4 text-cyan-300" />
              )}
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold font-mono-tabular text-white">
              {formatCurrencyBRL(summary.totalRemainingCents)}
            </p>
            <p className="text-xs text-slate-300">
              {summary.overdueCount > 0 ? (
                <span className="text-amber-300 font-semibold">
                  {summary.overdueCount}{' '}
                  {summary.overdueCount === 1 ? 'conta vencida' : 'contas vencidas'} (
                  {formatCurrencyBRL(summary.totalOverdueCents)})
                </span>
              ) : (
                <span>{summary.pendingCount} pendentes em dia</span>
              )}
            </p>
          </div>
        </section>

        {/* Main 2-Column Responsive Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (7 cols on desktop): Lista de Contas Inteligente */}
          <section
            aria-label="Lista inteligente de contas do mês"
            className="lg:col-span-7 bg-[#1E2150]/85 backdrop-blur-md border border-white/10 rounded-3xl p-5 space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">Contas do Mês</h2>
                  <p className="text-xs text-slate-300">
                    Toque no botão de status para marcar como Pago instantaneamente
                  </p>
                </div>
              </div>

              {/* Filter Segmented Control - Full width 4 columns so no tab ever clips */}
              <div
                className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-[#021551]/90 border border-white/10"
                role="tablist"
                aria-label="Filtrar contas por situação"
              >
                {[
                  { id: 'all' as const, label: `Todas (${summary.totalCount})` },
                  { id: 'pending' as const, label: `Pendentes (${summary.pendingCount})` },
                  { id: 'overdue' as const, label: `Vencidas (${summary.overdueCount})` },
                  { id: 'paid' as const, label: `Pagas (${summary.paidCount})` },
                ].map((tab) => {
                  const isActive = filterTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setFilterTab(tab.id)}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 text-center ${
                        isActive
                          ? 'bg-cyan-400 text-[#021551] font-bold shadow'
                          : 'text-slate-300 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Expense Cards List */}
            {visibleExpenses.length === 0 ? (
              <div className="py-12 px-4 text-center rounded-2xl bg-[#091E6D]/40 border border-white/5 space-y-3">
                <p className="text-sm font-semibold text-white">
                  Nenhuma conta encontrada neste filtro
                </p>
                <p className="text-xs text-slate-300 max-w-sm mx-auto">
                  Use o botão + na barra inferior para adicionar uma nova despesa doméstica em
                  segundos.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingExpense(null);
                    setIsExpenseModalOpen(true);
                  }}
                  className="inline-flex min-h-[44px] px-4 py-2 rounded-2xl bg-cyan-400 hover:bg-cyan-300 text-[#021551] font-bold text-xs items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Adicionar Despesa</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleExpenses.map((expense) => {
                  const meta = getCategoryMeta(expense.category);
                  const computedState = getExpenseComputedState(expense, todayISO);
                  const isPaid = computedState === 'paid';
                  const isOverdue = computedState === 'overdue';

                  return (
                    <div
                      key={expense.id}
                      className={`p-3.5 sm:p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                        isPaid
                          ? 'bg-[#091E6D]/45 border-emerald-400/25'
                          : isOverdue
                            ? 'bg-amber-500/10 border-amber-400/40'
                            : 'bg-[#091E6D]/70 border-white/10 hover:border-cyan-400/30'
                      }`}
                    >
                      {/* Left: Category Icon + Title & Unboxed Metadata (Zero-Pill Rule) */}
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: `${meta.accentHex}22`,
                            color: meta.accentHex,
                          }}
                        >
                          <CategoryIcon category={expense.category} className="w-5 h-5" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingExpense(expense);
                                setIsExpenseModalOpen(true);
                              }}
                              aria-label={`Editar despesa ${expense.title}`}
                              className="text-sm font-bold text-white hover:text-cyan-300 truncate text-left transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                              <span className="truncate">{expense.title}</span>
                              <Pencil className="w-3 h-3 text-slate-400 shrink-0 opacity-70" />
                            </button>
                          </div>

                          {/* Clean unboxed metadata with typographic separators (·) */}
                          <div className="flex items-center gap-1.5 text-xs text-slate-300 flex-wrap mt-0.5">
                            <span>{meta.shortLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                isOverdue
                                  ? 'text-amber-300 font-semibold'
                                  : isPaid
                                    ? 'text-emerald-300'
                                    : 'text-slate-300'
                              }
                            >
                              {isOverdue
                                ? `Vencida em ${formatDueDatePtBR(expense.dueDate)}`
                                : isPaid
                                  ? `Pago (${formatDueDatePtBR(expense.dueDate)})`
                                  : `Vence ${formatDueDatePtBR(expense.dueDate)}`}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{expense.paidByName.split(' ')[0]}</span>
                            {expense.isRecurring && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-0.5 text-cyan-300">
                                  <Repeat className="w-3 h-3" />
                                  <span>Fixa</span>
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Amount + 1-Tap Pay Toggle Button */}
                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right">
                          <p
                            className={`text-sm sm:text-base font-extrabold font-mono-tabular ${
                              isPaid ? 'text-emerald-300' : 'text-white'
                            }`}
                          >
                            {formatCurrencyBRL(expense.amountCents)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleExpenseStatus(expense)}
                          aria-label={
                            isPaid
                              ? `Desmarcar pagamento de ${expense.title}`
                              : `Marcar ${expense.title} como Pago`
                          }
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                            isPaid
                              ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-300'
                              : 'bg-cyan-400 hover:bg-cyan-300 text-[#021551] shadow-md shadow-cyan-500/15'
                          }`}
                        >
                          <Check className="w-4 h-4 stroke-[2.5]" />
                          <span>{isPaid ? 'Pago' : 'Pagar'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Column (5 cols on desktop): Divisão entre Membros + Gráfico de Consumo */}
          <div className="lg:col-span-5 space-y-6">
            <MemberSplitCard
              expenses={monthExpenses}
              members={members}
              onOpenMembersModal={() => {
                setWorkspaceModalTab('invite');
                setIsWorkspaceModalOpen(true);
              }}
            />

            <DonutChartCard expenses={monthExpenses} />
          </div>
        </div>
      </main>

      {/* Fixed Bottom Navigation & Centered Floating Action Button (+) */}
      <nav
        aria-label="Barra de ações rápidas"
        className="fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#021551]/95 backdrop-blur-xl border-t border-white/10 px-4"
      >
        <div className="max-w-lg mx-auto h-full grid grid-cols-3 items-center">
          <button
            type="button"
            onClick={() => {
              setWorkspaceModalTab('create');
              setIsWorkspaceModalOpen(true);
            }}
            className="min-h-[44px] flex flex-col items-center justify-center text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
          >
            <FolderPlus className="w-5 h-5" />
            <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">Áreas</span>
          </button>

          {/* Centered Floating Action Button (+) */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                setEditingExpense(null);
                setIsExpenseModalOpen(true);
              }}
              aria-label="Adicionar nova despesa"
              className="-mt-6 min-h-[56px] px-5 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-[#021551] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-xl shadow-cyan-500/25 border-4 border-[#021551] active:scale-95 transition-transform cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-5 h-5 stroke-[2.75]" />
              <span>Nova Despesa</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setWorkspaceModalTab('invite');
              setIsWorkspaceModalOpen(true);
            }}
            className="min-h-[44px] flex flex-col items-center justify-center text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
          >
            <Settings className="w-5 h-5" />
            <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">Membros</span>
          </button>
        </div>
      </nav>

      {/* Ultra-Fast Expense Launch Modal */}
      <QuickExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => {
          setIsExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
        onDelete={handleDeleteExpense}
        members={members}
        currentUserUid={currentUser.uid}
        currentUserName={currentUser.displayName}
        defaultMonthKey={activeMonthKey}
        todayISO={todayISO}
        editingExpense={editingExpense}
      />

      {/* Workspace & Invite Links Modal */}
      <WorkspaceModal
        isOpen={isWorkspaceModalOpen}
        onClose={() => setIsWorkspaceModalOpen(false)}
        activeTabInitial={workspaceModalTab}
        currentWorkspace={currentWorkspace}
        workspaces={workspaces}
        members={members}
        sentInvites={sentInvites}
        currentUserName={currentUser.displayName}
        onCreateWorkspace={handleCreateWorkspace}
        onSendInvite={handleSendInvite}
        onDeleteInvite={handleDeleteInvite}
        onSimulateInviteLink={(inviteData) => {
          setPendingLinkInvite(inviteData);
        }}
      />
    </div>
  );
}
