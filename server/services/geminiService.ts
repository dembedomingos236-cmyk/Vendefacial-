import { GoogleGenAI, Type, type GenerateContentResponse } from '@google/genai';

const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      const isTransient = msg.includes('429') || msg.includes('503') || msg.includes('RESOURCE_EXHAUSTED');
      if (!isTransient || attempt === maxRetries) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function estimateUsage(response: GenerateContentResponse) {
  const promptTokens = response.usageMetadata?.promptTokenCount ?? 250;
  const outputTokens = response.usageMetadata?.candidatesTokenCount ?? 350;
  // Conservative estimate for cost monitoring in admin dashboard
  const estimatedCostUsd = Number((((promptTokens * 0.0001) + (outputTokens * 0.0004)) / 1000).toFixed(6));
  return {
    model: MODEL_NAME,
    promptTokens,
    outputTokens,
    estimatedCostUsd,
  };
}

export interface AdStudioInput {
  productName: string;
  price: string;
  currency: string;
  features: string;
  targetAudience: string;
  campaignGoal: string;
  language: 'pt' | 'en';
  businessName?: string;
  country?: string;
  imageBase64?: string;
  imageMimeType?: string;
}

export interface AdCampaignOutput {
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
}

export async function generateAdCampaign(input: AdStudioInput) {
  const ai = getGeminiClient();
  const langLabel = input.language === 'en' ? 'English' : 'Portuguese (Angola/Lusophone natural commercial tone)';

  const promptText = `
Create a complete, high-converting commercial marketing campaign in ${langLabel} for a local merchant.
Business: ${input.businessName || 'Local Store'} (${input.country || 'Angola'})
Product Name: ${input.productName}
Price: ${input.price} ${input.currency}
Key Features: ${input.features}
Target Audience: ${input.targetAudience}
Campaign Goal: ${input.campaignGoal}

Rules:
- Keep copy authentic, practical, persuasive, and tailored to real buyers on WhatsApp, Facebook, and Instagram.
- Do not make unrealistic income guarantees or false medical/legal claims.
- For posterDesign, generate concise text strings suitable for rendering on a visual promotional poster card, plus a tasteful emerald/navy/amber hex accent color.
`.trim();

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (input.imageBase64 && input.imageMimeType && input.imageMimeType.startsWith('image/')) {
    parts.push({
      inlineData: {
        mimeType: input.imageMimeType,
        data: input.imageBase64,
      },
    });
  }
  parts.push({ text: promptText });

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: { parts },
      config: {
        systemInstruction:
          'You are an experienced retail marketing strategist specializing in African and Lusophone commerce. Always return valid JSON matching the schema.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            titles: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 catchy commercial product headlines.',
            },
            descriptions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 persuasive product descriptions.',
            },
            adCopy: {
              type: Type.STRING,
              description: 'Main multi-paragraph commercial ad text.',
            },
            promotions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 actionable promotion/bundle ideas.',
            },
            ctas: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 strong call-to-action phrases.',
            },
            whatsappMessage: {
              type: Type.STRING,
              description: 'Ready-to-send WhatsApp broadcast message.',
            },
            facebookPost: {
              type: Type.STRING,
              description: 'Facebook page post copy.',
            },
            instagramPost: {
              type: Type.STRING,
              description: 'Instagram caption with relevant hashtags.',
            },
            posterDesign: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                subheadline: { type: Type.STRING },
                badgeText: { type: Type.STRING },
                offerLine: { type: Type.STRING },
                accentColorHex: { type: Type.STRING },
              },
              required: ['headline', 'subheadline', 'badgeText', 'offerLine', 'accentColorHex'],
            },
          },
          required: [
            'titles',
            'descriptions',
            'adCopy',
            'promotions',
            'ctas',
            'whatsappMessage',
            'facebookPost',
            'instagramPost',
            'posterDesign',
          ],
        },
      },
    })
  );

  const rawText = (response.text ?? '{}').trim();
  const campaign = JSON.parse(rawText) as AdCampaignOutput;
  return {
    campaign,
    usage: estimateUsage(response),
  };
}

export interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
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

export interface AssistantInput {
  message: string;
  history: AssistantMessage[];
  context: BusinessContextSnapshot;
  language: 'pt' | 'en';
}

export async function chatWithBusinessAssistant(input: AssistantInput) {
  const ai = getGeminiClient();
  const langLabel = input.language === 'en' ? 'English' : 'Portuguese (clear, professional business Portuguese)';

  const systemInstruction = `
You are "Assistente VENDEFÁCIL", an intelligent commercial advisor inside the VENDEFÁCIL AI SaaS platform.
Respond in ${langLabel}.

STRICT GROUNDING & INTEGRITY RULES:
1. Rely ONLY on the authorized business data snapshot provided below. Never invent revenue, products, or customer metrics that are not in the snapshot.
2. Distinguish clearly between Receita (Revenue), Lucro Bruto (Gross Profit), Despesas (Expenses), and Lucro Líquido Estimado (Estimated Net Profit).
3. Never guarantee profits or financial returns; frame recommendations as practical commercial strategies, pricing tests, stock management actions, or customer service improvements.
4. Keep answers clear, structured, and immediately actionable for a busy merchant.

AUTHORIZED BUSINESS SNAPSHOT:
${JSON.stringify(input.context, null, 2)}
`.trim();

  const conversationTranscript = input.history
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'Comerciante' : 'Assistente VENDEFÁCIL'}: ${m.content}`)
    .join('\n\n');

  const fullPrompt = conversationTranscript
    ? `${conversationTranscript}\n\nComerciante: ${input.message}\n\nAssistente VENDEFÁCIL:`
    : input.message;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: fullPrompt,
      config: {
        systemInstruction,
      },
    })
  );

  return {
    reply: (response.text ?? '').trim(),
    usage: estimateUsage(response),
  };
}
