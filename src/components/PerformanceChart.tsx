import React, { useState } from 'react';
import { formatMoney } from '../lib/countries';

export interface ChartPoint {
  label: string;
  revenue: number;
  expenses: number;
  profit: number;
}

interface PerformanceChartProps {
  data: ChartPoint[];
  currency: string;
}

export const PerformanceChart: React.FC<PerformanceChartProps> = ({ data, currency }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const hasAnyValue = data.some((d) => d.revenue > 0 || d.expenses > 0);
  if (!hasAnyValue) {
    return (
      <div className="h-56 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-center p-6">
        <p className="text-sm font-medium text-slate-700">Sem movimentações registadas neste período</p>
        <p className="mt-1 text-xs text-slate-500">
          Os gráficos serão preenchidos automaticamente assim que registar vendas e despesas reais.
        </p>
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.revenue, d.expenses, Math.max(0, d.profit)])
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
        <div className="flex items-center gap-5">
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm bg-emerald-600" />
            Receitas
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm bg-[#0F2942]" />
            Lucro Bruto
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-sm bg-amber-500" />
            Despesas
          </span>
        </div>
        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="font-mono-tabular text-xs text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md">
            {data[hoveredIdx].label}: Receita {formatMoney(data[hoveredIdx].revenue, currency)} · Despesa{' '}
            {formatMoney(data[hoveredIdx].expenses, currency)}
          </div>
        )}
      </div>

      <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-52 pt-4 pb-1 border-b border-slate-200">
        {data.map((point, idx) => {
          const revH = Math.max(4, Math.round((point.revenue / maxVal) * 160));
          const profH = Math.max(4, Math.round((Math.max(0, point.profit) / maxVal) * 160));
          const expH = Math.max(4, Math.round((point.expenses / maxVal) * 160));

          return (
            <div
              key={point.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="flex flex-col items-center justify-end h-full group cursor-default"
            >
              <div className="flex items-end justify-center gap-1 sm:gap-1.5 w-full h-44">
                <div
                  style={{ height: `${point.revenue > 0 ? revH : 2}px` }}
                  className="w-2.5 sm:w-3.5 rounded-t bg-emerald-600 transition-opacity group-hover:opacity-90"
                  title={`Receitas: ${formatMoney(point.revenue, currency)}`}
                />
                <div
                  style={{ height: `${point.profit > 0 ? profH : 2}px` }}
                  className="w-2.5 sm:w-3.5 rounded-t bg-[#0F2942] transition-opacity group-hover:opacity-90"
                  title={`Lucro Bruto: ${formatMoney(point.profit, currency)}`}
                />
                <div
                  style={{ height: `${point.expenses > 0 ? expH : 2}px` }}
                  className="w-2.5 sm:w-3.5 rounded-t bg-amber-500 transition-opacity group-hover:opacity-90"
                  title={`Despesas: ${formatMoney(point.expenses, currency)}`}
                />
              </div>
              <span className="mt-2 text-[11px] font-medium text-slate-500 truncate max-w-full">
                {point.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
