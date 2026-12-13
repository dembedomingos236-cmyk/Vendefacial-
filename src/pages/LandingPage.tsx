import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  ChevronDown,
  Globe,
  Megaphone,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useAuth } from '../contexts/AuthContext';
import { formatMoney } from '../lib/countries';
import { listPublishedStores, submitAbuseReport } from '../services/firestoreService';
import type { AppRoute, Store as StoreType } from '../types';

interface LandingPageProps {
  onNavigate: (route: AppRoute, storeSlug?: string) => void;
}

const HERO_IMG = '/src/assets/images/hero_merchant_africa_1797131444871.jpg';
const STORE_IMG = '/src/assets/images/showcase_storefront_cover_1797131446413.jpg';

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const { firebaseUser, profile, planConfigs } = useAuth();
  const [heroImgOk, setHeroImgOk] = useState(true);
  const [storeImgOk, setStoreImgOk] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [publicStores, setPublicStores] = useState<StoreType[]>([]);
  const [contactEmail, setContactEmail] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [contactSending, setContactSending] = useState(false);
  const [contactSent, setContactSent] = useState(false);
  const [contactError, setContactError] = useState('');

  const faqs = [
    {
      q: 'Como funciona o plano gratuito do VENDEFÁCIL AI?',
      a: `Pode criar a sua conta gratuitamente, configurar o seu primeiro negócio, gerir até ${planConfigs.FREE.maxProducts} produtos, registar vendas com controlo de stock e testar o Assistente e Estúdio de Publicidade com ${planConfigs.FREE.monthlyAiCredits} créditos iniciais de IA.`,
    },
    {
      q: 'Como são processados os pagamentos dos planos em Angola e noutros países?',
      a: `Os pagamentos dos planos PRO (${formatMoney(planConfigs.PRO.monthlyPriceKz, 'AOA')}/mês) e BUSINESS (${formatMoney(planConfigs.BUSINESS.monthlyPriceKz, 'AOA')}/mês) são registados com referência e comprovativo (Multicaixa Express, transferência bancária ou pagamento móvel) e validados pela nossa equipa financeira antes da ativação.`,
    },
    {
      q: 'Os meus clientes podem ver o preço de compra ou o meu lucro na Loja Online?',
      a: 'Não. A sua loja pública partilha apenas nome do produto, descrição, fotografia, preço de venda e disponibilidade. Preços de custo, despesas, margens e lista de clientes são privados e protegidos por regras de segurança.',
    },
    {
      q: 'Posso usar o VENDEFÁCIL AI no telemóvel Android como aplicação?',
      a: 'Sim. A plataforma é uma PWA instalável com navegação inferior otimizada para Android, permitindo instalar diretamente no ecrã principal a partir do navegador.',
    },
  ];

  useEffect(() => {
    listPublishedStores()
      .then((stores) => setPublicStores(stores.slice(0, 3)))
      .catch(() => setPublicStores([]));
  }, []);

  const isLoggedIn = Boolean(firebaseUser && firebaseUser.emailVerified);
  const primaryCtaLabel = isLoggedIn ? 'Aceder ao Painel' : 'Começar Grátis';
  const primaryCtaAction = () => {
    if (isLoggedIn) {
      onNavigate(profile?.onboardingCompleted ? 'dashboard' : 'onboarding');
    } else {
      onNavigate('auth');
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    const cleanEmail = contactEmail.trim();
    const cleanMsg = contactMsg.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setContactError('Introduza um endereço de email válido.');
      return;
    }
    if (cleanMsg.length < 10) {
      setContactError('Escreva uma mensagem com pelo menos 10 caracteres.');
      return;
    }
    setContactSending(true);
    try {
      await submitAbuseReport({
        reporterUid: firebaseUser?.uid,
        targetType: 'other',
        targetId: 'landing_support',
        reason: `[Contacto ${cleanEmail}] ${cleanMsg}`,
      });
      setContactSent(true);
      setContactEmail('');
      setContactMsg('');
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Não foi possível enviar a mensagem. Tente novamente.');
    } finally {
      setContactSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="whitespace-nowrap shrink-0">
            <BrandLogo />
          </a>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#funcionalidades" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Funcionalidades
            </a>
            <a href="#beneficios" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Benefícios
            </a>
            <a href="#planos" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Planos
            </a>
            <a href="#faq" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
            <a href="#contacto" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Contacto
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={primaryCtaAction}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
            >
              {isLoggedIn ? 'Aceder ao Painel' : 'Entrar / Registar'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 md:pt-14 md:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wide text-emerald-700 mb-3">
              Angola · Moçambique · África &amp; Diáspora
            </p>
            <h1 className="font-display font-extrabold tracking-tight text-slate-900 text-balance leading-[1.08] text-[clamp(2.25rem,4vw,3.5rem)]">
              O teu negócio, mais inteligente. As tuas vendas, mais simples.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Organize o stock, registe vendas sem falhas, controle lucro real separando despesas de receitas, crie
              publicidade com IA e publique a sua loja online com encomendas diretas no WhatsApp.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={primaryCtaAction}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                {primaryCtaLabel}
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#planos"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                Ver Planos em Kz
              </a>
              <PWAInstallButton />
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
              <span>Lojas físicas e WhatsApp</span>
              <span aria-hidden="true">·</span>
              <span>Restaurantes e Salões</span>
              <span aria-hidden="true">·</span>
              <span>PMEs e Empreendedores</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-slate-200 bg-[#0F2942] relative">
              {heroImgOk ? (
                <img
                  src={HERO_IMG}
                  alt="Comerciante africana a utilizar tablet de ponto de venda numa loja moderna"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgOk(false)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-white bg-gradient-to-br from-[#0F2942] to-emerald-800">
                  <Store className="w-12 h-12 text-emerald-300 mb-3" />
                  <p className="font-display font-bold text-lg">VENDEFÁCIL AI</p>
                  <p className="text-xs text-slate-200 mt-1">Gestão comercial completa para o seu negócio</p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-6">
                <p className="text-xs font-medium text-emerald-300">Gestão operacional integrada</p>
                <p className="text-sm font-semibold text-white mt-0.5">
                  Vendas, stock automático, finanças, CRM e Loja WhatsApp num único painel.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits Strip */}
      <section id="beneficios" className="bg-[#0F2942] text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              Construído para poupar horas todos os dias e proteger o seu lucro real
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
              Muitos comerciantes perdem dinheiro por misturarem receita bruta com lucro líquido ou por venderem sem
              atualização de stock. O VENDEFÁCIL AI resolve isso na raiz.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-xl border border-white/15 bg-white/5 p-6">
              <p className="text-xs font-semibold text-emerald-300">01. Controlo Financeiro Honesto</p>
              <h3 className="mt-2 text-lg font-bold">Receita não é Lucro</h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Cada venda calcula automaticamente custo dos produtos, desconto, lucro bruto e cruza com as suas
                despesas para estimar o lucro líquido real.
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 p-6">
              <p className="text-xs font-semibold text-emerald-300">02. Stock Transacional Seguro</p>
              <h3 className="mt-2 text-lg font-bold">Zero vendas inconsistentes</h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                O registo de venda verifica a disponibilidade em tempo real, deduz o stock numa transação atómica e
                dispara alertas de reposição.
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 p-6">
              <p className="text-xs font-semibold text-emerald-300">03. Pronto para África</p>
              <h3 className="mt-2 text-lg font-bold">Moedas e métodos locais</h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Suporte imediato para Angola (Kz, Multicaixa Express), Moçambique (MT, M-Pesa), Nigéria, África do Sul,
                Quénia, Gana e Tanzânia.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Grid */}
      <section id="funcionalidades" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Tudo o que o comerciante precisa para operar e crescer
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Seis módulos interligados com isolamento de dados por empresa e Inteligência Artificial no servidor.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 rounded-2xl bg-white border border-slate-200 p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 text-emerald-700 mb-3">
                <ShoppingBag className="w-5 h-5" />
                <span className="text-xs font-semibold">01. Vendas, Stock e Finanças</span>
              </div>
              <h3 className="text-xl font-bold text-slate-900">Ponto de Venda Rápido com Margem Automática</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-2xl">
                Selecione produtos, aplique descontos, escolha o método de pagamento (Dinheiro, Multicaixa Express,
                Transferência, Pagamento Móvel) e associe o cliente. O lucro bruto e o histórico de stock atualizam no
                instante.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500">
              <span>Histórico de alterações de stock</span>
              <span aria-hidden="true">·</span>
              <span>Exportação de relatórios CSV</span>
              <span aria-hidden="true">·</span>
              <span>Multi-negócio por conta</span>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-7">
            <div className="flex items-center gap-3 text-emerald-700 mb-3">
              <Package className="w-5 h-5" />
              <span className="text-xs font-semibold">02. Inventário</span>
            </div>
            <h3 className="text-xl font-bold text-slate-900">Gestão de Produtos e Alertas</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Calcule lucro unitário, margem estimada e valor total de stock automaticamente. Receba alertas quando um
              artigo atingir o limite mínimo.
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-7">
            <div className="flex items-center gap-3 text-emerald-700 mb-3">
              <Megaphone className="w-5 h-5" />
              <span className="text-xs font-semibold">03. Estúdio de Publicidade AI</span>
            </div>
            <h3 className="text-xl font-bold text-slate-900">Campanhas e Cartazes Editáveis</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Introduza o produto e o objetivo: a IA escreve títulos, mensagens de WhatsApp, legendas para Instagram e
              Facebook, e preenche modelos visuais de cartazes prontos a exportar em PNG.
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-7">
            <div className="flex items-center gap-3 text-emerald-700 mb-3">
              <Bot className="w-5 h-5" />
              <span className="text-xs font-semibold">04. Assistente VENDEFÁCIL</span>
            </div>
            <h3 className="text-xl font-bold text-slate-900">Consultor Baseado nos Seus Dados</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Analisa os seus produtos, margens, stock baixo e despesas reais para sugerir promoções, preços e planos
              comerciais sem inventar números nem prometer lucros garantidos.
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-7">
            <div className="flex items-center gap-3 text-emerald-700 mb-3">
              <Users className="w-5 h-5" />
              <span className="text-xs font-semibold">05. CRM &amp; WhatsApp</span>
            </div>
            <h3 className="text-xl font-bold text-slate-900">Clientes e Consentimento</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Histórico de compras, preferências, total gasto e ligação direta para WhatsApp apenas para clientes com
              consentimento registado.
            </p>
          </div>
        </div>

        {/* Storefront Showcase */}
        <div className="mt-10 rounded-2xl bg-white border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-7 sm:p-9 flex flex-col justify-center">
            <div className="flex items-center gap-2.5 text-emerald-700 text-xs font-semibold mb-2">
              <Store className="w-4 h-4" />
              <span>06. Minha Loja Online</span>
            </div>
            <h3 className="text-2xl font-bold text-slate-900 text-balance">
              Catálogo público profissional com encomendas pelo WhatsApp
            </h3>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Cada comerciante ganha um link público personalizado (`/loja/sua-loja`) com logótipo, capa, descrição,
              contactos e catálogo responsivo. Os compradores escolhem os artigos e enviam o pedido sem aceder a nenhum
              dado financeiro privado.
            </p>
            {publicStores.length > 0 && (
              <div className="mt-5 pt-5 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 mb-2">Lojas públicas ativas na plataforma:</p>
                <div className="flex flex-wrap gap-2">
                  {publicStores.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onNavigate('public-store', st.slug)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 hover:border-emerald-500 hover:text-emerald-700 transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5 text-emerald-600" />
                      {st.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="lg:col-span-6 min-h-[260px] bg-slate-100">
            {storeImgOk ? (
              <img
                src={STORE_IMG}
                alt="Montra digital de loja africana com produtos curados"
                referrerPolicy="no-referrer"
                onError={() => setStoreImgOk(false)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-8 text-slate-500">
                <Store className="w-10 h-10" />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Plans Section */}
      <section id="planos" className="bg-white border-y border-slate-200 py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Planos transparentes adaptados ao tamanho do seu negócio
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Comece gratuitamente. Atualize quando precisar de mais capacidade, múltiplas lojas ou créditos de IA.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {(['FREE', 'PRO', 'BUSINESS'] as const).map((planId) => {
              const cfg = planConfigs[planId];
              const isPro = planId === 'PRO';
              const audience =
                planId === 'FREE'
                  ? 'Para começar e organizar as primeiras vendas'
                  : planId === 'PRO'
                    ? 'Para lojas ativas e vendedores WhatsApp'
                    : 'Para PMEs e equipas com várias lojas';

              return (
                <div
                  key={planId}
                  className={`rounded-2xl p-7 flex flex-col justify-between border ${
                    isPro
                      ? 'border-emerald-600 bg-emerald-50/30 ring-1 ring-emerald-600'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-xl font-bold text-slate-900">Plano {cfg.name}</h3>
                      {isPro && (
                        <span className="text-xs font-semibold text-emerald-700">Mais procurado</span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{audience}</p>

                    <div className="mt-5 pb-5 border-b border-slate-200">
                      <span className="font-mono-tabular text-3xl font-bold text-slate-900">
                        {cfg.monthlyPriceKz === 0 ? '0 Kz' : formatMoney(cfg.monthlyPriceKz, 'AOA')}
                      </span>
                      <span className="text-xs text-slate-500"> / mês</span>
                    </div>

                    <ul className="mt-5 space-y-3 text-sm text-slate-700">
                      <li className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Até {cfg.maxProducts} produtos ativos</span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          Até {cfg.maxBusinesses} {cfg.maxBusinesses === 1 ? 'negócio' : 'negócios'} na conta
                        </span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{cfg.monthlyAiCredits} créditos AI incluídos</span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          {cfg.hideSponsoredAds ? 'Sem publicidade patrocinada' : 'Inclui banners patrocinados'}
                        </span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Loja Online pública + Encomendas WhatsApp</span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={primaryCtaAction}
                    className={`mt-7 w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors ${
                      isPro
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-[#0F2942] text-white hover:bg-slate-800'
                    }`}
                  >
                    {planId === 'FREE' ? 'Criar Conta Gratuita' : `Selecionar ${cfg.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Honest Verification Notice (No fabricated testimonials) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold mb-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Transparência e Compromisso</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              Casos reais publicados apenas com autorização expressa
            </h3>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Não publicamos avaliações inventadas nem números fictícios. Os testemunhos de comerciantes em Angola e
              noutras regiões de África são adicionados apenas após autorização verificada dos próprios utilizadores.
            </p>
          </div>
          <button
            type="button"
            onClick={primaryCtaAction}
            className="px-5 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Testar na Prática
          </button>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 text-center">
          Perguntas Frequentes
        </h2>
        <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200 bg-white rounded-2xl px-6">
          {faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left py-1 text-sm sm:text-base font-semibold text-slate-900"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{item.a}</p>}
              </div>
            );
          })}
        </div>
      </section>

      {/* Contact / Support */}
      <section id="contacto" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-slate-900">Contacto e Suporte Comercial</h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Precisa de apoio na implementação da sua loja, plano empresarial ou dúvidas técnicas? Fale connosco.
          </p>

          {contactSent ? (
            <div className="mt-6 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900">
              Mensagem registada com sucesso. A nossa equipa de suporte responderá para o seu email assim que possível.
            </div>
          ) : (
            <form onSubmit={(e) => void handleContactSubmit(e)} className="mt-6 space-y-4">
              {contactError && (
                <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {contactError}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Seu Email</label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="comerciante@empresa.ao"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email Direto de Suporte</label>
                  <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">
                    suporte@vendefacilai.com
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mensagem</label>
                <textarea
                  rows={3}
                  value={contactMsg}
                  onChange={(e) => setContactMsg(e.target.value)}
                  placeholder="Descreva a sua dúvida ou pedido comercial..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={contactSending}
                className="px-5 py-2.5 rounded-lg bg-[#0F2942] text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-60 transition-colors"
              >
                {contactSending ? 'A enviar...' : 'Enviar Mensagem'}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-4">
            <BrandLogo size="sm" />
            <span>© {new Date().getFullYear()} VENDEFÁCIL AI</span>
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-slate-900">
              Política de Privacidade
            </button>
            <button type="button" onClick={() => onNavigate('terms')} className="hover:text-slate-900">
              Termos de Utilização
            </button>
            <button type="button" onClick={() => onNavigate('auth')} className="hover:text-slate-900 font-semibold">
              Entrar
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
