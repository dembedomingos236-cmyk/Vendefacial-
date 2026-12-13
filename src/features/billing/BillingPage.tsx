import React, { useEffect, useState } from 'react';
import { Check, Clock, CreditCard, Upload, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { formatMoney, getCountryByCode, isValidHttpsUrl } from '../../lib/countries';
import { AI_CREDIT_PACKS } from '../../lib/plans';
import { listUserPayments, submitManualPayment, uploadMerchantImage } from '../../services/firestoreService';
import type { Payment, PlanId } from '../../types';

export const BillingPage: React.FC = () => {
  const { firebaseUser, profile, activeBusiness, planConfigs } = useAuth();
  const countryCfg = getCountryByCode(activeBusiness?.country || profile?.country);

  const [payments, setPayments] = useState<Payment[]>([]);
  const [itemType, setItemType] = useState<Payment['itemType']>('plan');
  const [targetPlan, setTargetPlan] = useState<PlanId>('PRO');
  const [selectedPackId, setSelectedPackId] = useState(AI_CREDIT_PACKS[0].id);
  const [paymentMethod, setPaymentMethod] = useState(countryCfg.paymentMethods[1] || countryCfg.paymentMethods[0]);
  const [reference, setReference] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadPayments = async () => {
    if (!firebaseUser) return;
    try {
      const list = await listUserPayments(firebaseUser.uid);
      setPayments(list);
    } catch {
      setPayments([]);
    }
  };

  useEffect(() => {
    void loadPayments();
  }, [firebaseUser]);

  useEffect(() => {
    setPaymentMethod(countryCfg.paymentMethods[1] || countryCfg.paymentMethods[0]);
  }, [activeBusiness?.country, profile?.country]);

  const computedAmount =
    itemType === 'plan'
      ? planConfigs[targetPlan].monthlyPriceKz
      : itemType === 'ai_credits'
        ? AI_CREDIT_PACKS.find((p) => p.id === selectedPackId)?.priceKz ?? 1000
        : itemType === 'store_highlight'
          ? 3000
          : 15000;

  const creditsAmount =
    itemType === 'ai_credits'
      ? AI_CREDIT_PACKS.find((p) => p.id === selectedPackId)?.credits ?? 50
      : undefined;

  const handleUploadProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !firebaseUser) return;
    setUploading(true);
    setError('');
    try {
      const url = await uploadMerchantImage(file, firebaseUser.uid, 'receipts');
      setProofUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar comprovativo. Pode colar um link abaixo.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) return;
    if (computedAmount <= 0) {
      setError('Selecione um plano pago ou pacote de créditos.');
      return;
    }
    if (reference.trim().length < 2) {
      setError('Indique uma referência ou número de transação válido (mínimo 2 caracteres).');
      return;
    }
    if (proofUrl.trim() && !isValidHttpsUrl(proofUrl)) {
      setError('O link do comprovativo deve começar por https://.');
      return;
    }
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await submitManualPayment({
        ownerId: firebaseUser.uid,
        ownerEmail: profile.email,
        ownerName: profile.name,
        itemType,
        targetPlan: itemType === 'plan' ? targetPlan : undefined,
        creditsAmount,
        amount: computedAmount,
        currency: 'AOA',
        paymentMethod,
        reference,
        proofUrl,
      });
      setReference('');
      setProofUrl('');
      setSuccess(
        'Pagamento registado como PENDENTE. A equipa financeira validará a referência antes da ativação.'
      );
      await loadPayments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao submeter pagamento.');
    } finally {
      setSubmitting(false);
    }
  };

  const currentCfg = planConfigs[profile?.plan || 'FREE'];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Planos, Créditos AI e Pagamentos</h1>
        <p className="text-sm text-slate-500">
          {countryCfg.billingNoticePt}
        </p>
      </div>

      {/* Current Subscription Card */}
      <div className="rounded-xl bg-[#0F2942] text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-emerald-300 font-semibold">Subscrição Atual</p>
          <h2 className="mt-1 font-display text-2xl font-bold">Plano {currentCfg.name}</h2>
          <p className="mt-1 text-xs text-slate-300">
            Até {currentCfg.maxProducts} produtos · Até {currentCfg.maxBusinesses} negócios ·{' '}
            {currentCfg.hideSponsoredAds ? 'Sem anúncios patrocinados' : 'Com anúncios patrocinados'}
          </p>
        </div>
        <div className="bg-white/10 rounded-xl px-5 py-3 border border-white/15 text-right">
          <p className="text-xs text-slate-300">Saldo de Créditos AI</p>
          <p className="font-mono-tabular text-2xl font-bold text-emerald-300">{profile?.aiCredits ?? 0}</p>
        </div>
      </div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">{error}</div>}
      {success && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">{success}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Manual Payment Submission */}
        <form onSubmit={(e) => void handleSubmit(e)} className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <CreditCard className="w-4 h-4 text-emerald-600" />
            Registar Pagamento Manual
          </div>
          <p className="text-xs text-slate-500">
            Os pagamentos ficam em estado pendente até verificação administrativa (sem ativação automática não validada).
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo de Aquisição</label>
            <select
              value={itemType}
              onChange={(e) => setItemType(e.target.value as Payment['itemType'])}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="plan">Atualização de Plano (PRO / BUSINESS)</option>
              <option value="ai_credits">Compra de Créditos AI</option>
              <option value="store_highlight">Destaque de Loja na Plataforma (3.000 Kz)</option>
              <option value="enterprise_service">Serviço Empresarial Personalizado (15.000 Kz)</option>
            </select>
          </div>

          {itemType === 'plan' && (
            <div className="grid grid-cols-2 gap-3">
              {(['PRO', 'BUSINESS'] as const).map((pid) => (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setTargetPlan(pid)}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    targetPlan === pid
                      ? 'border-emerald-600 bg-emerald-50/60'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <p className="text-sm font-bold text-slate-900">Plano {pid}</p>
                  <p className="font-mono-tabular text-xs font-semibold text-emerald-700 mt-0.5">
                    {formatMoney(planConfigs[pid].monthlyPriceKz, 'AOA')}/mês
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {planConfigs[pid].maxProducts} prod. · {planConfigs[pid].monthlyAiCredits} AI
                  </p>
                </button>
              ))}
            </div>
          )}

          {itemType === 'ai_credits' && (
            <div className="grid grid-cols-3 gap-2.5">
              {AI_CREDIT_PACKS.map((pk) => (
                <button
                  key={pk.id}
                  type="button"
                  onClick={() => setSelectedPackId(pk.id)}
                  className={`p-3 rounded-xl border text-left ${
                    selectedPackId === pk.id ? 'border-emerald-600 bg-emerald-50/60' : 'border-slate-200'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">{pk.credits} AI</p>
                  <p className="font-mono-tabular text-[11px] font-semibold text-emerald-700 mt-0.5">
                    {formatMoney(pk.priceKz, 'AOA')}
                  </p>
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Valor a Pagar</label>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono-tabular font-bold text-slate-900">
                {formatMoney(computedAmount, 'AOA')}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Método Utilizado</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {countryCfg.paymentMethods.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Referência / Nº Transação</label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Ex: MCX-84920192 ou Ref. IBAN"
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Comprovativo (Upload ou URL)</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={proofUrl}
                onChange={(e) => setProofUrl(e.target.value)}
                placeholder="Link do comprovativo ou envie imagem"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? '...' : 'Enviar'}
                <input type="file" accept="image/*" onChange={(e) => void handleUploadProof(e)} className="hidden" />
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || uploading}
            className="w-full py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting ? 'A registar...' : 'Submeter Comprovativo para Validação'}
          </button>
        </form>

        {/* Payment History */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">Histórico de Pagamentos ({payments.length})</h2>
          {payments.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">Ainda não submeteu pagamentos.</p>
          ) : (
            <div className="divide-y divide-slate-100 space-y-2">
              {payments.map((p) => (
                <div key={p.id} className="pt-3 first:pt-0 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      {p.itemType === 'plan'
                        ? `Plano ${p.targetPlan}`
                        : p.itemType === 'ai_credits'
                          ? `${p.creditsAmount} Créditos AI`
                          : p.itemType}
                    </span>
                    <span className="font-mono-tabular font-bold text-slate-900">
                      {formatMoney(p.amount, p.currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500">
                    <span>
                      {p.paymentMethod} · Ref: {p.reference}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        p.status === 'approved'
                          ? 'text-emerald-700'
                          : p.status === 'rejected'
                            ? 'text-red-600'
                            : 'text-amber-600'
                      }`}
                    >
                      {p.status === 'approved' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : p.status === 'rejected' ? (
                        <XCircle className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {p.status === 'approved' ? 'Aprovado' : p.status === 'rejected' ? 'Rejeitado' : 'Pendente'}
                    </span>
                  </div>
                  {p.status === 'rejected' && p.rejectionReason && (
                    <p className="text-red-600 bg-red-50 rounded p-2">Motivo: {p.rejectionReason}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
