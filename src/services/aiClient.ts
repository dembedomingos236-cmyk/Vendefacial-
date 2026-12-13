import { auth } from '../lib/firebase';
import type { AiChatMessage, LanguageCode } from '../types';

export interface AdStudioRequest {
  productName: string;
  price: string;
  currency: string;
  features: string;
  targetAudience: string;
  campaignGoal: string;
  language: LanguageCode;
  businessName?: string;
  country?: string;
  imageBase64?: string;
  imageMimeType?: string;
}

export interface AdStudioResponse {
  campaign: {
    titles: string[];
    descriptions: string[];
    adCopy: string;
    promotions: string[];
    ctas: string[];
    whatsappMessage: string;
    facebookPost: string;
    instagramPost: string;
    posterDesign: {
      headline: string;
      subheadline: string;
      badgeText: string;
      offerLine: string;
      accentColorHex: string;
    };
  };
  usage: {
    model: string;
    promptTokens: number;
    outputTokens: number;
    estimatedCostUsd: number;
  };
}

export interface BusinessContextSnapshot {
  businessName: string;
  category: string;
  country: string;
  currency: string;
  metrics: {
    salesToday: number;
    salesMonth: number;
    grossProfitMonth: number;
    expensesMonth: number;
    netProfitMonth: number;
    productCount: number;
    lowStockCount: number;
    customerCount: number;
  };
  topProducts: Array<{ name: string; salePrice: number; costPrice: number; quantity: number }>;
  lowStockProducts: Array<{ name: string; quantity: number }>;
  recentExpenses: Array<{ title: string; category: string; amount: number }>;
}

async function getBearerHeaders(): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sessão não autenticada.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function callAdStudioApi(payload: AdStudioRequest): Promise<AdStudioResponse> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/ai/ad-studio', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as AdStudioResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Falha ao gerar campanha com IA.');
  }
  return data;
}

export async function callAssistantApi(payload: {
  message: string;
  history: AiChatMessage[];
  context: BusinessContextSnapshot;
  language: LanguageCode;
}): Promise<{
  reply: string;
  usage: { model: string; promptTokens: number; outputTokens: number; estimatedCostUsd: number };
}> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/ai/assistant', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message: payload.message,
      history: payload.history.map((m) => ({ role: m.role, content: m.content })),
      context: payload.context,
      language: payload.language,
    }),
  });
  const data = (await res.json()) as {
    reply: string;
    usage: { model: string; promptTokens: number; outputTokens: number; estimatedCostUsd: number };
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Falha ao consultar o Assistente VENDEFÁCIL.');
  }
  return data;
}
