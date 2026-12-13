import React, { useEffect, useState } from 'react';
import { Building2, Download, Plus, Shield, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { BusinessDataset } from '../../hooks/useBusinessData';
import { AFRICAN_COUNTRIES, BUSINESS_CATEGORIES, getCountryByCode } from '../../lib/countries';
import { createBusiness, updateBusinessDetails, updateUserProfile } from '../../services/firestoreService';
import type { AppRoute, LanguageCode } from '../../types';

interface SettingsPageProps {
  data: BusinessDataset;
  onNavigate: (route: AppRoute) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ data, onNavigate }) => {
  const { firebaseUser, profile, activeBusiness, businesses, planConfigs, refreshWorkspace, switchBusiness, logout } = useAuth();
  const planCfg = planConfigs[profile?.plan || 'FREE'];

  const [name, setName] = useState(profile?.name || '');
  const [country, setCountry] = useState(profile?.country || 'AO');
  const [city, setCity] = useState(profile?.city || '');
  const [currency, setCurrency] = useState(profile?.currency || 'AOA');
  const [language, setLanguage] = useState<LanguageCode>((profile?.language as LanguageCode) || 'pt');
  const [savingProfile, setSavingProfile] = useState(false);

  // Active business edit form
  const [editBizName, setEditBizName] = useState(activeBusiness?.name || '');
  const [editBizCategory, setEditBizCategory] = useState(activeBusiness?.category || BUSINESS_CATEGORIES[0].id);
  const [editBizCity, setEditBizCity] = useState(activeBusiness?.city || '');
  const [editBizPhone, setEditBizPhone] = useState(activeBusiness?.phone || '');
  const [savingBiz, setSavingBiz] = useState(false);

  // New business form
  const [bizName, setBizName] = useState('');
  const [bizCategory, setBizCategory] = useState(BUSINESS_CATEGORIES[0].id);
  const [bizPhone, setBizPhone] = useState('');
  const [creatingBiz, setCreatingBiz] = useState(false);

  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setCountry(profile.country || 'AO');
      setCity(profile.city || '');
      setCurrency(profile.currency || 'AOA');
      setLanguage((profile.language as LanguageCode) || 'pt');
    }
  }, [profile]);

  useEffect(() => {
    if (activeBusiness) {
      setEditBizName(activeBusiness.name || '');
      setEditBizCategory(activeBusiness.category || BUSINESS_CATEGORIES[0].id);
      setEditBizCity(activeBusiness.city || '');
      setEditBizPhone(activeBusiness.phone || '');
    }
  }, [activeBusiness]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSavingProfile(true);
    setError('');
    setSuccess('');
    try {
      await updateUserProfile(firebaseUser.uid, {
        name,
        country,
        city,
        currency,
        language,
      });
      await refreshWorkspace();
      setSuccess('Perfil atualizado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar perfil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (businesses.length >= planCfg.maxBusinesses) {
      setError(
        `O Plano ${planCfg.name} permite até ${planCfg.maxBusinesses} negócio(s). Atualize o plano para adicionar mais.`
      );
      return;
    }
    setCreatingBiz(true);
    setError('');
    setSuccess('');
    try {
      const created = await createBusiness(firebaseUser.uid, {
        name: bizName,
        category: bizCategory,
        country,
        city,
        currency,
        language,
        phone: bizPhone,
      });
      await switchBusiness(created.id);
      await refreshWorkspace();
      setBizName('');
      setBizPhone('');
      setSuccess(`Negócio "${created.name}" criado e selecionado.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar negócio.');
    } finally {
      setCreatingBiz(false);
    }
  };

  const handleExportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      businesses,
      products: data.products,
      sales: data.sales,
      expenses: data.expenses,
      customers: data.customers,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vendefacil_dados_${firebaseUser?.uid || 'conta'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveActiveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness) return;
    setSavingBiz(true);
    setError('');
    setSuccess('');
    try {
      await updateBusinessDetails(activeBusiness.id, {
        name: editBizName.trim(),
        category: editBizCategory,
        city: editBizCity.trim(),
        phone: editBizPhone.trim(),
      });
      await refreshWorkspace();
      setSuccess('Dados do negócio ativo atualizados.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar negócio.');
    } finally {
      setSavingBiz(false);
    }
  };

  const handleDeleteAccountRequest = async () => {
    if (!firebaseUser) return;
    setDeletingAccount(true);
    setError('');
    try {
      await updateUserProfile(firebaseUser.uid, { status: 'deleted_requested' });
      await logout();
      onNavigate('landing');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao solicitar eliminação de conta.');
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Definições, Multi-Negócio e Privacidade</h1>
        <p className="text-sm text-slate-500">
          Gerencie o seu perfil, adicione negócios conforme o plano e controle os seus dados pessoais.
        </p>
      </div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">{error}</div>}
      {success && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">{success}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile Form */}
        <form onSubmit={(e) => void handleSaveProfile(e)} className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Perfil e Preferências Regionais</h2>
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">País</label>
              <select
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  const cfg = getCountryByCode(e.target.value);
                  setCurrency(cfg.currency);
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {AFRICAN_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.namePt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cidade</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Moeda Padrão</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {AFRICAN_COUNTRIES.map((c) => (
                  <option key={c.currency} value={c.currency}>
                    {c.currency} ({c.currencySymbol})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Idioma</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="pt">Português</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
          >
            {savingProfile ? 'A guardar...' : 'Guardar Perfil'}
          </button>
        </form>

        {/* Multi-Business & Privacy */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-600" />
                Os Meus Negócios ({businesses.length}/{planCfg.maxBusinesses})
              </h2>
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              {businesses.map((b) => {
                const isActive = activeBusiness?.id === b.id;
                return (
                  <div key={b.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900 inline-flex items-center gap-2">
                        {b.name}
                        {isActive && (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                            Ativo
                          </span>
                        )}
                      </p>
                      <p className="text-slate-500">
                        {b.country} · {b.currency} {b.city ? `· ${b.city}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isActive}
                      onClick={() => void switchBusiness(b.id)}
                      className={`px-3 py-1 rounded-lg border font-semibold ${
                        isActive
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 cursor-default'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {isActive ? 'Selecionado' : 'Selecionar'}
                    </button>
                  </div>
                );
              })}
            </div>

            {activeBusiness && (
              <form onSubmit={(e) => void handleSaveActiveBusiness(e)} className="pt-3 border-t border-slate-100 space-y-2.5">
                <p className="text-xs font-bold text-slate-700">Editar Negócio Ativo</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={editBizName}
                    onChange={(e) => setEditBizName(e.target.value)}
                    placeholder="Nome do negócio"
                    required
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <select
                    value={editBizCategory}
                    onChange={(e) => setEditBizCategory(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                  >
                    {BUSINESS_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.pt}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={editBizCity}
                    onChange={(e) => setEditBizCity(e.target.value)}
                    placeholder="Cidade"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="tel"
                    value={editBizPhone}
                    onChange={(e) => setEditBizPhone(e.target.value)}
                    placeholder="WhatsApp / Telefone"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingBiz}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60"
                >
                  {savingBiz ? 'A guardar...' : 'Guardar Dados do Negócio'}
                </button>
              </form>
            )}

            <form onSubmit={(e) => void handleAddBusiness(e)} className="pt-3 border-t border-slate-100 space-y-3">
              <p className="text-xs font-bold text-slate-700">Criar Novo Negócio</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  placeholder="Nome do novo negócio"
                  required
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <select
                  value={bizCategory}
                  onChange={(e) => setBizCategory(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                >
                  {BUSINESS_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.pt}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="tel"
                  value={bizPhone}
                  onChange={(e) => setBizPhone(e.target.value)}
                  placeholder="WhatsApp (opcional)"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={creatingBiz}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-[#0F2942] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-600" />
              Privacidade e Dados Pessoais
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportData}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar Dados (JSON)
              </button>
              <button
                type="button"
                onClick={() => onNavigate('privacy')}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Política de Privacidade
              </button>
              <button
                type="button"
                onClick={() => onNavigate('terms')}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Termos de Utilização
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100">
              {!confirmDeleteAccount ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAccount(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Solicitar Eliminação de Conta e Dados
                </button>
              ) : (
                <div className="rounded-lg bg-red-50 border border-red-200 p-3 space-y-2 text-xs">
                  <p className="font-semibold text-red-800">
                    Tem a certeza? A sua conta será marcada para eliminação e a sessão será encerrada de imediato.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={deletingAccount}
                      onClick={() => void handleDeleteAccountRequest()}
                      className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-60"
                    >
                      {deletingAccount ? 'A processar...' : 'Confirmar Eliminação'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAccount(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
