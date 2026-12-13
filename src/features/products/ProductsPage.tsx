import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Edit2, History, Package, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { BusinessDataset } from '../../hooks/useBusinessData';
import { formatMoney } from '../../lib/countries';
import { deleteProduct, saveProduct, uploadMerchantImage } from '../../services/firestoreService';
import type { Product } from '../../types';

interface ProductsPageProps {
  data: BusinessDataset;
}

export const ProductsPage: React.FC<ProductsPageProps> = ({ data }) => {
  const { firebaseUser, profile, activeBusiness, planConfigs } = useAuth();
  const currency = activeBusiness?.currency || 'AOA';
  const planCfg = planConfigs[profile?.plan || 'FREE'];

  const [tab, setTab] = useState<'catalog' | 'history'>('catalog');
  const [search, setSearch] = useState('');
  const [filterStock, setFilterStock] = useState<'all' | 'low'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  // Form states
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Geral');
  const [sku, setSku] = useState('');
  const [costPrice, setCostPrice] = useState('0');
  const [salePrice, setSalePrice] = useState('0');
  const [quantity, setQuantity] = useState('1');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [status, setStatus] = useState<Product['status']>('available');
  const [imageUrl, setImageUrl] = useState('');
  const [showInStore, setShowInStore] = useState(true);

  useEffect(() => {
    setModalOpen(false);
    setEditing(null);
    setConfirmDeleteId(null);
    setError('');
  }, [activeBusiness?.id]);

  const openNewModal = () => {
    setError('');
    if (data.products.length >= planCfg.maxProducts) {
      setError(
        `O seu plano ${planCfg.name} permite até ${planCfg.maxProducts} produtos. Atualize o plano para adicionar mais.`
      );
      return;
    }
    setEditing(null);
    setName('');
    setDescription('');
    setCategory('Geral');
    setSku('');
    setCostPrice('');
    setSalePrice('');
    setQuantity('1');
    setLowStockThreshold('5');
    setStatus('available');
    setImageUrl('');
    setShowInStore(true);
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setError('');
    setEditing(p);
    setName(p.name);
    setDescription(p.description || '');
    setCategory(p.category || 'Geral');
    setSku(p.sku || '');
    setCostPrice(String(p.costPrice));
    setSalePrice(String(p.salePrice));
    setQuantity(String(p.quantity));
    setLowStockThreshold(String(p.lowStockThreshold ?? 5));
    setStatus(p.status);
    setImageUrl(p.imageUrl || '');
    setShowInStore(p.showInStore ?? true);
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !firebaseUser) return;
    setUploading(true);
    setError('');
    try {
      const url = await uploadMerchantImage(file, firebaseUser.uid, 'public');
      setImageUrl(url);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} Pode também colar o URL público da imagem abaixo.`
          : 'Erro no upload. Cole o URL da imagem.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !activeBusiness) return;
    setSaving(true);
    setError('');
    try {
      await saveProduct(
        firebaseUser.uid,
        activeBusiness.id,
        data.store?.id ?? null,
        {
          id: editing?.id,
          name,
          description,
          category,
          sku,
          costPrice: Number(costPrice) || 0,
          salePrice: Number(salePrice) || 0,
          quantity: Number(quantity) || 0,
          lowStockThreshold: lowStockThreshold.trim() === '' ? 5 : Math.max(0, Number(lowStockThreshold) || 0),
          status,
          imageUrl,
          showInStore,
        },
        editing
      );
      setModalOpen(false);
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar produto.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Product) => {
    setError('');
    try {
      await deleteProduct(p.id, data.store?.id ?? null);
      setConfirmDeleteId(null);
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao eliminar produto.');
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return data.products.filter((p) => {
      if (filterStock === 'low' && p.quantity > (p.lowStockThreshold ?? 5)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      );
    });
  }, [data.products, search, filterStock]);

  const inventorySummary = useMemo(() => {
    const totalCostValue = data.products.reduce((s, p) => s + p.costPrice * p.quantity, 0);
    const totalRetailValue = data.products.reduce((s, p) => s + p.salePrice * p.quantity, 0);
    const lowStockCount = data.products.filter((p) => p.quantity <= (p.lowStockThreshold ?? 5)).length;
    return { totalCostValue, totalRetailValue, lowStockCount };
  }, [data.products]);

  const previewUnitProfit = (Number(salePrice) || 0) - (Number(costPrice) || 0);
  const previewMargin = Number(salePrice) > 0 ? (previewUnitProfit / Number(salePrice)) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Produtos e Stock</h1>
          <p className="text-sm text-slate-500">
            {data.products.length} / {planCfg.maxProducts} produtos utilizados no Plano {planCfg.name}
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Adicionar Produto
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-700">{error}</div>
      )}

      {/* Inventory Valuation Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Valor do Stock (Custo)</p>
          <p className="mt-1 font-mono-tabular text-lg font-bold text-slate-900">
            {formatMoney(inventorySummary.totalCostValue, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Potencial de Venda do Stock</p>
          <p className="mt-1 font-mono-tabular text-lg font-bold text-emerald-700">
            {formatMoney(inventorySummary.totalRetailValue, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">Alertas de Stock Baixo</p>
          <p className="mt-1 font-mono-tabular text-lg font-bold text-amber-600">
            {inventorySummary.lowStockCount}
          </p>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-200/70 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              tab === 'catalog' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Inventário ({data.products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              tab === 'history' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Histórico de Alterações
          </button>
        </div>

        {tab === 'catalog' && (
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar nome, SKU, categoria..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <button
              type="button"
              onClick={() => setFilterStock(filterStock === 'all' ? 'low' : 'all')}
              className={`px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                filterStock === 'low'
                  ? 'border-amber-500 bg-amber-50 text-amber-800'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              Stock Baixo
            </button>
          </div>
        )}
      </div>

      {tab === 'catalog' ? (
        filtered.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
            <Package className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-800">Nenhum produto encontrado</p>
            <p className="mt-1 text-xs text-slate-500">
              Registe os seus artigos com preço de compra e venda para controlar margens e stock automaticamente.
            </p>
            <button
              type="button"
              onClick={openNewModal}
              className="mt-4 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              Adicionar Primeiro Produto
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[720px]">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 bg-slate-50">
                  <th className="py-3 px-4">Produto</th>
                  <th className="py-3 px-4">Compra</th>
                  <th className="py-3 px-4">Venda</th>
                  <th className="py-3 px-4">Lucro / Margem</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((p) => {
                  const unitProfit = p.salePrice - p.costPrice;
                  const margin = p.salePrice > 0 ? (unitProfit / p.salePrice) * 100 : 0;
                  const isLow = p.quantity <= (p.lowStockThreshold ?? 5);

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">{p.name}</p>
                            <p className="text-xs text-slate-500">
                              {p.category || 'Geral'} {p.sku ? `· SKU ${p.sku}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600">
                        {formatMoney(p.costPrice, currency)}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs font-bold text-slate-900">
                        {formatMoney(p.salePrice, currency)}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs">
                        <span className={unitProfit >= 0 ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                          {formatMoney(unitProfit, currency)}
                        </span>
                        <span className="text-slate-400"> · {margin.toFixed(0)}%</span>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs">
                        <span className={isLow ? 'text-amber-700 font-bold inline-flex items-center gap-1' : 'text-slate-800'}>
                          {isLow && <AlertTriangle className="w-3.5 h-3.5" />}
                          {p.quantity} un.
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {p.status === 'available'
                          ? 'Disponível'
                          : p.status === 'out_of_stock'
                            ? 'Esgotado'
                            : 'Arquivado'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === p.id ? (
                          <span className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleDelete(p)}
                              className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded border border-slate-300 text-slate-600 text-[11px] font-semibold hover:bg-slate-100"
                            >
                              Cancelar
                            </button>
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50"
                              title="Editar"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 ml-1"
                              title="Eliminar"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {data.productHistory.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">Sem alterações registadas ainda.</p>
          ) : (
            data.productHistory.map((h) => (
              <div key={h.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">{h.productName || h.productId}</p>
                  <p className="text-slate-500">
                    {h.action} {h.note ? `· ${h.note}` : ''}
                  </p>
                </div>
                <span className="font-mono-tabular text-slate-700">
                  {h.previousQty ?? 0} → {h.newQty ?? 0} un.
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Modal Add / Edit Product */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Editar Produto' : 'Novo Produto'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nome do Produto</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Categoria</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Descrição</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Preço Compra</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Preço Venda</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Quantidade</label>
                  <input
                    type="number"
                    min="0"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Alerta Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-slate-600">
                  Lucro unitário estimado:{' '}
                  <strong className="font-mono-tabular text-emerald-700">
                    {formatMoney(previewUnitProfit, currency)}
                  </strong>
                </span>
                <span className="font-mono-tabular text-slate-600">Margem: {previewMargin.toFixed(1)}%</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SKU (Opcional)</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Estado</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as Product['status'])}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="available">Disponível</option>
                    <option value="out_of_stock">Esgotado</option>
                    <option value="archived">Arquivado</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Fotografia do Produto</label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... ou envie ficheiro"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-100">
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? 'A enviar...' : 'Enviar Foto'}
                    <input type="file" accept="image/*" onChange={(e) => void handleImageUpload(e)} className="hidden" />
                  </label>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showInStore}
                  onChange={(e) => setShowInStore(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600"
                />
                Mostrar este produto na Minha Loja Online pública (apenas preço de venda e foto)
              </label>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saving ? 'A guardar...' : 'Guardar Produto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
