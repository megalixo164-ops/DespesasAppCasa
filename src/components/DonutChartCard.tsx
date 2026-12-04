import React, { useState } from 'react';
import { PieChart } from 'lucide-react';
import { CategoryId, Expense } from '../types/finance';
import { calculateCategoryBreakdown, formatCurrencyBRL } from '../utils/financeMath';
import { CategoryIcon } from './CategoryIcon';

interface DonutChartCardProps {
  expenses: Expense[];
}

export const DonutChartCard: React.FC<DonutChartCardProps> = ({ expenses }) => {
  const breakdown = calculateCategoryBreakdown(expenses);
  const [selectedCat, setSelectedCat] = useState<CategoryId | null>(null);

  const totalCents = breakdown.reduce((acc, item) => acc + item.amountCents, 0);
  const activeItem =
    breakdown.find((item) => item.category === selectedCat) || breakdown[0] || null;

  // SVG Donut geometry
  const size = 148;
  const strokeWidth = 20;
  const center = size / 2;
  const radius = center - strokeWidth;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;

  return (
    <section
      aria-label="Distribuição de gastos por categoria"
      className="bg-[#1E2150]/85 backdrop-blur-md border border-white/10 rounded-3xl p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white">Consumo por Categoria</h2>
          <p className="text-xs text-slate-300">Distribuição dos gastos previstos no mês</p>
        </div>
        <div className="w-9 h-9 rounded-xl bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center text-cyan-300">
          <PieChart className="w-4 h-4" />
        </div>
      </div>

      {breakdown.length === 0 ? (
        <div className="py-8 text-center space-y-1">
          <p className="text-sm font-medium text-slate-300">Sem lançamentos neste mês</p>
          <p className="text-xs text-slate-400">
            Toque no botão + para registrar a primeira conta da casa.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          {/* SVG Donut Chart */}
          <div className="sm:col-span-5 flex flex-col items-center justify-center">
            <div className="relative w-[148px] h-[148px] flex items-center justify-center">
              <svg
                width={size}
                height={size}
                viewBox={`0 0 ${size} ${size}`}
                className="-rotate-90 transform"
                role="img"
                aria-label="Gráfico de rosca de despesas por categoria"
              >
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="transparent"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth={strokeWidth}
                />
                {breakdown.map((item) => {
                  const fraction = totalCents > 0 ? item.amountCents / totalCents : 0;
                  const dashLength = Math.max(fraction * circumference - 2, 1);
                  const dashOffset = -cumulativeFraction * circumference;
                  cumulativeFraction += fraction;
                  const isHighlighted = activeItem?.category === item.category;

                  return (
                    <circle
                      key={item.category}
                      cx={center}
                      cy={center}
                      r={radius}
                      fill="transparent"
                      stroke={item.accentHex}
                      strokeWidth={isHighlighted ? strokeWidth + 3 : strokeWidth}
                      strokeDasharray={`${dashLength} ${circumference}`}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="butt"
                      className="transition-all duration-150 cursor-pointer"
                      onClick={() =>
                        setSelectedCat(selectedCat === item.category ? null : item.category)
                      }
                    />
                  );
                })}
              </svg>

              {activeItem && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
                  <span className="text-[11px] font-medium text-slate-300 truncate max-w-[92px]">
                    {activeItem.shortLabel}
                  </span>
                  <span className="text-sm font-extrabold font-mono-tabular text-white">
                    {activeItem.percentage}%
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Legend List */}
          <div className="sm:col-span-7 space-y-1.5">
            {breakdown.slice(0, 5).map((item) => {
              const isSelected = activeItem?.category === item.category;
              return (
                <button
                  key={item.category}
                  type="button"
                  onClick={() =>
                    setSelectedCat(selectedCat === item.category ? null : item.category)
                  }
                  className={`w-full min-h-[40px] px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#091E6D]/90 border border-cyan-400/30'
                      : 'hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${item.accentHex}22`,
                        color: item.accentHex,
                      }}
                    >
                      <CategoryIcon category={item.category} className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-medium text-slate-200 truncate">
                      {item.shortLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs font-mono-tabular">
                    <span className="font-semibold text-white">
                      {formatCurrencyBRL(item.amountCents)}
                    </span>
                    <span className="text-slate-400 w-8 text-right">{item.percentage}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
