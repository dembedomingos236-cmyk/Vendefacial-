import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { ArrowLeft, CheckCircle2, KeyRound, Mail, RefreshCw, ShieldAlert } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../contexts/AuthContext';
import { auth } from '../lib/firebase';
import type { AppRoute } from '../types';

interface AuthPageProps {
  onNavigate: (route: AppRoute) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const { firebaseUser, refreshWorkspace } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [showProviderTip, setShowProviderTip] = useState(false);

  const handleAuthError = (err: unknown) => {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : String(err);
    if (code === 'auth/operation-not-allowed') {
      setShowProviderTip(true);
      setError(
        'O login por Email/Palavra-passe precisa de ser ativado na consola do Firebase. Entretanto pode entrar com Google.'
      );
      return;
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      setError('Email ou palavra-passe incorretos.');
      return;
    }
    if (code === 'auth/email-already-in-use') {
      setError('Este email já está registado. Tente iniciar sessão.');
      return;
    }
    if (code === 'auth/weak-password') {
      setError('A palavra-passe deve ter pelo menos 6 caracteres.');
      return;
    }
    if (code === 'auth/popup-closed-by-user') {
      setError('A janela de autenticação Google foi fechada.');
      return;
    }
    setError(msg || 'Não foi possível concluir a autenticação.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setShowProviderTip(false);
    setLoading(true);
    try {
      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
        }
        await sendEmailVerification(cred.user);
        setInfo('Conta criada! Enviámos um link de verificação para o seu email.');
      } else if (mode === 'login') {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (!cred.user.emailVerified) {
          setInfo('A sua conta ainda aguarda verificação de email.');
        }
      } else {
        await sendPasswordResetEmail(auth, email.trim());
        setInfo('Enviámos as instruções de recuperação de palavra-passe para o seu email.');
      }
    } catch (err) {
      handleAuthError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setError('');
    try {
      await sendEmailVerification(auth.currentUser);
      setInfo('Novo email de verificação enviado. Verifique a sua caixa de entrada e spam.');
    } catch (err) {
      handleAuthError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setError('');
    try {
      await reload(auth.currentUser);
      if (auth.currentUser.emailVerified) {
        await auth.currentUser.getIdToken(true);
        await refreshWorkspace();
      } else {
        setError('O email ainda não aparece como verificado. Clique no link enviado para o seu email.');
      }
    } catch (err) {
      handleAuthError(err);
    } finally {
      setLoading(false);
    }
  };

  // Email verification gate when user registered via Email/Password
  if (firebaseUser && !firebaseUser.emailVerified) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-7 shadow-sm">
          <BrandLogo />
          <div className="mt-6 w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Mail className="w-6 h-6" />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-slate-900">Verifique o seu email</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Para proteger os dados do seu negócio, confirmamos a titularidade da conta{' '}
            <strong className="text-slate-900">{firebaseUser.email}</strong> antes de liberar o painel.
          </p>

          {error && (
            <p className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{error}</p>
          )}
          {info && (
            <p className="mt-4 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">{info}</p>
          )}

          <div className="mt-6 space-y-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleCheckVerified()}
              className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Já verifiquei o meu email
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleResendVerification()}
              className="w-full py-2.5 px-4 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              Reenviar email de verificação
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="w-full py-2 text-xs text-slate-500 hover:text-slate-900"
            >
              Entrar com outra conta
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4">
      <div className="max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Voltar à página inicial
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
          <BrandLogo />
          <h1 className="mt-5 font-display text-2xl font-bold text-slate-900">
            {mode === 'login'
              ? 'Entrar na sua conta'
              : mode === 'register'
                ? 'Criar conta comercial'
                : 'Recuperar palavra-passe'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {mode === 'login'
              ? 'Aceda às vendas, stock, loja online e ferramentas AI.'
              : mode === 'register'
                ? 'Comece gratuitamente com o Plano FREE.'
                : 'Receba um link seguro para redefinir a palavra-passe.'}
          </p>

          {/* Segmented Tab Switch */}
          <div className="mt-5 grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setInfo('');
              }}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setInfo('');
              }}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Registar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setError('');
                setInfo('');
              }}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                mode === 'reset' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Recuperar
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {showProviderTip && (
            <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Como ativar Email/Palavra-passe no Firebase Console:</span>
              </div>
              <p>
                Aceda a Firebase Console → Authentication → Sign-in method → Adicionar novo fornecedor → Email/Palavra-passe
                e ative-o.
              </p>
            </div>
          )}

          {info && (
            <div className="mt-4 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
              {info}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nome completo</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Maria Domingos"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  required
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@negocio.ao"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                required
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Palavra-passe</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={6}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  required
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 transition-colors"
            >
              {loading
                ? 'A processar...'
                : mode === 'login'
                  ? 'Iniciar Sessão'
                  : mode === 'register'
                    ? 'Criar Conta e Verificar Email'
                    : 'Enviar Email de Recuperação'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <div className="flex-1 h-px bg-slate-200" />
            <span>ou</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogleSignIn()}
            className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-2.5"
          >
            <KeyRound className="w-4 h-4 text-emerald-600" />
            Continuar com Google
          </button>
        </div>
      </div>
    </div>
  );
};
