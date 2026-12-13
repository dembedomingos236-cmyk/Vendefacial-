import React, { useState } from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../contexts/AuthContext';
import { AFRICAN_COUNTRIES, BUSINESS_CATEGORIES, getCountryByCode } from '../lib/countries';
import { acceptTeamInvitation, completeUserOnboarding } from '../services/firestoreService';
import type { AppRoute, LanguageCode } from '../types';

interface OnboardingPageProps {
  onNavigate: (route: AppRoute) => void;
}

export const OnboardingPage: React.FC<OnboardingPageProps> = ({ onNavigate }) => {
  const { firebaseUser, profile, pendingInvitations, refreshWorkspace } = useAuth();
  const [name, setName] = useState(profile?.name || firebaseUser?.displayName || '');
  const [country, setCountry] = useState(profile?.country || 'AO');
  const [city, setCity] = useState(profile?.city || '');
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState(BUSINESS_CATEGORIES[0].id);
  const [currency, setCurrency] = useState('AOA');
  const [language, setLanguage] = useState<LanguageCode>('pt');
  const [phone, setPhone] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCountryChange = (code: string) => {
    setCountry(code);
    const cfg = getCountryByCode(code);
    setCurrency(cfg.currency);
    setLanguage(cfg.defaultLanguage);
  };

  const handleAcceptInvite = async (idx: number) => {
    if (!firebaseUser) return;
    setLoading(true);
    setError('');
    try {
      await acceptTeamInvitation(
        pendingInvitations[idx],
        firebaseUser.uid,
        name || firebaseUser.displayName || 'Membro da Equipa'
      );
      await refreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao aceitar convite.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!consentAccepted) {
      setError('É necessário aceitar a Política de Privacidade e os Termos de Utilização.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await completeUserOnboarding(firebaseUser.uid, {
        name,
        country,
        city,
        businessName,
        category,
        currency,
        language,
        phone,
        consentAccepted,
      });
      await refreshWorkspace();
      onNavigate('dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível guardar o perfil comercial.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <BrandLogo />
          <span className="text-xs font-medium text-slate-500">{firebaseUser?.email}</span>
        </div>

        {/* Pending RBAC Invitation Banner if applicable */}
        {pendingInvitations.length > 0 && (
          <div className="mb-6 rounded-2xl border border-emerald-300 bg-emerald-50 p-5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="flex-1">
                <h2 className="text-sm font-bold text-emerald-950">Convite Administrativo Pendente</h2>
                <p className="mt-1 text-xs text-emerald-800">
                  Foi convidado para integrar a equipa do VENDEFÁCIL AI com a função{' '}
                  <strong>{pendingInvitations[0].role}</strong>.
                </p>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleAcceptInvite(0)}
                  className="mt-3 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                >
                  Aceitar Convite de Equipa
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
          <h1 className="font-display text-2xl font-bold text-slate-900">Configure o seu primeiro negócio</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Estes dados definem a moeda local, os métodos de pagamento disponíveis e a sua loja online inicial.
          </p>

          {error && (
            <div className="mt-4 rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">{error}</div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Seu Nome</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nome do Negócio</label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Ex: Boutique Kilamba"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">País</label>
                <select
                  value={country}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {AFRICAN_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.namePt} ({c.currencySymbol})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Cidade / Província</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ex: Luanda"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Categoria Comercial</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {BUSINESS_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.pt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Moeda</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="pt">Português</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contacto WhatsApp Comercial (para loja online)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={`${getCountryByCode(country).dialPrefix} 923 000 000`}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <input
                id="onboarding-consent"
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 cursor-pointer"
              />
              <span className="text-xs text-slate-600 leading-relaxed">
                <label htmlFor="onboarding-consent" className="cursor-pointer">
                  Li e aceito a{' '}
                </label>
                <button
                  type="button"
                  onClick={() => onNavigate('privacy')}
                  className="text-emerald-700 font-semibold underline"
                >
                  Política de Privacidade
                </button>{' '}
                e os{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('terms')}
                  className="text-emerald-700 font-semibold underline"
                >
                  Termos de Utilização
                </button>{' '}
                <label htmlFor="onboarding-consent" className="cursor-pointer">
                  do VENDEFÁCIL AI, incluindo a proteção dos dados dos meus clientes.
                </label>
              </span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              {loading ? 'A configurar workspace...' : 'Concluir e Abrir Dashboard'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
