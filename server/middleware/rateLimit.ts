import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { AuthenticatedRequest } from './auth.ts';

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados pedidos. Aguarde um momento antes de tentar novamente.' },
});

export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const authReq = req as AuthenticatedRequest;
    if (authReq.user?.uid) {
      return authReq.user.uid;
    }
    return ipKeyGenerator(req.ip || '127.0.0.1');
  },
  message: { error: 'Limite temporário de pedidos à IA atingido. Tente novamente dentro de 1 minuto.' },
});
