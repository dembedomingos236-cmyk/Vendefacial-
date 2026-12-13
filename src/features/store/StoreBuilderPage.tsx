import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Globe, MessageCircle, ShoppingBag, Store as StoreIcon, Upload } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { BusinessDataset } from '../../hooks/useBusinessData';
import { formatMoney, getCountryByCode, normalizePhoneForWhatsApp } from '../../lib/countries';
import {
  createStoreForBusiness,
  saveStoreSettings,
  updateOrderStatus,
  uploadMerchantImage,
} from '../../services/firestoreService';
import type { AppRoute, Order } from '../../types';

interface StoreBuilderPageProps {
  data: BusinessDataset;
  onNavigate: (route: AppRoute, storeSlug?: string) => void;
}

export const StoreBuilderPage: React.FC<StoreBuilderPageProps> = ({ data, onNavigate }) => {
  const { firebaseUser, activeBusiness } = useAuth();
  const currency = activeBusiness?.currency || 'AOA';

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [isPublished, setIsPublished] = useState(false);

  const [saving, setSaving] = useState(false);
  const [initializingStore, setInitializingStore] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const dialPrefix = getCountryByCode(activeBusiness?.country).dialPrefix;

  useEffect(() => {
    setError('');
    setSuccess('');
    if (data.store) {
      setName(data.store.name);
      setSlug(data.store.slug);
      setDescription(data.store.description || '');
      setWhatsapp(data.store.whatsapp);
      setEmail(data.store.email || '');
      setLocation(data.store.location || '');
      setLogoUrl(data.store.logoUrl || '');
      setCoverUrl(data.store.coverUrl || '');
      setIsPublished(data.store.isPublished);
    } else {
      setName('');
      setSlug('');
      setDescription('');
      setWhatsapp('');
      setEmail('');
      setLocation('');
      setLogoUrl('');
      setCoverUrl('');
      setIsPublished(false);
    }
  }, [data.store, activeBusiness?.id]);

  const publicUrl = `${window.location.origin}/#/loja/${slug}`;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'logo' | 'cover') => {
    const file = e.target.files?.[0];
    if (!file || !firebaseUser) return;
    setError('');
    try {
      const url = await uploadMerchantImage(file, firebaseUser.uid, 'public');
      if (target === 'logo') setLogoUrl(url);
      else setCoverUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar imagem. Pode colar um URL público.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data.store) return;
    const cleanSlug = slug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (cleanSlug.length < 2) {
      setError('O link personalizado deve ter pelo menos 2 caracteres (letras, números ou hífen).');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await saveStoreSettings(data.store.id, {
        name: name.trim(),
        slug: cleanSlug,
        description: description.trim(),
        whatsapp: whatsapp.trim(),
        email: email.trim(),
        location: location.trim(),
        currency,
        logoUrl: logoUrl.trim(),
        coverUrl: coverUrl.trim(),
        isPublished,
      });
      setSlug(cleanSlug);
      setSuccess('Definições da loja online guardadas com sucesso.');
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar loja.');
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Não foi possível copiar o link automaticamente. Copie o endereço exibido abaixo.');
    }
  };

  const handleInitializeStore = async () => {
    if (!firebaseUser || !activeBusiness) return;
    setInitializingStore(true);
    setError('');
    try {
      await createStoreForBusiness(firebaseUser.uid, activeBusiness);
      await data.reload();
      setSuccess('Loja online inicializada para este negócio.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao inicializar loja online.');
    } finally {
      setInitializingStore(false);
    }
  };

  const handleOrderStatusChange = async (orderId: string, nextStatus: Order['status']) => {
    setError('');
    try {
      await updateOrderStatus(orderId, nextStatus);
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar estado da encomenda.');
    }
  };

  const storeProductsCount = data.products.filter((p) => p.showInStore !== false && p.status !== 'archived').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Minha Loja Online</h1>
          <p className="text-sm text-slate-500">
            Página pública personalizada para os seus clientes consultarem o catálogo e encomendarem pelo WhatsApp.
          </p>
        </div>

        {data.store && isPublished && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void copyLink()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              Copiar Link
            </button>
            <button
              type="button"
              onClick={() => onNavigate('public-store', slug)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F2942] text-white text-xs font-semibold hover:bg-slate-800"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Abrir Loja Pública
            </button>
          </div>
        )}
      </div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">{error}</div>}
      {success && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">{success}</div>
      )}

      {!data.store && activeBusiness && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <div>
            <p className="font-bold">Loja online ainda não inicializada para {activeBusiness.name}</p>
            <p className="mt-0.5">Inicialize a montra pública para configurar o link e sincronizar o catálogo.</p>
          </div>
          <button
            type="button"
            disabled={initializingStore}
            onClick={() => void handleInitializeStore()}
            className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
          >
            {initializingStore ? 'A inicializar...' : 'Inicializar Loja Online'}
          </button>
        </div>
      )}

      {data.store && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            isPublished
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-slate-100 border-slate-200 text-slate-700'
          }`}
        >
          {isPublished ? (
            <>
              <span className="truncate">
                <strong>Loja publicada:</strong>{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('public-store', slug)}
                  className="underline font-mono-tabular"
                >
                  {publicUrl}
                </button>
              </span>
              <span className="text-[11px] font-semibold">Visível no diretório e link direto</span>
            </>
          ) : (
            <span>
              <strong>Modo Rascunho:</strong> a sua loja ainda não está visível ao público. Ative{' '}
              <strong>Loja Pública Ativa</strong> e guarde para publicar.
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={(e) => void handleSave(e)} className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <StoreIcon className="w-4 h-4 text-emerald-600" />
              Configuração da Montra Pública
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              Loja Pública Ativa
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nome da Loja</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Link Personalizado (Slug)</label>
              <div className="flex items-center rounded-lg border border-slate-300 overflow-hidden">
                <span className="px-2.5 py-2 bg-slate-100 text-xs text-slate-500 border-r border-slate-300">/loja/</span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  required
                  className="flex-1 px-2.5 py-2 text-sm focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Descrição da Loja</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Apresente os seus produtos, horários de atendimento e política de entregas..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp para Encomendas</label>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Público (Opcional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Localização</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ex: Talatona, Luanda"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Logótipo (URL ou Upload)</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <label className="px-2.5 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <input type="file" accept="image/*" onChange={(e) => void handleUpload(e, 'logo')} className="hidden" />
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Imagem de Capa (URL ou Upload)</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <label className="px-2.5 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <input type="file" accept="image/*" onChange={(e) => void handleUpload(e, 'cover')} className="hidden" />
                </label>
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-emerald-600" />
              {storeProductsCount} produtos sincronizados para o catálogo público (sem preços de custo).
            </span>
          </div>

          <button
            type="submit"
            disabled={saving || !data.store}
            className="px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
          >
            {saving ? 'A guardar...' : 'Guardar Alterações da Loja'}
          </button>
        </form>

        {/* Incoming Orders from Storefront */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-bold text-slate-900 mb-3">
            Encomendas Recebidas ({data.orders.length})
          </h2>
          {data.orders.length === 0 ? (
            <div className="py-10 text-center">
              <ShoppingBag className="w-9 h-9 text-slate-300 mx-auto mb-2" />
              <p className="text-xs text-slate-500">
                Quando clientes enviarem pedidos pela sua loja online, aparecerão aqui para confirmação.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 space-y-2">
              {data.orders.map((ord) => (
                <div key={ord.id} className="pt-3 first:pt-0 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{ord.customerName}</span>
                    <span className="font-mono-tabular font-bold text-emerald-700">
                      {formatMoney(ord.total, currency)}
                    </span>
                  </div>
                  <p className="text-slate-600">
                    {ord.customerPhone} · {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                  </p>
                  {ord.notes && <p className="text-slate-500 italic">Nota: {ord.notes}</p>}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400">Origem: {ord.source}</span>
                      {ord.customerPhone && (
                        <a
                          href={`https://wa.me/${normalizePhoneForWhatsApp(ord.customerPhone, dialPrefix)}?text=${encodeURIComponent(
                            `Olá ${ord.customerName}, sobre a sua encomenda na ${name || activeBusiness?.name || 'nossa loja'} (${formatMoney(ord.total, currency)}).`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                        >
                          <MessageCircle className="w-3 h-3" />
                          WhatsApp
                        </a>
                      )}
                    </div>
                    <select
                      value={ord.status}
                      disabled={ord.status === 'fulfilled' || ord.status === 'cancelled'}
                      onChange={(e) => {
                        void handleOrderStatusChange(ord.id, e.target.value as Order['status']);
                      }}
                      className="rounded border border-slate-200 px-2 py-1 text-[11px] bg-white"
                    >
                      <option value="pending">Pendente</option>
                      <option value="confirmed">Confirmada</option>
                      <option value="fulfilled">Entregue</option>
                      <option value="cancelled">Cancelada</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
