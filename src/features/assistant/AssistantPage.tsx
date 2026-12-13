import React, { useEffect, useMemo, useState } from 'react';
import { Bot, MessageSquarePlus, Send } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { BusinessDataset } from '../../hooks/useBusinessData';
import { getLocalDateString, getLocalYearMonth } from '../../lib/countries';
import { callAssistantApi, type BusinessContextSnapshot } from '../../services/aiClient';
import {
  listAiConversations,
  recordAiExecution,
  saveAiConversation,
} from '../../services/firestoreService';
import type { AiChatMessage, AiConversation } from '../../types';

interface AssistantPageProps {
  data: BusinessDataset;
}

const QUICK_PROMPTS = [
  'Analise os meus produtos e indique onde tenho melhores margens.',
  'Quais produtos estão em risco de rutura de stock e o que devo repor?',
  'Explique a diferença entre a minha faturação e o meu lucro líquido deste mês.',
  'Sugira 3 ações práticas para vender mais pelo WhatsApp esta semana.',
];

export const AssistantPage: React.FC<AssistantPageProps> = ({ data }) => {
  const { firebaseUser, profile, activeBusiness, refreshWorkspace } = useAuth();
  const lang = profile?.language === 'en' ? 'en' : 'pt';

  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setActiveConvId(null);
    setMessages([]);
    setError('');
    if (!firebaseUser || !activeBusiness) return;
    listAiConversations(firebaseUser.uid, activeBusiness.id)
      .then((list) => setConversations(list))
      .catch(() => setConversations([]));
  }, [firebaseUser, activeBusiness]);

  const contextSnapshot: BusinessContextSnapshot = useMemo(() => {
    const now = new Date();
    const todayStr = getLocalDateString(now);
    const monthStr = getLocalYearMonth(now);
    const validSales = data.sales.filter((s) => s.status !== 'cancelled');
    const salesToday = validSales
      .filter((s) => (s.saleDate || '').startsWith(todayStr))
      .reduce((acc, s) => acc + (s.total || 0), 0);
    const monthSales = validSales.filter((s) => (s.saleDate || '').startsWith(monthStr));
    const salesMonth = monthSales.reduce((acc, s) => acc + (s.total || 0), 0);
    const grossProfitMonth = monthSales.reduce((acc, s) => acc + (s.grossProfit || 0), 0);
    const expensesMonth = data.expenses
      .filter((e) => (e.expenseDate || '').startsWith(monthStr))
      .reduce((acc, e) => acc + (e.amount || 0), 0);
    const lowStock = data.products.filter((p) => p.quantity <= (p.lowStockThreshold ?? 5));

    return {
      businessName: activeBusiness?.name || 'Meu Negócio',
      category: activeBusiness?.category || 'Comércio',
      country: activeBusiness?.country || 'AO',
      currency: activeBusiness?.currency || 'AOA',
      metrics: {
        salesToday,
        salesMonth,
        grossProfitMonth,
        expensesMonth,
        netProfitMonth: grossProfitMonth - expensesMonth,
        productCount: data.products.length,
        lowStockCount: lowStock.length,
        customerCount: data.customers.length,
      },
      topProducts: data.products.slice(0, 15).map((p) => ({
        name: p.name,
        salePrice: p.salePrice,
        costPrice: p.costPrice,
        quantity: p.quantity,
      })),
      lowStockProducts: lowStock.slice(0, 10).map((p) => ({ name: p.name, quantity: p.quantity })),
      recentExpenses: data.expenses.slice(0, 8).map((e) => ({
        title: e.title,
        category: e.category,
        amount: e.amount,
      })),
    };
  }, [activeBusiness, data.products, data.sales, data.expenses, data.customers]);

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || !firebaseUser || !profile || !activeBusiness) return;
    if ((profile.aiCredits ?? 0) < 1) {
      setError('Créditos AI esgotados. Adquira mais créditos ou atualize o plano em Planos & Pagamentos.');
      return;
    }

    setError('');
    setSending(true);
    if (!textOverride) setInput('');

    const prevMessages = messages;
    const userMsg: AiChatMessage = {
      role: 'user',
      content,
      createdAtIso: new Date().toISOString(),
    };
    const nextMessages = [...prevMessages, userMsg];
    setMessages(nextMessages);

    try {
      const res = await callAssistantApi({
        message: content,
        history: prevMessages,
        context: contextSnapshot,
        language: lang,
      });

      const assistantMsg: AiChatMessage = {
        role: 'assistant',
        content: res.reply,
        createdAtIso: new Date().toISOString(),
      };
      const finalMessages = [...nextMessages, assistantMsg];
      setMessages(finalMessages);

      const savedId = await saveAiConversation(
        firebaseUser.uid,
        activeBusiness.id,
        activeConvId,
        content.slice(0, 60),
        finalMessages
      );
      if (!activeConvId) {
        setActiveConvId(savedId);
      }

      await recordAiExecution({
        uid: firebaseUser.uid,
        businessId: activeBusiness.id,
        feature: 'assistant',
        model: res.usage.model,
        promptTokens: res.usage.promptTokens,
        outputTokens: res.usage.outputTokens,
        estimatedCostUsd: res.usage.estimatedCostUsd,
        creditsUsed: 1,
        currentCredits: profile.aiCredits ?? 0,
        currentUsedMonth: profile.aiUsedThisMonth ?? 0,
      });
      await refreshWorkspace();
      const updatedConvs = await listAiConversations(firebaseUser.uid, activeBusiness.id);
      setConversations(updatedConvs);
    } catch (err) {
      setMessages(prevMessages);
      if (!textOverride) setInput(content);
      setError(err instanceof Error ? err.message : 'Não foi possível obter resposta do Assistente.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Assistente VENDEFÁCIL</h1>
          <p className="text-sm text-slate-500">
            Consultor inteligente com acesso exclusivo aos dados reais deste negócio (1 crédito / mensagem).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono-tabular font-semibold bg-emerald-50 text-emerald-800 px-3 py-1.5 rounded-lg border border-emerald-200">
            {profile?.aiCredits ?? 0} créditos AI
          </span>
          <button
            type="button"
            onClick={() => {
              setActiveConvId(null);
              setMessages([]);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            Nova Conversa
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Conversation History Sidebar */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-4 space-y-2 max-h-[540px] overflow-y-auto">
          <p className="text-xs font-bold text-slate-500 mb-2">Histórico de Conversas</p>
          {conversations.length === 0 ? (
            <p className="text-xs text-slate-400">As suas conversas guardadas aparecerão aqui.</p>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => {
                  setActiveConvId(conv.id);
                  setMessages(conv.messages || []);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium truncate ${
                  activeConvId === conv.id
                    ? 'bg-emerald-50 text-emerald-800 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {conv.title}
              </button>
            ))
          )}
        </div>

        {/* Chat Panel */}
        <div className="lg:col-span-9 bg-white border border-slate-200 rounded-xl flex flex-col h-[580px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                  <Bot className="w-6 h-6" />
                </div>
                <h2 className="text-base font-bold text-slate-900">Como posso ajudar o seu negócio hoje?</h2>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Analiso os seus {data.products.length} produtos, {data.sales.length} vendas e {data.expenses.length}{' '}
                  despesas para sugerir preços, promoções e melhorias operacionais — sem garantias fictícias de lucro.
                </p>
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      className="text-left p-3 rounded-xl border border-slate-200 bg-slate-50 hover:border-emerald-400 text-xs text-slate-700 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={`${m.createdAtIso}_${idx}`}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#0F2942] text-white'
                        : 'bg-slate-100 text-slate-800 border border-slate-200'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))
            )}
            {sending && (
              <div className="flex justify-start">
                <div className="bg-slate-100 border border-slate-200 rounded-2xl px-4 py-2.5 text-xs text-slate-500">
                  Assistente VENDEFÁCIL a analisar os dados do negócio...
                </div>
              </div>
            )}
          </div>

          <div className="p-3.5 border-t border-slate-200 bg-slate-50 rounded-b-xl space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Pergunte sobre margens, stock, promoções ou estratégias de venda..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                Enviar
              </button>
            </form>
            <p className="text-[11px] text-slate-400">
              Nota: As recomendações comerciais apoiam a decisão e não constituem garantia de lucro.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
