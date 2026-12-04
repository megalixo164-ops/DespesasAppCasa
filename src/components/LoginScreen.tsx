import React, { useState } from 'react';
import { CheckCircle2, Home, Mail, ShieldCheck, Sparkles, User, Users, Zap } from 'lucide-react';
import { PendingInviteLinkData } from '../utils/inviteLinks';

interface LoginScreenProps {
  onGoogleLogin: () => void;
  onDirectEmailLogin: (name: string, email: string) => void;
  onStartDemo: () => void;
  isLoading: boolean;
  errorMsg: string | null;
  showDirectLoginFormInitial?: boolean;
  pendingInvite?: PendingInviteLinkData | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onGoogleLogin,
  onDirectEmailLogin,
  onStartDemo,
  isLoading,
  errorMsg,
  showDirectLoginFormInitial = false,
  pendingInvite,
}) => {
  const [showDirectForm, setShowDirectForm] = useState<boolean>(showDirectLoginFormInitial);
  const [nameInput, setNameInput] = useState<string>('');
  const [emailInput, setEmailInput] = useState<string>(pendingInvite?.invitedEmail || '');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleDirectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleanName = nameInput.trim();
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanName) {
      setLocalError('Informe seu nome para identificar seus pagamentos no grupo.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLocalError('Informe um e-mail válido (ex: seuemail@gmail.com).');
      return;
    }
    onDirectEmailLogin(cleanName, cleanEmail);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#021551] via-[#061A5E] to-[#091E6D] text-white flex flex-col justify-between p-6 md:p-10">
      {/* Clean Top Bar Contract */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-8 py-2">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-9 h-9 rounded-xl bg-cyan-400/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
            <Home className="w-5 h-5" />
          </div>
          <span className="text-lg font-extrabold tracking-tight text-white">CasaEmDia</span>
        </div>

        <button
          type="button"
          onClick={onStartDemo}
          className="px-4 py-2 min-h-[44px] text-xs font-semibold text-cyan-200 hover:text-white bg-[#1E2150]/80 hover:bg-[#1E2150] border border-cyan-400/25 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Ver Demonstração
        </button>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-xs font-semibold tracking-wider text-cyan-300">
            Finanças domésticas em tempo real
          </p>
          <h1
            className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Todas as contas da casa organizadas e divididas sem planilha.
          </h1>
          <p className="text-base text-slate-300 max-w-xl leading-relaxed">
            Lance despesas em menos de 5 segundos, acompanhe vencimentos com sua família ou
            colegas de casa e saiba exatamente quanto cada pessoa já pagou no mês.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-4 rounded-2xl bg-[#1E2150]/75 border border-white/10 space-y-1.5">
              <Zap className="w-5 h-5 text-cyan-400" />
              <p className="text-sm font-bold text-white">Lançamento em 5s</p>
              <p className="text-xs text-slate-300">
                Grade visual de categorias com sugestões inteligentes de título.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#1E2150]/75 border border-white/10 space-y-1.5">
              <Users className="w-5 h-5 text-emerald-400" />
              <p className="text-sm font-bold text-white">Divisão Justa</p>
              <p className="text-xs text-slate-300">
                Cálculo automático de quanto cada morador pagou e saldo de acerto.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#1E2150]/75 border border-white/10 space-y-1.5">
              <CheckCircle2 className="w-5 h-5 text-sky-400" />
              <p className="text-sm font-bold text-white">1 Toque para Quitar</p>
              <p className="text-xs text-slate-300">
                Sincronização instantânea para todos os membros do grupo.
              </p>
            </div>
          </div>
        </div>

        {/* Auth Card */}
        <div className="lg:col-span-5">
          <div className="bg-[#1E2150]/90 backdrop-blur-xl border border-white/15 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
            {pendingInvite ? (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 border border-cyan-400/40 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                  <Sparkles className="w-4 h-4" />
                  <span>Convite de Grupo Recebido</span>
                </div>
                <p className="text-base font-extrabold text-white">
                  Gostaria de participar do: {pendingInvite.workspaceName}?
                </p>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Convidado por <strong>{pendingInvite.invitedByName}</strong>. Entre abaixo para
                  confirmar sua participação no grupo.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-white">Acesse sua área compartilhada</h2>
                <p className="text-sm text-slate-300">
                  Entre com sua conta do Google ou cadastre seu nome e e-mail para acessar suas
                  despesas e grupos convidados.
                </p>
              </div>
            )}

            {(errorMsg || localError) && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200 leading-relaxed"
              >
                {localError || errorMsg}
              </div>
            )}

            <div className="space-y-3">
              <button
                type="button"
                onClick={onGoogleLogin}
                disabled={isLoading}
                className="w-full min-h-[52px] px-5 py-3 rounded-2xl bg-white hover:bg-slate-100 text-[#021551] font-bold text-sm flex items-center justify-center gap-3 shadow-lg transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>
                  {isLoading
                    ? 'Conectando ao Google...'
                    : pendingInvite
                      ? 'Entrar com Google e Aceitar Convite'
                      : 'Entrar com o Google'}
                </span>
              </button>

              {!showDirectForm && !errorMsg ? (
                <button
                  type="button"
                  onClick={() => setShowDirectForm(true)}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#091E6D]/90 hover:bg-[#091E6D] text-cyan-200 border border-cyan-400/30 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Mail className="w-4 h-4 text-cyan-300" />
                  <span>Entrar com Nome e E-mail (Acesso Rápido)</span>
                </button>
              ) : (
                <form
                  onSubmit={handleDirectSubmit}
                  className="p-4 rounded-2xl bg-[#021551]/85 border border-cyan-400/30 space-y-3"
                >
                  <p className="text-xs font-bold text-cyan-300">
                    Cadastro / Acesso Rápido com Nome e E-mail
                  </p>
                  <div className="space-y-2">
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder="Seu nome (ex: Mariana Costa)"
                        aria-label="Seu nome"
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl bg-[#091E6D]/80 border border-white/15 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                      />
                    </div>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        type="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="seuemail@gmail.com"
                        aria-label="Seu e-mail"
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl bg-[#091E6D]/80 border border-white/15 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-[#021551] font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {pendingInvite
                        ? `Continuar para ${pendingInvite.workspaceName}`
                        : 'Entrar no CasaEmDia'}
                    </span>
                  </button>
                </form>
              )}
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center gap-2.5 text-xs text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Seus dados são protegidos e compartilhados apenas com seus convidados.</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center sm:text-left text-xs text-slate-400 py-2">
        CasaEmDia · Controle financeiro doméstico compartilhado em Português do Brasil
      </footer>
    </div>
  );
};
