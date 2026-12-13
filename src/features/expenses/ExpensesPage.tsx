import React, { useEffect, useMemo, useState } from 'react';
import { Download, Edit2, Plus, Receipt, Trash2 } from 'lucide-react';
import { PerformanceChart, type ChartPoint } from '../../components/PerformanceChart';
import { useAuth } from '../../contexts/AuthContext';
import type { BusinessDataset } from '../../hooks/useBusinessData';
import { EXPENSE_CATEGORIES, formatMoney, getLocalDateString } from '../../lib/countries';
import { deleteExpense, saveExpense } from '../../services/firestoreService';
import type { Expense } from '../../types';

interface ExpensesPageProps {
  data: BusinessDataset;
}

export const ExpensesPage: React.FC<ExpensesPageProps> = ({ data }) => {
  const { firebaseUser, activeBusiness } = useAuth();
  const currency = activeBusiness?.currency || 'AOA';

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0].pt);
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => getLocalDateString());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory(EXPENSE_CATEGORIES[0].pt);
    setAmount('');
    setExpenseDate(getLocalDateString());
    setNotes('');
  };

  useEffect(() => {
    resetForm();
    setConfirmDeleteId(null);
    setError('');
  }, [activeBusiness?.id]);

  const startEdit = (exp: Expense) => {
    setError('');
    setEditingId(exp.id);
    setTitle(exp.title);
    setCategory(exp.category);
    setAmount(String(exp.amount));
    setExpenseDate(exp.expenseDate);
    setNotes(exp.notes || '');
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !activeBusiness) return;
    setSaving(true);
    setError('');
    try {
      await saveExpense(firebaseUser.uid, activeBusiness.id, {
        id: editingId ?? undefined,
        title,
        category,
        amount: Number(amount) || 0,
        expenseDate,
        notes,
      });
      resetForm();
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar despesa.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    setError('');
    try {
      await deleteExpense(expenseId);
      setConfirmDeleteId(null);
      if (editingId === expenseId) {
        resetForm();
      }
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao eliminar despesa.');
    }
  };

  const financeSummary = useMemo(() => {
    const validSales = data.sales.filter((s) => s.status !== 'cancelled');
    const totalRevenue = validSales.reduce((acc, s) => acc + (s.total || 0), 0);
    const totalCogs = validSales.reduce((acc, s) => acc + (s.totalCost || 0), 0);
    const grossProfit = validSales.reduce((acc, s) => acc + (s.grossProfit || 0), 0);
    const totalExpenses = data.expenses.reduce((acc, e) => acc + (e.amount || 0), 0);
    const netProfit = grossProfit - totalExpenses;
    return { totalRevenue, totalCogs, grossProfit, totalExpenses, netProfit };
  }, [data.sales, data.expenses]);

  const monthlyChart: ChartPoint[] = useMemo(() => {
    const out: ChartPoint[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('pt-PT', { month: 'short' });
      const monthSales = data.sales.filter(
        (s) => s.status !== 'cancelled' && (s.saleDate || '').startsWith(ym)
      );
      const revenue = monthSales.reduce((sum, s) => sum + (s.total || 0), 0);
      const profit = monthSales.reduce((sum, s) => sum + (s.grossProfit || 0), 0);
      const expenses = data.expenses
        .filter((e) => (e.expenseDate || '').startsWith(ym))
        .reduce((sum, e) => sum + (e.amount || 0), 0);
      out.push({ label, revenue, expenses, profit });
    }
    return out;
  }, [data.sales, data.expenses]);

  const exportFinanceCsv = () => {
    const rows = [
      ['Tipo', 'Data', 'Descrição', 'Categoria', 'Valor'],
      ...data.expenses.map((e) => ['Despesa', e.expenseDate, e.title, e.category, String(e.amount)]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `despesas_${activeBusiness?.name || 'negocio'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Despesas e Finanças</h1>
          <p className="text-sm text-slate-500">
            Separação rigorosa entre receitas, custo das mercadorias, lucro bruto e lucro líquido estimado.
          </p>
        </div>
        {data.expenses.length > 0 && (
          <button
            type="button"
            onClick={exportFinanceCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </button>
        )}
      </div>

      {/* Explicit Financial Separation */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Receitas (Faturação)</p>
          <p className="mt-1 font-mono-tabular text-base sm:text-lg font-bold text-slate-900">
            {formatMoney(financeSummary.totalRevenue, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Custo Produtos (CMV)</p>
          <p className="mt-1 font-mono-tabular text-base sm:text-lg font-bold text-slate-700">
            {formatMoney(financeSummary.totalCogs, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Lucro Bruto</p>
          <p className="mt-1 font-mono-tabular text-base sm:text-lg font-bold text-emerald-700">
            {formatMoney(financeSummary.grossProfit, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Despesas Operacionais</p>
          <p className="mt-1 font-mono-tabular text-base sm:text-lg font-bold text-amber-700">
            {formatMoney(financeSummary.totalExpenses, currency)}
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-xl bg-[#0F2942] text-white p-4">
          <p className="text-xs text-slate-300">Lucro Líquido Estimado</p>
          <p className="mt-1 font-mono-tabular text-base sm:text-lg font-bold text-emerald-300">
            {formatMoney(financeSummary.netProfit, currency)}
          </p>
        </div>
      </div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={(e) => void handleAdd(e)} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              {editingId ? 'Editar Despesa' : 'Registar Despesa'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                Cancelar edição
              </button>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Descrição</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Renda da loja / Energia"
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Categoria</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.pt}>
                  {c.pt}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Valor ({currency})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Data</label>
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Observações</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'A guardar...' : editingId ? 'Guardar Alterações' : 'Adicionar Despesa'}
          </button>
        </form>

        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-bold text-slate-900 mb-4">Comparação Mensal (Receitas vs Despesas)</h2>
            <PerformanceChart data={monthlyChart} currency={currency} />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-bold text-slate-900 mb-3">Histórico de Despesas ({data.expenses.length})</h2>
            {data.expenses.length === 0 ? (
              <div className="py-8 text-center">
                <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-500">Sem despesas registadas ainda.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.expenses.map((e) => (
                  <div key={e.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{e.title}</p>
                      <p className="text-slate-500">
                        {e.category} · {e.expenseDate}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular font-bold text-amber-700 mr-1">
                        {formatMoney(e.amount, currency)}
                      </span>
                      {confirmDeleteId === e.id ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteExpense(e.id)}
                            className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded border border-slate-300 text-slate-600 text-[11px] font-semibold"
                          >
                            Cancelar
                          </button>
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(e)}
                            className="p-1 text-slate-400 hover:text-emerald-700"
                            title="Editar"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(e.id)}
                            className="p-1 text-slate-400 hover:text-red-600"
                            title="Eliminar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
