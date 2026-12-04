import React from 'react';
import { ArrowRight, CheckCircle2, Users } from 'lucide-react';
import { Expense, WorkspaceMember } from '../types/finance';
import { calculateMemberSplits, formatCurrencyBRL } from '../utils/financeMath';

interface MemberSplitCardProps {
  expenses: Expense[];
  members: WorkspaceMember[];
  onOpenMembersModal: () => void;
}

export const MemberSplitCard: React.FC<MemberSplitCardProps> = ({
  expenses,
  members,
  onOpenMembersModal,
}) => {
  const report = calculateMemberSplits(expenses, members);

  return (
    <section
      aria-label="Divisão entre membros e saldo de acerto"
      className="bg-[#1E2150]/85 backdrop-blur-md border border-white/10 rounded-3xl p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white">Divisão entre Membros</h2>
          <p className="text-xs text-slate-300">
            Cota justa das contas pagas:{' '}
            <span className="font-mono-tabular font-semibold text-cyan-300">
              {formatCurrencyBRL(report.fairSharePerMemberCents)}
            </span>{' '}
            por pessoa
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenMembersModal}
          className="px-3 py-1.5 min-h-[40px] rounded-xl bg-[#091E6D]/80 hover:bg-[#091E6D] border border-cyan-400/25 text-xs font-semibold text-cyan-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Users className="w-3.5 h-3.5" />
          <span>Convidar</span>
        </button>
      </div>

      {/* Member Paid Progress List */}
      <div className="space-y-2.5">
        {report.members.map((member) => {
          const isPositive = member.netBalanceCents > 10;
          const isNegative = member.netBalanceCents < -10;
          const initials = member.displayName
            .split(' ')
            .map((part) => part[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();

          return (
            <div
              key={member.uid}
              className="p-3 rounded-2xl bg-[#091E6D]/60 border border-white/10 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {member.photoURL ? (
                    <img
                      src={member.photoURL}
                      alt={member.displayName}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover border border-cyan-400/30 shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 text-xs font-bold flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {member.displayName}
                    </p>
                    <p className="text-[11px] text-slate-300">
                      Pagou
                      <span className="ml-1.5 font-mono-tabular font-semibold text-white">
                        {formatCurrencyBRL(member.paidCents)}
                      </span>{' '}
                      · {member.sharePercentOfPaid}% do total
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  {isPositive ? (
                    <span className="text-xs font-mono-tabular font-semibold text-emerald-300">
                      +{formatCurrencyBRL(member.netBalanceCents)}
                    </span>
                  ) : isNegative ? (
                    <span className="text-xs font-mono-tabular font-semibold text-amber-300">
                      -{formatCurrencyBRL(Math.abs(member.netBalanceCents))}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-slate-400">Quitado</span>
                  )}
                  <p className="text-[10px] text-slate-400">
                    {isPositive ? 'a receber' : isNegative ? 'a acertar' : 'em equilíbrio'}
                  </p>
                </div>
              </div>

              {/* Subtle bar */}
              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-200"
                  style={{ width: `${Math.min(100, Math.max(4, member.sharePercentOfPaid))}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Settlement Transfers Summary */}
      <div className="pt-2 border-t border-white/10 space-y-2">
        <p className="text-xs font-semibold text-slate-300">Sugestão de acerto do mês</p>
        {report.settlements.length === 0 ? (
          <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-400/20 rounded-xl p-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Contas equilibradas entre todos os moradores neste mês.</span>
          </div>
        ) : (
          <div className="space-y-1.5">
            {report.settlements.map((item, idx) => (
              <div
                key={`${item.fromUid}-${item.toUid}-${idx}`}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#021551]/70 border border-cyan-400/20 text-xs"
              >
                <div className="flex items-center gap-1.5 min-w-0 text-slate-200">
                  <span className="font-semibold text-amber-200 truncate">{item.fromName}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="font-semibold text-emerald-300 truncate">{item.toName}</span>
                </div>
                <span className="font-mono-tabular font-bold text-white shrink-0">
                  {formatCurrencyBRL(item.amountCents)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
