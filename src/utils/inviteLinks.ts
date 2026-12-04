import { VALIDATION_LIMITS } from '../types/finance';

export interface PendingInviteLinkData {
  workspaceId: string;
  workspaceName: string;
  invitedByName: string;
  inviteId?: string;
  invitedEmail?: string;
}

const STORAGE_KEY = 'casaemdia_pending_invite_v1';

export function buildWorkspaceInviteUrl(
  baseUrl: string,
  params: PendingInviteLinkData
): string {
  const url = new URL(baseUrl);
  url.searchParams.delete('autostart');
  url.searchParams.delete('demo');
  url.searchParams.set('ws', params.workspaceId);
  url.searchParams.set('group', params.workspaceName);
  url.searchParams.set('from', params.invitedByName);
  if (params.inviteId) {
    url.searchParams.set('invite', params.inviteId);
  }
  if (params.invitedEmail && params.invitedEmail !== 'link-compartilhado') {
    url.searchParams.set('email', params.invitedEmail);
  }
  return url.toString();
}

export function parseInviteFromSearch(searchString: string): PendingInviteLinkData | null {
  if (!searchString) return null;
  const params = new URLSearchParams(searchString);
  const rawWsId = (params.get('ws') || '').trim();
  const rawGroupName = (params.get('group') || '').trim();
  const rawFrom = (params.get('from') || 'Um morador').trim();
  const rawInviteId = (params.get('invite') || '').trim();
  const rawEmail = (params.get('email') || '').trim().toLowerCase();

  if (!rawWsId || !VALIDATION_LIMITS.ID_PATTERN.test(rawWsId)) {
    return null;
  }

  const workspaceName = (rawGroupName || 'Nossa Casa').slice(
    0,
    VALIDATION_LIMITS.MAX_WORKSPACE_NAME_LEN
  );
  const invitedByName = (rawFrom || 'Um morador').slice(
    0,
    VALIDATION_LIMITS.MAX_MEMBER_NAME_LEN
  );

  const result: PendingInviteLinkData = {
    workspaceId: rawWsId,
    workspaceName,
    invitedByName,
  };

  if (rawInviteId && VALIDATION_LIMITS.ID_PATTERN.test(rawInviteId)) {
    result.inviteId = rawInviteId;
  }
  if (rawEmail) {
    result.invitedEmail = rawEmail.slice(0, VALIDATION_LIMITS.MAX_INVITE_EMAIL_LEN);
  }

  return result;
}

export function buildWhatsAppShareUrl(
  inviteUrl: string,
  workspaceName: string,
  invitedByName: string
): string {
  const text = `Olá! ${invitedByName} convidou você para dividir e acompanhar as contas do grupo "${workspaceName}" no CasaEmDia. Acesse o link para se cadastrar e entrar no grupo: ${inviteUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildMailtoShareUrl(
  recipientEmail: string,
  inviteUrl: string,
  workspaceName: string,
  invitedByName: string
): string {
  const subject = `Convite para o grupo "${workspaceName}" no CasaEmDia`;
  const body = `Olá!\n\n${invitedByName} convidou você para participar da área compartilhada "${workspaceName}" no CasaEmDia.\n\nClique no link abaixo para entrar com sua conta do Google e acessar o grupo imediatamente:\n${inviteUrl}\n\nAté lá!`;
  return `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function savePendingInviteToStorage(invite: PendingInviteLinkData | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!invite) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(invite));
    }
  } catch {
    // ignore storage errors
  }
}

export function loadPendingInviteFromStorage(): PendingInviteLinkData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingInviteLinkData;
    if (
      parsed &&
      typeof parsed.workspaceId === 'string' &&
      VALIDATION_LIMITS.ID_PATTERN.test(parsed.workspaceId) &&
      typeof parsed.workspaceName === 'string'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearInviteParamsFromBrowserUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('ws');
    url.searchParams.delete('group');
    url.searchParams.delete('from');
    url.searchParams.delete('invite');
    url.searchParams.delete('email');
    window.history.replaceState({}, document.title, url.pathname + url.search);
  } catch {
    // ignore history error
  }
}
