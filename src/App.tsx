import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, UserCheck, WifiOff } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AdminPage } from './features/admin/AdminPage';
import { AdStudioPage } from './features/ai-studio/AdStudioPage';
import { AssistantPage } from './features/assistant/AssistantPage';
import { BillingPage } from './features/billing/BillingPage';
import { CommunityPage } from './features/community/CommunityPage';
import { CustomersPage } from './features/customers/CustomersPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { ExpensesPage } from './features/expenses/ExpensesPage';
import { ProductsPage } from './features/products/ProductsPage';
import { SalesPage } from './features/sales/SalesPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { StoreBuilderPage } from './features/store/StoreBuilderPage';
import { useBusinessData } from './hooks/useBusinessData';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { AuthPage } from './pages/AuthPage';
import { LandingPage } from './pages/LandingPage';
import { LegalPages } from './pages/LegalPages';
import { OnboardingPage } from './pages/OnboardingPage';
import { PublicStorePage } from './pages/PublicStorePage';
import { acceptTeamInvitation } from './services/firestoreService';
import type { AppRoute } from './types';

function parseLocationRoute(): { route: AppRoute; storeSlug: string; ideaId: string } {
  if (typeof window === 'undefined') return { route: 'landing', storeSlug: '', ideaId: '' };

  const rawHashFull = window.location.hash.replace(/^#/, '');
  const [rawHash, hashQuery] = rawHashFull.split('?');
  const rawPath = window.location.pathname;
  const target = rawHash && rawHash !== '/' ? rawHash : rawPath;
  const params = new URLSearchParams(hashQuery || window.location.search || '');
  const ideaId = params.get('idea') || '';

  const storeMatch = target.match(/^\/?loja\/([a-zA-Z0-9\-]+)\/?$/);
  if (storeMatch) {
    return { route: 'public-store', storeSlug: storeMatch[1].toLowerCase(), ideaId: '' };
  }

  const normalized = target.replace(/^\/+/, '').replace(/\/+$/, '');
  const validRoutes: AppRoute[] = [
    'landing',
    'auth',
    'onboarding',
    'dashboard',
    'products',
    'sales',
    'expenses',
    'customers',
    'ad-studio',
    'assistant',
    'store-builder',
    'community',
    'billing',
    'settings',
    'admin',
    'privacy',
    'terms',
  ];

  if (normalized === 'comunidade' || normalized === 'community') {
    return { route: 'community', storeSlug: '', ideaId };
  }
  if (normalized === 'privacidade' || normalized === 'privacy') {
    return { route: 'privacy', storeSlug: '', ideaId: '' };
  }
  if (normalized === 'termos' || normalized === 'terms') {
    return { route: 'terms', storeSlug: '', ideaId: '' };
  }
  if (validRoutes.includes(normalized as AppRoute)) {
    return { route: normalized as AppRoute, storeSlug: '', ideaId };
  }
  return { route: 'landing', storeSlug: '', ideaId: '' };
}

const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div className="bg-amber-600 text-white text-xs font-semibold px-4 py-2 flex items-center justify-center gap-2 z-50 relative">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Ligação offline. Algumas operações serão sincronizadas assim que a internet voltar.</span>
    </div>
  );
};

const PendingInviteBanner: React.FC = () => {
  const { firebaseUser, profile, pendingInvitations, refreshWorkspace } = useAuth();
  const [accepting, setAccepting] = useState(false);

  if (!firebaseUser || pendingInvitations.length === 0) return null;
  const inv = pendingInvitations[0];

  const handleAccept = async () => {
    setAccepting(true);
    try {
      await acceptTeamInvitation(
        inv,
        firebaseUser.uid,
        profile?.name || firebaseUser.displayName || 'Equipa VENDEFÁCIL AI'
      );
      await refreshWorkspace();
    } catch (err) {
      console.error(err);
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex items-start gap-2.5 text-xs text-emerald-900">
        <UserCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">Convite administrativo pendente ({inv.role})</p>
          <p className="text-emerald-800">
            A sua conta foi convidada para integrar a equipa de administração do VENDEFÁCIL AI.
          </p>
        </div>
      </div>
      <button
        type="button"
        disabled={accepting}
        onClick={() => void handleAccept()}
        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 disabled:opacity-50"
      >
        {accepting ? 'A aceitar...' : 'Aceitar Convite'}
      </button>
    </div>
  );
};

const WorkspaceRouter: React.FC<{
  route: AppRoute;
  initialIdeaId?: string;
  onNavigate: (route: AppRoute, storeSlug?: string) => void;
}> = ({ route, initialIdeaId, onNavigate }) => {
  const data = useBusinessData();

  return (
    <AppShell currentRoute={route} onNavigate={(r) => onNavigate(r)}>
      <PendingInviteBanner />
      {data.error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {data.error}
        </div>
      )}
      {route === 'dashboard' && <DashboardPage data={data} onNavigate={onNavigate} />}
      {route === 'products' && <ProductsPage data={data} />}
      {route === 'sales' && <SalesPage data={data} />}
      {route === 'expenses' && <ExpensesPage data={data} />}
      {route === 'customers' && <CustomersPage data={data} />}
      {route === 'ad-studio' && <AdStudioPage data={data} />}
      {route === 'assistant' && <AssistantPage data={data} />}
      {route === 'store-builder' && <StoreBuilderPage data={data} onNavigate={onNavigate} />}
      {route === 'community' && <CommunityPage initialIdeaId={initialIdeaId} />}
      {route === 'billing' && <BillingPage />}
      {route === 'settings' && <SettingsPage data={data} onNavigate={(r) => onNavigate(r)} />}
    </AppShell>
  );
};

