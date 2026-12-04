import React, { useEffect, useState } from 'react';
import { Calendar, Check, Repeat, Trash2, UserCheck, X } from 'lucide-react';
import {
  CategoryId,
  Expense,
  ExpenseStatus,
  NewExpenseInput,
  VALIDATION_LIMITS,
  WorkspaceMember,
} from '../types/finance';
import { CATEGORIES, getCategoryMeta } from '../utils/categories';
import {
  formatCurrencyInputMask,
  parseCurrencyInputToCents,
} from '../utils/financeMath';
import { CategoryIcon } from './CategoryIcon';

interface QuickExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: NewExpenseInput, existingExpenseId?: string) => Promise<void> | void;
  onDelete?: (expenseId: string) => Promise<void> | void;
  members: WorkspaceMember[];
  currentUserUid: string;
  currentUserName: string;
  defaultMonthKey: string;
  todayISO: string;
  editingExpense?: Expense | null;
}

export const QuickExpenseModal: React.FC<QuickExpenseModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  members,
  currentUserUid,
  currentUserName,
  defaultMonthKey,
  todayISO,
  editingExpense,
}) => {
  const [amountCents, setAmountCents] = useState<number>(0);
  const [category, setCategory] = useState<CategoryId>('electricity');
  const [title, setTitle] = useState<string>('Conta de Luz');
  const [dueDate, setDueDate] = useState<string>(todayISO);
  const [status, setStatus] = useState<ExpenseStatus>('pending');
  const [isRecurring, setIsRecurring] = useState<boolean>(true);
  const [paidByUid, setPaidByUid] = useState<string>(currentUserUid);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorText(null);
    if (editingExpense) {
      setAmountCents(editingExpense.amountCents);
      setCategory(editingExpense.category);
      setTitle(editingExpense.title);
      setDueDate(editingExpense.dueDate);
      setStatus(editingExpense.status);
      setIsRecurring(editingExpense.isRecurring);
      setPaidByUid(editingExpense.paidByUid);
    } else {
      const defaultCat: CategoryId = 'electricity';
      const meta = getCategoryMeta(defaultCat);
      setAmountCents(0);
      setCategory(defaultCat);
      setTitle(meta.suggestions[0]);
      // Default due date inside active monthKey
      const dayPart = todayISO.slice(8, 10) || '10';
      setDueDate(`${defaultMonthKey}-${dayPart}`);
      setStatus('pending');
      setIsRecurring(meta.isFixedDefault);
      setPaidByUid(currentUserUid);
    }
  }, [isOpen, editingExpense, defaultMonthKey, todayISO, currentUserUid]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentMeta = getCategoryMeta(category);

  const handleSelectCategory = (nextCat: CategoryId) => {
    const prevMeta = getCategoryMeta(category);
    const nextMeta = getCategoryMeta(nextCat);
    setCategory(nextCat);
    setIsRecurring(nextMeta.isFixedDefault);

    // Auto-update title if empty or still matching one of the previous category's default suggestions
    const trimmed = title.trim();
    if (!trimmed || prevMeta.suggestions.includes(trimmed)) {
      setTitle(nextMeta.suggestions[0]);
    }
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cents = parseCurrencyInputToCents(e.target.value);
    setAmountCents(cents);
    if (cents > 0) setErrorText(null);
  };

  const handleQuickAddCents = (addCents: number) => {
    setAmountCents((prev) =>
      Math.min(prev + addCents, VALIDATION_LIMITS.MAX_AMOUNT_CENTS)
    );
    setErrorText(null);
  };

  const selectedMember =
    members.find((m) => m.uid === paidByUid) ||
    members[0] || {
      uid: currentUserUid,
      displayName: currentUserName,
    };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim().slice(0, VALIDATION_LIMITS.MAX_EXPENSE_TITLE_LEN);
    if (amountCents <= 0) {
      setErrorText('Informe um valor maior que R$ 0,00 para a despesa.');
      return;
    }
    if (!cleanTitle) {
      setErrorText('Informe um título curto para identificar a conta.');
      return;
    }
    if (!VALIDATION_LIMITS.DATE_PATTERN.test(dueDate)) {
      setErrorText('Selecione uma data de vencimento válida.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSave(
        {
          title: cleanTitle,
          amountCents,
          category,
          dueDate,
          status,
          isRecurring,
          paidByUid: selectedMember.uid,
          paidByName: selectedMember.displayName.slice(
            0,
            VALIDATION_LIMITS.MAX_MEMBER_NAME_LEN
          ),
        },
        editingExpense?.id
      );
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-expense-title"
    >
      <div className="w-full max-w-lg bg-[#1E2150] border-t sm:border border-cyan-400/25 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* Top Handle on Mobile */}
        <div className="w-10 h-1.5 bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 id="modal-expense-title" className="text-lg font-bold text-white">
                {editingExpense ? 'Editar Despesa' : 'Novo Lançamento Rápido'}
              </h2>
              <p className="text-xs text-slate-300">
                Toque na categoria e registre em menos de 5 segundos
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar formulário de despesa"
              className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#091E6D]/80 hover:bg-[#091E6D] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {errorText && (
            <div
              role="alert"
              className="p-3 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200"
            >
              {errorText}
            </div>
          )}

          {/* Highlighted Currency Value Input */}
          <div className="p-4 rounded-2xl bg-[#021551]/90 border border-cyan-400/30 space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="expense-amount-input"
                className="text-xs font-semibold text-cyan-300"
              >
                Valor da Despesa (R$)
              </label>
              <span className="text-[11px] text-slate-400">
                {currentMeta.typeLabel} · {currentMeta.shortLabel}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-cyan-400 select-none">R$</span>
              <input
                id="expense-amount-input"
                type="text"
                inputMode="numeric"
                autoFocus
                value={formatCurrencyInputMask(amountCents)}
                onChange={handleAmountChange}
                aria-label="Valor da despesa em Reais"
                className="w-full bg-transparent text-3xl sm:text-4xl font-extrabold font-mono-tabular text-white focus:outline-none"
              />
            </div>
            {/* Quick value increment buttons */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              {[
                { label: '+R$ 50', cents: 5000 },
                { label: '+R$ 100', cents: 10000 },
                { label: '+R$ 250', cents: 25000 },
                { label: '+R$ 500', cents: 50000 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleQuickAddCents(preset.cents)}
                  className="px-2.5 py-1.5 min-h-[36px] rounded-xl bg-[#1E2150] hover:bg-cyan-400/20 border border-white/10 text-xs font-mono-tabular font-semibold text-cyan-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
              {amountCents > 0 && (
                <button
                  type="button"
                  onClick={() => setAmountCents(0)}
                  className="px-2.5 py-1.5 min-h-[36px] rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-300 transition-colors cursor-pointer ml-auto whitespace-nowrap"
                >
                  Zerar
                </button>
              )}
            </div>
          </div>

          {/* 4x2 Visual Grid of Categories */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-200">
              Categoria de Consumo
            </span>
            <div
              className="grid grid-cols-4 gap-2"
              role="radiogroup"
              aria-label="Grade visual de categorias"
            >
              {CATEGORIES.map((cat) => {
                const isSelected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`min-h-[68px] px-1 py-2 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#091E6D] border-cyan-400 shadow-lg shadow-cyan-500/10 text-white'
                        : 'bg-[#091E6D]/40 border-white/10 text-slate-300 hover:bg-[#091E6D]/70 hover:text-white'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center"
                      style={{
                        backgroundColor: isSelected ? `${cat.accentHex}30` : `${cat.accentHex}18`,
                        color: cat.accentHex,
                      }}
                    >
                      <CategoryIcon category={cat.id} className="w-4 h-4" />
                    </span>
                    <span className="text-[10.5px] sm:text-[11px] font-semibold leading-tight whitespace-nowrap">
                      {cat.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Short Title + Fast Suggestions */}
          <div className="space-y-2">
            <label
              htmlFor="expense-title-input"
              className="block text-xs font-semibold text-slate-200"
            >
              Título da Despesa
            </label>
            <input
              id="expense-title-input"
              type="text"
              maxLength={VALIDATION_LIMITS.MAX_EXPENSE_TITLE_LEN}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`Ex: ${currentMeta.suggestions[0]}`}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[#091E6D]/70 border border-white/15 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
            />
            <div className="flex items-center gap-1.5 flex-wrap">
              {currentMeta.suggestions.map((suggestion) => {
                const active = title.trim() === suggestion;
                return (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setTitle(suggestion)}
                    className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-cyan-400 text-[#021551] font-bold'
                        : 'bg-[#091E6D]/60 hover:bg-[#091E6D] text-slate-200 border border-white/10'
                    }`}
                  >
                    {suggestion}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Due Date & Simple Paid / Pending Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="expense-duedate-input"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-200"
              >
                <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                <span>Data de Vencimento</span>
              </label>
              <input
                id="expense-duedate-input"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2 rounded-2xl bg-[#091E6D]/70 border border-white/15 text-sm font-mono-tabular text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-200">
                Situação do Pagamento
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#021551]/90 border border-white/10">
                <button
                  type="button"
                  onClick={() => setStatus('pending')}
                  className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    status === 'pending'
                      ? 'bg-amber-400 text-[#021551] font-bold shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Pendente
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('paid')}
                  className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 ${
                    status === 'paid'
                      ? 'bg-emerald-400 text-[#021551] font-bold shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Pago</span>
                </button>
              </div>
            </div>
          </div>

          {/* Who Paid Selector & Repeat Monthly Toggle */}
          <div className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <UserCheck className="w-3.5 h-3.5 text-cyan-400" />
                <span>{status === 'paid' ? 'Quem pagou?' : 'Responsável pelo pagamento'}</span>
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {members.map((member) => {
                  const isSelected = selectedMember.uid === member.uid;
                  return (
                    <button
                      key={member.uid}
                      type="button"
                      onClick={() => setPaidByUid(member.uid)}
                      className={`min-h-[42px] px-3.5 py-1.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'bg-cyan-400/20 border-cyan-400 text-white'
                          : 'bg-[#091E6D]/50 border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-cyan-400/30 text-cyan-200 text-[10px] font-bold flex items-center justify-center">
                        {member.displayName.slice(0, 1).toUpperCase()}
                      </span>
                      <span>{member.displayName.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Repeat Every Month Toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={isRecurring}
              onClick={() => setIsRecurring(!isRecurring)}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#091E6D]/60 hover:bg-[#091E6D]/90 border border-white/10 flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-left">
                <Repeat className="w-4 h-4 text-cyan-400 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-white">Repetir todo mês</p>
                  <p className="text-[11px] text-slate-300">
                    Ideal para aluguel, condomínio, luz e internet
                  </p>
                </div>
              </div>
              <div
                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                  isRecurring ? 'bg-emerald-400 justify-end' : 'bg-white/15 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-[#021551] shadow" />
              </div>
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 pt-2">
            {editingExpense && onDelete && (
              <button
                type="button"
                onClick={async () => {
                  await onDelete(editingExpense.id);
                  onClose();
                }}
                aria-label="Excluir despesa"
                className="min-h-[50px] px-4 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
                <span>Excluir</span>
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 min-h-[50px] px-5 py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-[#021551] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>
                {isSubmitting
                  ? 'Salvando...'
                  : editingExpense
                    ? 'Salvar Alterações'
                    : 'Salvar Despesa'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
