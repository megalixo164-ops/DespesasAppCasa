import React, { useState } from 'react';
import { Check, Home, Sparkles, Users, X } from 'lucide-react';
import { PendingInviteLinkData } from '../utils/inviteLinks';

interface InvitePromptModalProps {
  pendingInvite: PendingInviteLinkData | null;
  currentUserName: string;
  currentUserEmail: string;
  onConfirmJoin: (invite: PendingInviteLinkData) => Promise<void> | void;
  onDeclineJoin: (invite: PendingInviteLinkData) => void;
}

export const InvitePromptModal: React.FC<InvitePromptModalProps> = ({
  pendingInvite,
  currentUserName,
  currentUserEmail,
  onConfirmJoin,
  onDeclineJoin,
}) => {
  const [isJoining, setIsJoining] = useState(false);

  if (!pendingInvite) return null;

  const handleConfirm = async () => {
    setIsJoining(true);
    try {
      await onConfirmJoin(pendingInvite);
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-prompt-heading"
    >
      <div className="w-full max-w-md bg-[#1E2150] border-2 border-cyan-400/40 rounded-3xl p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400/25 to-emerald-400/25 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <button
            type="button"
            onClick={() => onDeclineJoin(pendingInvite)}
            aria-label="Recusar ou fechar convite"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#091E6D]/80 hover:bg-[#091E6D] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Convite de Grupo Compartilhado</span>
          </div>
          <h2
            id="invite-prompt-heading"
            className="text-xl sm:text-2xl font-extrabold text-white leading-snug"
          >
            Gostaria de participar do: {pendingInvite.workspaceName}?
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            <strong className="text-white">{pendingInvite.invitedByName}</strong> convidou você
            para acessar, lançar e dividir as despesas da área{' '}
            <strong className="text-cyan-300">{pendingInvite.workspaceName}</strong> em tempo real.
          </p>
        </div>

        {/* Logged-in user confirmation box */}
        <div className="p-3.5 rounded-2xl bg-[#021551]/90 border border-white/10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-400/20 border border-cyan-400/30 flex items-center justify-center text-cyan-200 font-bold text-xs shrink-0">
            <Home className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              Entrando como {currentUserName}
            </p>
            {currentUserEmail && (
              <p className="text-[11px] text-slate-300 truncate">{currentUserEmail}</p>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onDeclineJoin(pendingInvite)}
            disabled={isJoining}
            className="w-full sm:w-auto min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#091E6D]/80 hover:bg-[#091E6D] border border-white/10 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Agora não
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isJoining}
            className="w-full sm:flex-1 min-h-[48px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-[#021551] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>
              {isJoining
                ? 'Entrando no grupo...'
                : `Sim, participar de ${pendingInvite.workspaceName}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
