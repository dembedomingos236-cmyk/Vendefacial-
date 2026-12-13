import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Flag, MapPin, MessageCircle, Minus, Package, Plus, Search, ShoppingBag, Store as StoreIcon, Trash2, X } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { formatMoney, normalizePhoneForWhatsApp } from '../lib/countries';
import { getPublicStoreBySlug, submitAbuseReport, submitStorefrontOrder } from '../services/firestoreService';
import type { Store, StoreCatalogItem } from '../types';

interface PublicStorePageProps {
  slug: string;
  onExit: () => void;
}

const DEFAULT_COVER = '/src/assets/images/showcase_storefront_cover_1797131446413.jpg';

export const PublicStorePage: React.FC<PublicStorePageProps> = ({ slug, onExit }) => {
  const [loading, setLoading] = useState(true);
  const [store, setStore] = useState<Store | null>(null);
  const [catalog, setCatalog] = useState<StoreCatalogItem[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('Todas');
  const [cart, setCart] = useState<Array<{ item: StoreCatalogItem; qty: number }>>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [orderDoneUrl, setOrderDoneUrl] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportError, setReportError] = useState('');
  const [reportSent, setReportSent] = useState(false);

  useEffect(() => {
    setLoading(true);
    getPublicStoreBySlug(slug)
      .then((res) => {
        if (res) {
          setStore(res.store);
          setCatalog(res.catalog);
        } else {
          setStore(null);
          setCatalog([]);
        }
      })
      .catch(() => {
        setStore(null);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const categories = useMemo(() => {
    const set = new Set<string>(['Todas']);
    for (const c of catalog) {
      if (c.category) set.add(c.category);
    }
    return Array.from(set);
  }, [catalog]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return catalog.filter((item) => {
      if (selectedCat !== 'Todas' && item.category !== selectedCat) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || (item.description || '').toLowerCase().includes(q);
    });
  }, [catalog, search, selectedCat]);

  const addToCart = (item: StoreCatalogItem) => {
    if (!item.inStock) return;
    setCart((prev) => {
      const found = prev.find((c) => c.item.id === item.id);
      if (found) {
        return prev.map((c) => (c.item.id === item.id ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { item, qty: 1 }];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.item.id === productId ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const cartTotal = cart.reduce((s, c) => s + c.item.salePrice * c.qty, 0);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || cart.length === 0) return;
    setSubmitting(true);
    setOrderError('');
    try {
      await submitStorefrontOrder({
        store,
        customerName,
        customerPhone,
        items: cart.map((c) => ({
          productId: c.item.id,
          name: c.item.name,
          quantity: c.qty,
          unitPrice: c.item.salePrice,
        })),
        notes,
      });

      const waNum = normalizePhoneForWhatsApp(store.whatsapp);
      const summaryLines = cart
        .map((c) => `- ${c.qty}x ${c.item.name} (${formatMoney(c.item.salePrice * c.qty, store.currency)})`)
        .join('\n');
      const waText = `Olá ${store.name}, acabei de fazer uma encomenda:\n${summaryLines}\nTotal: ${formatMoney(
        cartTotal,
        store.currency
      )}\nCliente: ${customerName} (${customerPhone})${notes ? `\nObs: ${notes}` : ''}`;
      setOrderDoneUrl(`https://wa.me/${waNum}?text=${encodeURIComponent(waText)}`);
      setCart([]);
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Não foi possível registar a encomenda. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;
    if (reportReason.trim().length < 4) {
      setReportError('Descreva o motivo com pelo menos 4 caracteres.');
      return;
    }
    setReportError('');
    try {
      await submitAbuseReport({
        targetType: 'store',
        targetId: store.id,
        reason: reportReason,
      });
      setReportSent(true);
      setReportReason('');
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Erro ao enviar denúncia.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm font-medium text-slate-600">A carregar loja online...</p>
      </div>
    );
  }

  if (!store) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <StoreIcon className="w-12 h-12 text-slate-300 mb-3" />
        <h1 className="font-display text-xl font-bold text-slate-900">Loja não encontrada ou indisponível</h1>
        <p className="mt-1 text-sm text-slate-500 max-w-md">
          Verifique o endereço ou confirme com o comerciante se a loja pública está ativa.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao VENDEFÁCIL AI
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          VENDEFÁCIL AI
        </button>

        <span className="font-display font-bold text-sm truncate max-w-[180px]">{store.name}</span>

        <button
          type="button"
          onClick={() => setCheckoutOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          Cesto ({cart.reduce((s, c) => s + c.qty, 0)})
        </button>
      </header>

      {/* Storefront Cover & Identity */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="h-44 sm:h-56 bg-slate-200 relative">
            <img
              src={store.coverUrl || DEFAULT_COVER}
              alt={store.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              {store.logoUrl ? (
                <img
                  src={store.logoUrl}
                  alt={store.name}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <StoreIcon className="w-7 h-7" />
                </div>
              )}
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">{store.name}</h1>
                {store.location && (
                  <p className="text-xs text-slate-500 inline-flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5" />
                    {store.location}
                  </p>
                )}
                {store.description && <p className="mt-2 text-sm text-slate-600 max-w-2xl">{store.description}</p>}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`https://wa.me/${normalizePhoneForWhatsApp(store.whatsapp)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                <MessageCircle className="w-4 h-4" />
                Falar no WhatsApp
              </a>
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-500 hover:text-slate-800"
              >
                <Flag className="w-3.5 h-3.5" />
                Denunciar
              </button>
            </div>
          </div>
        </div>

        {/* Search & Categories */}
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setSelectedCat(c)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  selectedCat === c
                    ? 'bg-[#0F2942] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar produtos..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
            />
          </div>
        </div>

        {/* Public Catalog Grid */}
        {filtered.length === 0 ? (
          <div className="mt-8 rounded-2xl bg-white border border-slate-200 p-10 text-center">
            <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">Nenhum produto disponível no catálogo</p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((item) => (
              <div key={item.id} className="rounded-xl bg-white border border-slate-200 overflow-hidden flex flex-col">
                <div className="h-48 bg-slate-100">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-300">
                      <Package className="w-10 h-10" />
                    </div>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-[11px] text-slate-500">
                      {item.category || 'Produto'} · {item.inStock ? 'Em stock' : 'Indisponível'}
                    </p>
                    <h3 className="mt-1 text-base font-bold text-slate-900">{item.name}</h3>
                    {item.description && (
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">{item.description}</p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="font-mono-tabular text-base font-bold text-emerald-700">
                      {formatMoney(item.salePrice, store.currency)}
                    </span>
                    <button
                      type="button"
                      disabled={!item.inStock}
                      onClick={() => addToCart(item)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Adicionar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer Attribution */}
      <div className="mt-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
        <span>Loja hospedada com</span>
        <BrandLogo size="sm" />
      </div>

      {/* Checkout Drawer / Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-slate-900">Finalizar Encomenda</h2>
              <button
                type="button"
                onClick={() => {
                  setCheckoutOpen(false);
                  setOrderDoneUrl('');
                }}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {orderDoneUrl ? (
              <div className="py-6 text-center space-y-4">
                <p className="text-sm font-bold text-emerald-800">Encomenda registada com sucesso!</p>
                <p className="text-xs text-slate-600">
                  Clique abaixo para enviar os detalhes diretamente para o WhatsApp da loja {store.name}.
                </p>
                <a
                  href={orderDoneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
                >
                  <MessageCircle className="w-4 h-4" />
                  Confirmar Pedido no WhatsApp
                </a>
              </div>
            ) : cart.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">O seu cesto está vazio.</p>
            ) : (
              <form onSubmit={(e) => void handlePlaceOrder(e)} className="mt-4 space-y-4">
                {orderError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">{orderError}</p>
                )}
                <div className="divide-y divide-slate-100 text-xs">
                  {cart.map((c) => (
                    <div key={c.item.id} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900 truncate">{c.item.name}</p>
                        <p className="font-mono-tabular text-slate-500">
                          {formatMoney(c.item.salePrice * c.qty, store.currency)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateCartQty(c.item.id, -1)}
                          className="w-6 h-6 rounded border border-slate-200 flex items-center justify-center"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-mono-tabular w-5 text-center font-semibold">{c.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(c.item.id, 1)}
                          className="w-6 h-6 rounded border border-slate-200 flex items-center justify-center"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateCartQty(c.item.id, -c.qty)}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="pt-2 flex justify-between font-bold text-sm">
                    <span>Total</span>
                    <span className="font-mono-tabular text-emerald-700">
                      {formatMoney(cartTotal, store.currency)}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Seu Nome</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Seu Telefone / WhatsApp</label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Morada / Observações</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
                >
                  {submitting ? 'A enviar...' : 'Enviar Encomenda'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Report Store Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">Denunciar Loja</h3>
              <button
                type="button"
                onClick={() => {
                  setReportOpen(false);
                  setReportSent(false);
                }}
              >
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            {reportSent ? (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                Denúncia enviada à equipa de moderação do VENDEFÁCIL AI. Obrigado.
              </p>
            ) : (
              <form onSubmit={(e) => void handleReport(e)} className="space-y-3">
                {reportError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">{reportError}</p>
                )}
                <textarea
                  rows={3}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Descreva o motivo da denúncia..."
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-[#0F2942] text-white text-xs font-semibold"
                >
                  Submeter Denúncia
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