const AppContent: React.FC = () => {
  const { authReady, firebaseUser, profile, adminRole, logout } = useAuth();
  const initial = parseLocationRoute();
  const [route, setRoute] = useState<AppRoute>(initial.route);
  const [storeSlug, setStoreSlug] = useState<string>(initial.storeSlug);
  const [ideaId, setIdeaId] = useState<string>(initial.ideaId);

  const navigate = useCallback((nextRoute: AppRoute, nextSlug?: string) => {
    setRoute(nextRoute);
    if (nextRoute !== 'community') {
      setIdeaId('');
    }
    if (nextRoute === 'public-store' && nextSlug) {
      setStoreSlug(nextSlug);
      window.location.hash = `#/loja/${nextSlug}`;
    } else if (nextRoute === 'landing') {
      window.location.hash = '#/';
    } else if (nextRoute === 'privacy') {
      window.location.hash = '#/privacidade';
    } else if (nextRoute === 'terms') {
      window.location.hash = '#/termos';
    } else {
      window.location.hash = `#/${nextRoute}`;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const syncFromUrl = () => {
      const parsed = parseLocationRoute();
      setRoute(parsed.route);
      if (parsed.storeSlug) setStoreSlug(parsed.storeSlug);
      setIdeaId(parsed.ideaId);
    };
    window.addEventListener('hashchange', syncFromUrl);
    window.addEventListener('popstate', syncFromUrl);
    return () => {
      window.removeEventListener('hashchange', syncFromUrl);
      window.removeEventListener('popstate', syncFromUrl);
    };
  }, []);

  // Public routes never block on auth
  if (route === 'public-store' && storeSlug) {
    return <PublicStorePage slug={storeSlug} onExit={() => navigate('landing')} />;
  }

  if (route === 'privacy' || route === 'terms') {
    return (
      <LegalPages
        mode={route}
        onBack={() => navigate(firebaseUser && profile?.onboardingCompleted ? 'dashboard' : 'landing')}
        onNavigate={(r) => navigate(r)}
      />
    );
  }

  if (route === 'landing') {
    return <LandingPage onNavigate={navigate} />;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-9 h-9 rounded-full border-3 border-emerald-600 border-t-transparent animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">A carregar o seu espaço comercial...</p>
        </div>
      </div>
    );
  }

  // Private route gating: requires signed-in + verified email
  if (!firebaseUser || !firebaseUser.emailVerified) {
    return <AuthPage onNavigate={(r) => navigate(r)} />;
  }

  // Redirect away from auth if already verified
  const effectiveRoute: AppRoute = route === 'auth' ? 'dashboard' : route;

  if (profile?.status === 'suspended') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Conta temporariamente suspensa</h1>
          <p className="text-sm text-slate-600">
            Contacte o suporte técnico caso considere que esta suspensão ocorreu por engano.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full py-2.5 rounded-lg bg-[#0F2942] text-white text-sm font-semibold"
          >
            Terminar Sessão
          </button>
        </div>
      </div>
    );
  }

  // Admin backoffice accessible to verified active staff
  if (effectiveRoute === 'admin') {
    if (adminRole && adminRole.status === 'active') {
      return <AdminPage onNavigate={navigate} />;
    }
    if (!profile?.onboardingCompleted) {
      return <OnboardingPage onNavigate={(r) => navigate(r)} />;
    }
    return <WorkspaceRouter route="dashboard" onNavigate={navigate} />;
  }

  if (!profile?.onboardingCompleted || effectiveRoute === 'onboarding') {
    return <OnboardingPage onNavigate={(r) => navigate(r)} />;
  }

  return <WorkspaceRouter route={effectiveRoute} initialIdeaId={ideaId} onNavigate={navigate} />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <OfflineBanner />
        <AppContent />
      </AuthProvider>
    </ErrorBoundary>
  );
}
