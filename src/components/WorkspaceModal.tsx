import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FolderPlus,
  Link2,
  Mail,
  MessageCircle,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  VALIDATION_LIMITS,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
} from '../types/finance';
import {
  buildMailtoShareUrl,
  buildWhatsAppShareUrl,
  buildWorkspaceInviteUrl,
  PendingInviteLinkData,
} from '../utils/inviteLinks';
import { WorkspaceIcon } from './CategoryIcon';

interface WorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTabInitial?: 'invite' | 'create';
  currentWorkspace: Workspace;
  workspaces: Workspace[];
  members: WorkspaceMember[];
  sentInvites: WorkspaceInvite[];
  currentUserName: string;
  onCreateWorkspace: (name: string, icon: string) => Promise<void> | void;
  onSendInvite: (email: string) => Promise<string | void> | string | void;
  onDeleteInvite: (inviteId: string) => Promise<void> | void;
  onSimulateInviteLink: (inviteData: PendingInviteLinkData) => void;
}

const WORKSPACE_PRESETS = [
  { name: 'Casa Principal', icon: 'home' },
  { name: 'Despesas Fixas', icon: 'repeat' },
  { name: 'Viagem', icon: 'plane' },
  { name: 'Apartamento Praia', icon: 'building' },
];

export const WorkspaceModal: React.FC<WorkspaceModalProps> = ({
  isOpen,
  onClose,
  activeTabInitial = 'invite',
  currentWorkspace,
  members,
  sentInvites,
  currentUserName,
  onCreateWorkspace,
  onSendInvite,
  onDeleteInvite,
  onSimulateInviteLink,
}) => {
  const [tab, setTab] = useState<'invite' | 'create'>(activeTabInitial);
  const [inviteEmail, setInviteEmail] = useState('');
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [newWorkspaceIcon, setNewWorkspaceIcon] = useState('home');
  const [formError, setFormError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTab(activeTabInitial);
      setFormError(null);
    }
  }, [isOpen, activeTabInitial]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const baseUrl =
    typeof window !== 'undefined' ? window.location.origin + window.location.pathname : 'https://casaemdia.app/';

  const directInvitePayload: PendingInviteLinkData = {
    workspaceId: currentWorkspace.id,
    workspaceName: currentWorkspace.name,
    invitedByName: currentUserName,
  };

  const directInviteUrl = buildWorkspaceInviteUrl(baseUrl, directInvitePayload);
  const directWhatsAppUrl = buildWhatsAppShareUrl(
    directInviteUrl,
    currentWorkspace.name,
    currentUserName
  );

  const handleCopyText = async (text: string, key: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // fallback handled visually
    }
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2800);
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanEmail = inviteEmail
      .trim()
      .toLowerCase()
      .slice(0, VALIDATION_LIMITS.MAX_INVITE_EMAIL_LEN);
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Digite um e-mail válido (ex: nome@gmail.com).');
      return;
    }

    setIsBusy(true);
    try {
      const createdInviteId = await onSendInvite(cleanEmail);
      const emailSpecificUrl = buildWorkspaceInviteUrl(baseUrl, {
        workspaceId: currentWorkspace.id,
        workspaceName: currentWorkspace.name,
        invitedByName: currentUserName,
        inviteId: typeof createdInviteId === 'string' ? createdInviteId : undefined,
        invitedEmail: cleanEmail,
      });
      await handleCopyText(emailSpecificUrl, `email_${cleanEmail}`);
      setInviteEmail('');
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanName = newWorkspaceName
      .trim()
      .slice(0, VALIDATION_LIMITS.MAX_WORKSPACE_NAME_LEN);
    if (!cleanName) {
      setFormError('Informe um nome para a nova área de trabalho.');
      return;
    }

    setIsBusy(true);
    try {
      await onCreateWorkspace(cleanName, newWorkspaceIcon);
      setNewWorkspaceName('');
      onClose();
    } finally {
      setIsBusy(false);
    }
  };

  const currentWorkspaceInvites = sentInvites.filter(
    (inv) =>
      inv.workspaceId === currentWorkspace.id &&
      inv.status === 'pending' &&
      inv.invitedEmail !== 'link-compartilhado'
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-modal-title"
    >
      <div className="w-full max-w-lg bg-[#1E2150] border-t sm:border border-cyan-400/25 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 id="workspace-modal-title" className="text-lg font-bold text-white">
              Área de Trabalho & Convites
            </h2>
            <p className="text-xs text-slate-300">
              Convide pessoas por link ou e-mail para{' '}
              <strong className="text-cyan-300">{currentWorkspace.name}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações da área de trabalho"
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#091E6D]/80 hover:bg-[#091E6D] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#021551]/90 border border-white/10">
          <button
            type="button"
            onClick={() => {
              setTab('invite');
              setFormError(null);
            }}
            className={`min-h-[42px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'invite'
                ? 'bg-cyan-400 text-[#021551] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Membros & Convites</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('create');
              setFormError(null);
            }}
            className={`min-h-[42px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'create'
                ? 'bg-cyan-400 text-[#021551] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <FolderPlus className="w-4 h-4" />
            <span>Nova Área</span>
          </button>
        </div>

        {formError && (
          <div
            role="alert"
            className="p-3 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200"
          >
            {formError}
          </div>
        )}

        {tab === 'invite' ? (
          <div className="space-y-5">
            {/* Section 1: Instant Shareable Invite Link (Works via WhatsApp, Telegram, SMS, Email) */}
            <div className="p-4 rounded-2xl bg-[#021551]/90 border border-cyan-400/35 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                  <Link2 className="w-4 h-4" />
                  <span>Link de Convite para "{currentWorkspace.name}"</span>
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Envie este link para quem mora com você. Ao abrir e se cadastrar/entrar com o
                Google, aparecerá na hora a mensagem:{' '}
                <strong className="text-white">
                  "Gostaria de participar do: {currentWorkspace.name}?"
                </strong>
              </p>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={directInviteUrl}
                  aria-label="Link de convite do grupo"
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                  className="flex-1 min-h-[42px] px-3 py-1.5 rounded-xl bg-[#091E6D]/80 border border-white/15 text-xs font-mono-tabular text-cyan-200 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleCopyText(directInviteUrl, 'direct_link')}
                  className={`min-h-[42px] px-3.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                    copiedKey === 'direct_link'
                      ? 'bg-emerald-400 text-[#021551]'
                      : 'bg-cyan-400 hover:bg-cyan-300 text-[#021551]'
                  }`}
                >
                  {copiedKey === 'direct_link' ? (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Link Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar Link</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <a
                  href={directWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-400" />
                  <span>Enviar no WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSimulateInviteLink(directInvitePayload);
                  }}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#1E2150] hover:bg-white/10 border border-cyan-400/25 text-cyan-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Simular Visão do Convidado</span>
                </button>
              </div>
            </div>

            {/* Section 2: Direct Email Invitation */}
            <form onSubmit={handleInviteSubmit} className="space-y-2.5">
              <label
                htmlFor="invite-email-input"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-200"
              >
                <Mail className="w-3.5 h-3.5 text-cyan-400" />
                <span>Ou vincular convite ao e-mail Google da pessoa</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="invite-email-input"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="exemplo@gmail.com"
                  className="flex-1 min-h-[46px] px-3.5 py-2 rounded-2xl bg-[#091E6D]/70 border border-white/15 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={isBusy}
                  className="min-h-[46px] px-4 rounded-2xl bg-cyan-400 hover:bg-cyan-300 text-[#021551] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Convidar</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-300">
                Ao adicionar o e-mail, o link personalizado é copiado automaticamente e o convite
                fica salvo para quando a pessoa fizer login com esse e-mail.
              </p>
            </form>

            {/* Pending Email Invites with 1-click Copy Link / Send Email / Send WhatsApp */}
            {currentWorkspaceInvites.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-amber-300">
                  Convites por E-mail Pendentes ({currentWorkspaceInvites.length})
                </p>
                <div className="space-y-2">
                  {currentWorkspaceInvites.map((inv) => {
                    const invUrl = buildWorkspaceInviteUrl(baseUrl, {
                      workspaceId: inv.workspaceId,
                      workspaceName: inv.workspaceName,
                      invitedByName: inv.invitedByName || currentUserName,
                      inviteId: inv.id,
                      invitedEmail: inv.invitedEmail,
                    });
                    const mailtoUrl = buildMailtoShareUrl(
                      inv.invitedEmail,
                      invUrl,
                      inv.workspaceName,
                      inv.invitedByName || currentUserName
                    );
                    const isThisCopied = copiedKey === `inv_${inv.id}`;

                    return (
                      <div
                        key={inv.id}
                        className="p-3 rounded-2xl bg-[#021551]/80 border border-amber-400/25 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">
                              {inv.invitedEmail}
                            </p>
                            <p className="text-[11px] text-slate-300">
                              Aguardando aceite para entrar em {inv.workspaceName}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteInvite(inv.id)}
                            aria-label={`Remover convite para ${inv.invitedEmail}`}
                            className="min-h-[36px] min-w-[36px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleCopyText(invUrl, `inv_${inv.id}`)}
                            className={`min-h-[36px] px-3 py-1 rounded-xl font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                              isThisCopied
                                ? 'bg-emerald-400 text-[#021551]'
                                : 'bg-[#091E6D] hover:bg-cyan-400/20 text-cyan-200 border border-cyan-400/30'
                            }`}
                          >
                            {isThisCopied ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Link Copiado!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copiar Link</span>
                              </>
                            )}
                          </button>

                          <a
                            href={mailtoUrl}
                            className="min-h-[36px] px-3 py-1 rounded-xl bg-[#091E6D] hover:bg-white/10 border border-white/10 text-slate-200 font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-cyan-300" />
                            <span>Abrir no App de E-mail</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active Members */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Membros Ativos ({members.length})</span>
                </span>
              </div>
              <div className="space-y-2">
                {members.map((m) => (
                  <div
                    key={m.uid}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#091E6D]/60 border border-white/10"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {m.photoURL ? (
                        <img
                          src={m.photoURL}
                          alt={m.displayName}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover border border-cyan-400/30 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-cyan-400/20 border border-cyan-400/30 text-cyan-200 text-xs font-bold flex items-center justify-center shrink-0">
                          {m.displayName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {m.displayName}
                        </p>
                        <p className="text-[11px] text-slate-300">
                          {m.role === 'owner' ? 'Administrador da casa' : 'Membro compartilhado'}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-emerald-300 font-medium shrink-0">Ativo</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="new-workspace-name"
                className="block text-xs font-semibold text-slate-200"
              >
                Nome da Nova Área de Trabalho
              </label>
              <input
                id="new-workspace-name"
                type="text"
                maxLength={VALIDATION_LIMITS.MAX_WORKSPACE_NAME_LEN}
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                placeholder="Ex: Casa Principal, Viagem, Despesas Fixas"
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[#091E6D]/70 border border-white/15 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-200">
                Sugestões rápidas
              </span>
              <div className="grid grid-cols-2 gap-2">
                {WORKSPACE_PRESETS.map((preset) => {
                  const isSelected =
                    newWorkspaceName === preset.name && newWorkspaceIcon === preset.icon;
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setNewWorkspaceName(preset.name);
                        setNewWorkspaceIcon(preset.icon);
                      }}
                      className={`min-h-[44px] px-3 py-2 rounded-2xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-cyan-400/20 border-cyan-400 text-white'
                          : 'bg-[#091E6D]/50 border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      <WorkspaceIcon icon={preset.icon} className="w-4 h-4 text-cyan-300" />
                      <span className="truncate">{preset.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-[#021551] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-[0.99] cursor-pointer whitespace-nowrap"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Criar Área de Trabalho</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
