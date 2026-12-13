import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

function resolveFirebaseProjectId(): string | undefined {
  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PROJECT_ID.trim()) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { projectId?: string };
      if (raw.projectId && raw.projectId !== 'remixed-project-id') {
        return raw.projectId;
      }
    } catch {
      // Ignore malformed config read
    }
  }
  return undefined;
}

let cachedApp: App | null = null;

function getAdminApp(): App | null {
  if (cachedApp) return cachedApp;
  const projectId = resolveFirebaseProjectId();
  if (!projectId) return null;
  cachedApp = getApps().length ? getApp() : initializeApp({ projectId });
  return cachedApp;
}

export async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token de autenticação em falta.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Token de autenticação inválido.' });
    return;
  }

  const app = getAdminApp();
  if (!app) {
    res.status(503).json({ error: 'Configuração Firebase do servidor indisponível.' });
    return;
  }

  try {
    const decoded = await getAuth(app).verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({
        error: 'Verifique o seu email antes de utilizar funcionalidades protegidas.',
      });
      return;
    }
    req.user = {
      uid: decoded.uid,
      email: decoded.email ?? '',
      emailVerified: Boolean(decoded.email_verified),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Sessão expirada ou token inválido.' });
  }
}
