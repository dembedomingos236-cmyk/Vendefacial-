import React, { useEffect, useMemo, useState } from 'react';
import { Download, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { BusinessDataset } from '../../hooks/useBusinessData';
import { formatMoney, getCountryByCode, getLocalDateString } from '../../lib/countries';
import { cancelSaleAndRestoreStock, recordSaleTransaction, updateSaleStatus } from '../../services/firestoreService';

interface SalesPageProps {
  data: BusinessDataset;
}

export const SalesPage: React.FC<SalesPageProps> = ({ data }) => {
  const { firebaseUser, activeBusiness } = useAuth();
  const currency = activeBusiness?.currency || 'AOA';
  const countryCfg = getCountryByCode(activeBusiness?.country);

  const [cart, setCart] = useState<Array<{ productId: string; quantity: number }>>([]);
  const [selectedProdId, setSelectedProdId] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState(countryCfg.paymentMethods[0]);
  const [customerId, setCustomerId] = useState('');
  const [saleDate, setSaleDate] = useState(() => getLocalDateString());
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<'completed' | 'pending'>('completed');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setPaymentMethod(countryCfg.paymentMethods[0]);
    setCart([]);
    setSelectedProdId('');
    setCustomerId('');
    setSaleDate(getLocalDateString());
    setError('');
    setSuccess('');
  }, [activeBusiness?.id, activeBusiness?.country]);

  const availableProducts = useMemo(
    () => data.products.filter((p) => p.status === 'available' && p.quantity > 0),
    [data.products]
  );

  const addToCart = (prodId: string) => {
    const prod = availableProducts.find((p) => p.id === prodId);
    if (!prod) return;
    setError('');
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === prodId);
      if (existing) {
        if (existing.quantity >= prod.quantity) {
          setError(`Stock máximo disponível para ${prod.name}: ${prod.quantity}`);
          return prev;
        }
        return prev.map((i) => (i.productId === prodId ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { productId: prodId, quantity: 1 }];
    });
  };

  const updateQty = (prodId: string, delta: number) => {
    const prod = data.products.find((p) => p.id === prodId);
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.productId !== prodId) return i;
          const next = i.quantity + delta;
          if (prod && next > prod.quantity) return i;
          return { ...i, quantity: next };
        })
        .filter((i) => i.quantity > 0)
    );
  };

  const totals = useMemo(() => {
    let subtotal = 0;
    let totalCost = 0;
    for (const item of cart) {
      const prod = data.products.find((p) => p.id === item.productId);
      if (prod) {
        subtotal += prod.salePrice * item.quantity;
        totalCost += prod.costPrice * item.quantity;
      }
    }
    const disc = Math.max(0, Math.min(subtotal, Number(discount) || 0));
    const total = Math.max(0, subtotal - disc);
    const grossProfit = total - totalCost;
    return { subtotal, disc, total, totalCost, grossProfit };
  }, [cart, data.products, discount]);

  const handleRecordSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !activeBusiness || cart.length === 0) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const customer = data.customers.find((c) => c.id === customerId);
      await recordSaleTransaction({
        ownerId: firebaseUser.uid,
        businessId: activeBusiness.id,
        storeId: data.store?.id ?? null,
        items: cart,
        discount: Number(discount) || 0,
        paymentMethod,
        customerId: customer?.id,
        customerName: customer?.name,
        saleDate,
        notes,
        status,
      });
      setCart([]);
      setDiscount('0');
      setNotes('');
      setCustomerId('');
      setSuccess('Venda registada e stock atualizado com segurança.');
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registar venda.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (saleId: string, nextStatus: 'completed' | 'pending' | 'cancelled') => {
    if (!firebaseUser || !activeBusiness) return;
    setError('');
    setSuccess('');
    try {
      if (nextStatus === 'cancelled') {
        await cancelSaleAndRestoreStock(saleId, firebaseUser.uid, activeBusiness.id, data.store?.id ?? null);
        setSuccess('Venda cancelada e quantidades repostas no stock automaticamente.');
      } else {
        await updateSaleStatus(saleId, nextStatus);
        setSuccess('Estado da venda atualizado.');
      }
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar estado da venda.');
    }
  };

  const exportCsv = () => {
    const rows = [
      ['ID', 'Data', 'Cliente', 'Método', 'Subtotal', 'Desconto', 'Total', 'Custo', 'Lucro Bruto', 'Estado'],
      ...data.sales.map((s) => [
        s.id,
        s.saleDate,
        s.customerName || 'Balcão',
        s.paymentMethod,
        String(s.subtotal ?? s.total),
        String(s.discount ?? 0),
        String(s.total),
        String(s.totalCost),
        String(s.grossProfit),
        s.status,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vendas_${activeBusiness?.name || 'negocio'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Registo de Vendas (POS)</h1>
          <p className="text-sm text-slate-500">
            Cálculo automático de total, custo, lucro bruto e dedução segura de stock.
          </p>
        </div>
        {data.sales.length > 0 && (
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </button>
        )}
      </div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-700">{error}</div>}
      {success && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-800">{success}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* POS Form */}
        <form onSubmit={(e) => void handleRecordSale(e)} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Nova Venda</h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Adicionar Produto ao Carrinho</label>
            <div className="flex gap-2">
              <select
                value={selectedProdId}
                onChange={(e) => setSelectedProdId(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                <option value="">Selecionar produto disponível...</option>
                {availableProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatMoney(p.salePrice, currency)} ({p.quantity} un.)
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!selectedProdId}
                onClick={() => {
                  if (selectedProdId) addToCart(selectedProdId);
                }}
                className="px-3 py-2 rounded-lg bg-[#0F2942] text-white text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {cart.length > 0 && (
            <div className="rounded-lg border border-slate-200 divide-y divide-slate-100">
              {cart.map((item) => {
                const prod = data.products.find((p) => p.id === item.productId);
                if (!prod) return null;
                return (
                  <div key={item.productId} className="p-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900 truncate">{prod.name}</p>
                      <p className="font-mono-tabular text-slate-500">{formatMoney(prod.salePrice, currency)} / un.</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQty(item.productId, -1)}
                        className="w-7 h-7 rounded border border-slate-200 flex items-center justify-center"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono-tabular w-6 text-center font-semibold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.productId, 1)}
                        className="w-7 h-7 rounded border border-slate-200 flex items-center justify-center"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateQty(item.productId, -item.quantity)}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Desconto ({currency})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Método de Pagamento</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                {countryCfg.paymentMethods.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cliente (Opcional)</label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                <option value="">Cliente de Balcão</option>
                {data.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Data</label>
              <input
                type="date"
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Estado</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'completed' | 'pending')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                <option value="completed">Concluída</option>
                <option value="pending">Pendente</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Observações</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Entrega Luanda Sul"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono-tabular">{formatMoney(totals.subtotal, currency)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Custo dos Produtos</span>
              <span className="font-mono-tabular">{formatMoney(totals.totalCost, currency)}</span>
            </div>
            <div className="flex justify-between text-emerald-700 font-semibold">
              <span>Lucro Bruto Estimado</span>
              <span className="font-mono-tabular">{formatMoney(totals.grossProfit, currency)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
              <span>Total da Venda</span>
              <span className="font-mono-tabular">{formatMoney(totals.total, currency)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || cart.length === 0}
            className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
          >
            {submitting ? 'A processar venda...' : 'Confirmar e Registar Venda'}
          </button>
        </form>

        {/* Sales History */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-bold text-slate-900 mb-4">Histórico de Vendas ({data.sales.length})</h2>
          {data.sales.length === 0 ? (
            <div className="py-12 text-center">
              <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-700">Ainda não existem vendas registadas</p>
              <p className="mt-1 text-xs text-slate-500">
                Selecione produtos ao lado para registar a sua primeira transação.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                    <th className="py-2.5 pr-3">Data / Cliente</th>
                    <th className="py-2.5 px-3">Pagamento</th>
                    <th className="py-2.5 px-3">Total</th>
                    <th className="py-2.5 px-3">Lucro Bruto</th>
                    <th className="py-2.5 pl-3 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {data.sales.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900">{s.customerName || 'Cliente de Balcão'}</p>
                        <p className="text-slate-500">
                          {s.saleDate} · {s.items.length} artigo(s)
                        </p>
                      </td>
                      <td className="py-3 px-3 text-slate-700">{s.paymentMethod}</td>
                      <td className="py-3 px-3 font-mono-tabular font-bold text-slate-900">
                        {formatMoney(s.total, currency)}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular font-semibold text-emerald-700">
                        {formatMoney(s.grossProfit, currency)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <select
                          value={s.status}
                          disabled={s.status === 'cancelled'}
                          onChange={(e) => {
                            void handleStatusChange(s.id, e.target.value as 'completed' | 'pending' | 'cancelled');
                          }}
                          className="rounded border border-slate-200 px-2 py-1 text-[11px] bg-white"
                        >
                          <option value="completed">Concluída</option>
                          <option value="pending">Pendente</option>
                          <option value="cancelled">Cancelada</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
