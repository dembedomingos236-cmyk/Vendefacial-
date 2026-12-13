import { Router, type Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { requireFirebaseAuth } from '../middleware/auth.ts';
import { aiRateLimiter } from '../middleware/rateLimit.ts';
import {
  chatWithBusinessAssistant,
  generateAdCampaign,
  type AssistantInput,
} from '../services/geminiService.ts';

const router = Router();

function formatGeminiHttpError(error: unknown): { status: number; message: string } {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg === 'GEMINI_API_KEY_MISSING') {
    return {
      status: 503,
      message:
        'A chave GEMINI_API_KEY não está configurada no servidor. Configure-a em Settings > Secrets ou nas variáveis de ambiente.',
    };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'Chave Gemini inválida ou sem permissão. Verifique a GEMINI_API_KEY nas definições do servidor.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Quota da API Gemini temporariamente excedida. Tente novamente dentro de instantes.',
    };
  }
  return {
    status: 500,
    message: 'Erro ao processar pedido de Inteligência Artificial no servidor.',
  };
}

router.post('/ad-studio', requireFirebaseAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const productName = typeof body.productName === 'string' ? body.productName.trim().slice(0, 140) : '';
    const price = typeof body.price === 'string' ? body.price.trim().slice(0, 40) : String(body.price ?? '0');
    const currency = typeof body.currency === 'string' ? body.currency.trim().slice(0, 10) : 'Kz';
    const features = typeof body.features === 'string' ? body.features.trim().slice(0, 800) : '';
    const targetAudience = typeof body.targetAudience === 'string' ? body.targetAudience.trim().slice(0, 300) : '';
    const campaignGoal = typeof body.campaignGoal === 'string' ? body.campaignGoal.trim().slice(0, 200) : '';
    const language = body.language === 'en' ? 'en' : 'pt';
    const businessName = typeof body.businessName === 'string' ? body.businessName.trim().slice(0, 120) : undefined;
    const country = typeof body.country === 'string' ? body.country.trim().slice(0, 40) : undefined;
    const imageBase64 = typeof body.imageBase64 === 'string' && body.imageBase64.length <= 2_500_000 ? body.imageBase64 : undefined;
    const imageMimeType = typeof body.imageMimeType === 'string' ? body.imageMimeType.slice(0, 40) : undefined;

    if (!productName) {
      res.status(400).json({ error: 'O nome do produto é obrigatório.' });
      return;
    }

    const result = await generateAdCampaign({
      productName,
      price,
      currency,
      features: features || 'Produto de qualidade disponível para entrega rápida.',
      targetAudience: targetAudience || 'Clientes locais',
      campaignGoal: campaignGoal || 'Aumentar vendas diretas',
      language,
      businessName,
      country,
      imageBase64,
      imageMimeType,
    });

    res.json(result);
  } catch (error) {
    const formatted = formatGeminiHttpError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/assistant', requireFirebaseAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body as Partial<AssistantInput>;
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
    if (!message) {
      res.status(400).json({ error: 'Escreva uma pergunta para o Assistente VENDEFÁCIL.' });
      return;
    }

    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (h): h is { role: 'user' | 'assistant'; content: string } =>
              Boolean(h) && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string'
          )
          .slice(-12)
          .map((h) => ({ role: h.role, content: h.content.slice(0, 2000) }))
      : [];

    if (!body.context || typeof body.context !== 'object') {
      res.status(400).json({ error: 'Contexto do negócio em falta.' });
      return;
    }

    const result = await chatWithBusinessAssistant({
      message,
      history,
      context: body.context,
      language: body.language === 'en' ? 'en' : 'pt',
    });

    res.json(result);
  } catch (error) {
    const formatted = formatGeminiHttpError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

export default router;
