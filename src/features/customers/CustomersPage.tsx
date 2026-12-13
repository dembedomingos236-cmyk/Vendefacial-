import React, { useEffect, useState } from 'react';
import { Edit2, MessageCircle, Plus, Trash2, Users, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { BusinessDataset } from '../../hooks/useBusinessData';
import { formatMoney, getCountryByCode, normalizePhoneForWhatsApp } from '../../lib/countries';
import { deleteCustomer, saveCustomer } from '../../services/firestoreService';
import type { Customer } from '../../types';

interface CustomersPageProps {
  data: BusinessDataset;
}

export const CustomersPage: React.FC<CustomersPageProps> = ({ data }) => {
  const { firebaseUser, activeBusiness } = useAuth();
  const currency = activeBusiness?.currency || 'AOA';
  const dialPrefix = getCountryByCode(activeBusiness?.country).dialPrefix;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferences, setPreferences] = useState('');
  const [notes, setNotes] = useState('');
  const [consentWhatsApp, setConsentWhatsApp] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setModalOpen(false);
    setEditing(null);
    setConfirmDeleteId(null);
    setError('');
  }, [activeBusiness?.id]);

  const openModal = (cust?: Customer) => {
    setError('');
    setEditing(cust ?? null);
    setName(cust?.name || '');
    setPhone(cust?.phone || '');
    setEmail(cust?.email || '');
    setPreferences(cust?.preferences || '');
    setNotes(cust?.notes || '');
    setConsentWhatsApp(cust?.consentWhatsApp ?? true);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !activeBusiness) return;
    setSaving(true);
    setError('');
    try {
      await saveCustomer(firebaseUser.uid, activeBusiness.id, {
        id: editing?.id,
        name,
        phone,
        email,
        preferences,
        notes,
        consentWhatsApp,
      });
      setModalOpen(false);
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar cliente.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustomer = async (customerId: string) => {
    setError('');
    try {
      await deleteCustomer(customerId);
      setConfirmDeleteId(null);
      await data.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao eliminar cliente.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Clientes (CRM)</h1>
          <p className="text-sm text-slate-500">
            Histórico de compras, preferências e contacto pelo WhatsApp mediante consentimento.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
        >
          <Plus className="w-4 h-4" />
          Registar Cliente
        </button>
      </div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">{error}</div>}

      {data.customers.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
          <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-800">Sem clientes registados</p>
          <p className="mt-1 text-xs text-slate-500">
            Guarde os contactos dos seus clientes frequentes para acompanhar encomendas e enviar novidades com
            consentimento.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.customers.map((c) => {
            const waNumber = normalizePhoneForWhatsApp(c.phone, dialPrefix);
            const waLink = `https://wa.me/${waNumber}?text=${encodeURIComponent(
              `Olá ${c.name}, obrigado pela preferência na ${activeBusiness?.name || 'nossa loja'}!`
            )}`;

            return (
              <div key={c.id} className="rounded-xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{c.name}</h3>
                      <p className="text-xs font-mono-tabular text-slate-600 mt-0.5">{c.phone}</p>
                      {c.email && <p className="text-xs text-slate-500">{c.email}</p>}
                    </div>
                    <div className="flex items-center gap-1">
                      {confirmDeleteId === c.id ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteCustomer(c.id)}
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
                            onClick={() => openModal(c)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50"
                            title="Editar"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(c.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Eliminar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {c.preferences && (
                    <p className="mt-3 text-xs text-slate-600">
                      <span className="font-semibold">Preferências:</span> {c.preferences}
                    </p>
                  )}
                  {c.notes && <p className="mt-1 text-xs text-slate-500">{c.notes}</p>}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="text-xs">
                    <span className="text-slate-500">{c.totalPurchases || 0} compras · </span>
                    <span className="font-mono-tabular font-bold text-slate-900">
                      {formatMoney(c.totalSpent || 0, currency)}
                    </span>
                  </div>

                  {c.consentWhatsApp && waNumber ? (
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                  ) : (
                    <span className="text-[11px] text-slate-400">Sem consentimento WhatsApp</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editing ? 'Editar Cliente' : 'Novo Cliente'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nome</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Contacto / WhatsApp</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={`${dialPrefix} 923 000 000`}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email (Opcional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Preferências</label>
                <input
                  type="text"
                  value={preferences}
                  onChange={(e) => setPreferences(e.target.value)}
                  placeholder="Ex: Tamanhos M, entregas ao sábado"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Observações</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentWhatsApp}
                  onChange={(e) => setConsentWhatsApp(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600"
                />
                <span>O cliente autorizou contacto comercial por WhatsApp (privacidade e consentimento).</span>
              </label>
              <div className="pt-3 flex justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  {saving ? 'A guardar...' : 'Guardar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
