import React, { useRef, useState } from 'react';
import { Check, Copy, Download, Image as ImageIcon, Megaphone, Share2, Sparkles } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { BusinessDataset } from '../../hooks/useBusinessData';
import { formatMoney, parseLocaleNumber } from '../../lib/countries';
import { callAdStudioApi, type AdStudioResponse } from '../../services/aiClient';
import { recordAiExecution } from '../../services/firestoreService';

interface AdStudioPageProps {
  data: BusinessDataset;
}

const SAMPLE_IMG = '/src/assets/images/ad_studio_sample_1797131446807.jpg';

export const AdStudioPage: React.FC<AdStudioPageProps> = ({ data }) => {
  const { firebaseUser, profile, activeBusiness, refreshWorkspace } = useAuth();
  const currency = activeBusiness?.currency || 'AOA';
  const lang = profile?.language === 'en' ? 'en' : 'pt';

  const [selectedProdId, setSelectedProdId] = useState('');
  const [productName, setProductName] = useState('');
  const [price, setPrice] = useState('');
  const [features, setFeatures] = useState('');
  const [targetAudience, setTargetAudience] = useState('Clientes locais e compradores no WhatsApp');
  const [campaignGoal, setCampaignGoal] = useState('Aumentar vendas diretas');
  const [previewImgUrl, setPreviewImgUrl] = useState(SAMPLE_IMG);
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageMimeType, setImageMimeType] = useState<string | undefined>(undefined);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  // Editable campaign state
  const [campaign, setCampaign] = useState<AdStudioResponse['campaign'] | null>(null);
  const [posterTheme, setPosterTheme] = useState<'emerald' | 'navy' | 'ivory'>('emerald');
  const posterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleSelectProduct = (prodId: string) => {
    setSelectedProdId(prodId);
    const prod = data.products.find((p) => p.id === prodId);
    if (prod) {
      setProductName(prod.name);
      setPrice(String(prod.salePrice));
      setFeatures(prod.description || `${prod.category || 'Artigo'} com entrega disponível.`);
      if (prod.imageUrl) {
        setPreviewImgUrl(prod.imageUrl);
      }
    }
  };

  const handleLocalPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Escolha uma imagem até 2 MB para análise e cartaz.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setPreviewImgUrl(result);
      const commaIdx = result.indexOf(',');
      if (commaIdx !== -1) {
        setImageBase64(result.slice(commaIdx + 1));
        setImageMimeType(file.type);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || !activeBusiness) return;
    if ((profile.aiCredits ?? 0) < 2) {
      setError('Créditos AI insuficientes (são necessários 2 créditos). Adquira créditos em Planos & Pagamentos.');
      return;
    }
    setGenerating(true);
    setError('');
    try {
      const res = await callAdStudioApi({
        productName,
        price,
        currency,
        features,
        targetAudience,
        campaignGoal,
        language: lang,
        businessName: activeBusiness.name,
        country: activeBusiness.country,
        imageBase64,
        imageMimeType,
      });
      setCampaign(res.campaign);
      await recordAiExecution({
        uid: firebaseUser.uid,
        businessId: activeBusiness.id,
        feature: 'ad_studio',
        model: res.usage.model,
        promptTokens: res.usage.promptTokens,
        outputTokens: res.usage.outputTokens,
        estimatedCostUsd: res.usage.estimatedCostUsd,
        creditsUsed: 2,
        currentCredits: profile.aiCredits ?? 0,
        currentUsedMonth: profile.aiUsedThisMonth ?? 0,
      });
      await refreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao gerar campanha publicitária.');
    } finally {
      setGenerating(false);
    }
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      setError('Não foi possível copiar automaticamente. Selecione o texto manualmente.');
    }
  };

  const exportPosterPng = () => {
    if (!campaign) return;
    const canvas = posterCanvasRef.current || document.createElement('canvas');
    posterCanvasRef.current = canvas;
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bg = posterTheme === 'emerald' ? '#047857' : posterTheme === 'navy' ? '#0F2942' : '#F8FAFC';
    const fg = posterTheme === 'ivory' ? '#0F172A' : '#FFFFFF';
    const subFg = posterTheme === 'ivory' ? '#475569' : '#CBD5E1';
    const accent = posterTheme === 'ivory' ? '#059669' : '#10B981';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1080);

    const drawPosterOverlay = () => {
      // Badge
      ctx.fillStyle = accent;
      ctx.fillRect(72, 72, 340, 52);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText((campaign.posterDesign.badgeText || 'OFERTA ESPECIAL').slice(0, 22), 92, 107);

      // Headline
      ctx.fillStyle = fg;
      ctx.font = 'bold 58px sans-serif';
      const words = (campaign.posterDesign.headline || productName).split(' ');
      let line = '';
      let y = 210;
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (ctx.measureText(test).width > 920) {
          ctx.fillText(line, 72, y);
          line = w;
          y += 68;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, 72, y);

      // Subheadline
      ctx.fillStyle = subFg;
      ctx.font = '32px sans-serif';
      ctx.fillText((campaign.posterDesign.subheadline || '').slice(0, 55), 72, y + 60);

      // Price & Business footer
      ctx.fillStyle = accent;
      ctx.font = 'bold 64px monospace';
      ctx.fillText(formatMoney(parseLocaleNumber(price), currency), 72, 940);

      ctx.fillStyle = fg;
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText(activeBusiness?.name || 'VENDEFÁCIL AI', 72, 1005);

      ctx.fillStyle = subFg;
      ctx.font = '24px sans-serif';
      ctx.fillText((campaign.posterDesign.offerLine || '').slice(0, 50), 540, 940);
    };

    const drawPosterText = () => {
      drawPosterOverlay();
      try {
        const url = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = `cartaz_${(productName || 'produto').replace(/\s+/g, '_').toLowerCase()}.png`;
        a.click();
      } catch {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 1080, 1080);
        // Redraw text without tainted external image so export always succeeds
        drawPosterOverlay();
        const safeUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = safeUrl;
        a.download = `cartaz_${(productName || 'produto').replace(/\s+/g, '_').toLowerCase()}.png`;
        a.click();
      }
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(72, 390, 936, 440, 28);
      ctx.clip();
      const ratio = Math.max(936 / img.width, 440 / img.height);
      const nw = img.width * ratio;
      const nh = img.height * ratio;
      ctx.drawImage(img, 72 + (936 - nw) / 2, 390 + (440 - nh) / 2, nw, nh);
      ctx.restore();
      drawPosterText();
    };
    img.onerror = () => {
      drawPosterText();
    };
    img.src = previewImgUrl;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Estúdio de Publicidade AI</h1>
          <p className="text-sm text-slate-500">
            Crie textos comerciais, mensagens WhatsApp, posts para redes sociais e cartazes editáveis (2 créditos / geração).
          </p>
        </div>
        <div className="text-xs font-mono-tabular font-semibold bg-emerald-50 text-emerald-800 px-3.5 py-2 rounded-lg border border-emerald-200">
          Saldo: {profile?.aiCredits ?? 0} créditos AI
        </div>
      </div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-700">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Form */}
        <form onSubmit={(e) => void handleGenerate(e)} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Carregar Produto do Stock (Opcional)</label>
            <select
              value={selectedProdId}
              onChange={(e) => handleSelectProduct(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
            >
              <option value="">Escrever produto manualmente...</option>
              {data.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatMoney(p.salePrice, currency)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nome do Produto</label>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                required
                placeholder="Ex: Café Especial do Huambo"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Preço ({currency})</label>
              <input
                type="text"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                placeholder="4500"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Fotografia (para análise e cartaz)</label>
            <div className="flex items-center gap-3">
              <img
                src={previewImgUrl}
                alt="Pré-visualização do produto"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-lg object-cover border border-slate-200"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-100">
                <ImageIcon className="w-3.5 h-3.5" />
                Carregar Fotografia
                <input type="file" accept="image/*" onChange={handleLocalPhoto} className="hidden" />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Características e Benefícios</label>
            <textarea
              rows={3}
              value={features}
              onChange={(e) => setFeatures(e.target.value)}
              placeholder="Torra artesanal, embalagem 250g, entrega rápida em Luanda..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Público-Alvo</label>
            <input
              type="text"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Objetivo da Campanha</label>
            <select
              value={campaignGoal}
              onChange={(e) => setCampaignGoal(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="Aumentar vendas diretas">Aumentar vendas diretas no WhatsApp</option>
              <option value="Lançamento de novo produto">Lançamento de novo produto</option>
              <option value="Promoção relâmpago / escoamento de stock">Promoção relâmpago / escoamento</option>
              <option value="Divulgação de marca local">Divulgação de marca local</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            {generating ? 'A criar campanha com Gemini...' : 'Gerar Campanha Publicitária'}
          </button>
        </form>

        {/* Output & Visual Poster Studio */}
        <div className="lg:col-span-7 space-y-5">
          {!campaign ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
              <Megaphone className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h2 className="text-base font-bold text-slate-800">Pronto para criar a sua campanha</h2>
              <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                Preencha os detalhes do produto ao lado para gerar textos comerciais editáveis para WhatsApp, Facebook,
                Instagram e um modelo visual de cartaz pronto para exportar.
              </p>
            </div>
          ) : (
            <>
              {/* Visual Poster Preview + Canvas Export */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Cartaz Visual Editável</h2>
                    <p className="text-[11px] text-slate-500">
                      Texto criado por IA · Imagem PNG composta localmente com a sua foto e modelo selecionado.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {(['emerald', 'navy', 'ivory'] as const).map((th) => (
                      <button
                        key={th}
                        type="button"
                        onClick={() => setPosterTheme(th)}
                        className={`px-2.5 py-1 rounded text-xs font-semibold border ${
                          posterTheme === th ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-200'
                        }`}
                      >
                        {th === 'emerald' ? 'Esmeralda' : th === 'navy' ? 'Azul' : 'Claro'}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={exportPosterPng}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F2942] text-white text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exportar PNG
                    </button>
                  </div>
                </div>

                <div
                  className={`rounded-2xl p-6 border ${
                    posterTheme === 'emerald'
                      ? 'bg-emerald-700 text-white border-emerald-800'
                      : posterTheme === 'navy'
                        ? 'bg-[#0F2942] text-white border-slate-800'
                        : 'bg-slate-50 text-slate-900 border-slate-200'
                  }`}
                >
                  <input
                    type="text"
                    value={campaign.posterDesign.badgeText}
                    onChange={(e) =>
                      setCampaign({
                        ...campaign,
                        posterDesign: { ...campaign.posterDesign, badgeText: e.target.value },
                      })
                    }
                    className="inline-block w-fit max-w-full px-3 py-1 rounded bg-emerald-500 text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-white/60"
                  />
                  <input
                    type="text"
                    value={campaign.posterDesign.headline}
                    onChange={(e) =>
                      setCampaign({
                        ...campaign,
                        posterDesign: { ...campaign.posterDesign, headline: e.target.value },
                      })
                    }
                    className="mt-3 block w-full bg-transparent font-display text-2xl font-extrabold focus:outline-none border-b border-transparent focus:border-current"
                  />
                  <input
                    type="text"
                    value={campaign.posterDesign.subheadline}
                    onChange={(e) =>
                      setCampaign({
                        ...campaign,
                        posterDesign: { ...campaign.posterDesign, subheadline: e.target.value },
                      })
                    }
                    className="mt-1 block w-full bg-transparent text-sm opacity-90 focus:outline-none"
                  />
                  <div className="mt-4 h-48 rounded-xl overflow-hidden bg-black/10">
                    <img
                      src={previewImgUrl}
                      alt={productName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-mono-tabular text-2xl font-extrabold">
                        {formatMoney(parseLocaleNumber(price), currency)}
                      </p>
                      <p className="text-xs font-semibold opacity-80">{activeBusiness?.name}</p>
                    </div>
                    <input
                      type="text"
                      value={campaign.posterDesign.offerLine}
                      onChange={(e) =>
                        setCampaign({
                          ...campaign,
                          posterDesign: { ...campaign.posterDesign, offerLine: e.target.value },
                        })
                      }
                      className="text-xs font-medium text-right bg-transparent max-w-[220px] w-full focus:outline-none border-b border-transparent focus:border-current"
                    />
                  </div>
                </div>
              </div>

              {/* Editable Social & Copy Blocks */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">Mensagem de WhatsApp (Editável)</h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyText('wa', campaign.whatsappMessage)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                    >
                      {copiedKey === 'wa' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      Copiar
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(campaign.whatsappMessage)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Partilhar
                    </a>
                  </div>
                </div>
                <textarea
                  rows={4}
                  value={campaign.whatsappMessage}
                  onChange={(e) => setCampaign({ ...campaign, whatsappMessage: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs leading-relaxed"
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h4 className="text-xs font-bold text-slate-800">Publicação Facebook</h4>
                      <button
                        type="button"
                        onClick={() => void copyText('fb', campaign.facebookPost)}
                        className="text-xs text-slate-500 hover:text-slate-900"
                      >
                        {copiedKey === 'fb' ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                    <textarea
                      rows={4}
                      value={campaign.facebookPost}
                      onChange={(e) => setCampaign({ ...campaign, facebookPost: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h4 className="text-xs font-bold text-slate-800">Legenda Instagram</h4>
                      <button
                        type="button"
                        onClick={() => void copyText('ig', campaign.instagramPost)}
                        className="text-xs text-slate-500 hover:text-slate-900"
                      >
                        {copiedKey === 'ig' ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                    <textarea
                      rows={4}
                      value={campaign.instagramPost}
                      onChange={(e) => setCampaign({ ...campaign, instagramPost: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-xs font-bold text-slate-800">Texto Publicitário Principal &amp; Títulos</h4>
                    <button
                      type="button"
                      onClick={() => void copyText('ad', `${campaign.titles.join('\n')}\n\n${campaign.adCopy}`)}
                      className="text-xs text-slate-500 hover:text-slate-900"
                    >
                      {copiedKey === 'ad' ? 'Copiado' : 'Copiar tudo'}
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 mb-2">
                    <strong>Títulos:</strong> {campaign.titles.join(' · ')}
                  </p>
                  <textarea
                    rows={4}
                    value={campaign.adCopy}
                    onChange={(e) => setCampaign({ ...campaign, adCopy: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <p className="mt-2 text-xs text-slate-600">
                    <strong>Promoções sugeridas:</strong> {campaign.promotions.join(' | ')}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    <strong>CTAs:</strong> {campaign.ctas.join(' · ')}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
