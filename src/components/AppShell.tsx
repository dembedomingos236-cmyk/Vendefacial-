import React, { useState } from 'react';
import {
  Bot,
  CreditCard,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Receipt,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useT } from '../lib/i18n';
import type { AppRoute } from '../types';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ currentRoute, onNavigate, children }) => {
  const { profile, businesses, activeBusiness, switchBusiness, adminRole, logout } = useAuth();
  const lang = profile?.language === 'en' ? 'en' : 'pt';
  const t = useT(lang);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const isStaff = Boolean(adminRole && adminRole.status === 'active');

  const navItems: Array<{ route: AppRoute; label: string; icon: React.ReactNode }> = [
    { route: 'dashboard', label: t.sidebar.dashboard, icon: <LayoutDashboard className="w-4 h-4" /> },
    { route: 'sales', label: t.sidebar.sales, icon: <ShoppingBag className="w-4 h-4" /> },
    { route: 'products', label: t.sidebar.products, icon: <Package className="w-4 h-4" /> },
    { route: 'expenses', label: t.sidebar.expenses, icon: <Receipt className="w-4 h-4" /> },
    { route: 'customers', label: t.sidebar.customers, icon: <Users className="w-4 h-4" /> },
    { route: 'ad-studio', label: t.sidebar.adStudio, icon: <Megaphone className="w-4 h-4" /> },
    { route: 'assistant', label: t.sidebar.assistant, icon: <Bot className="w-4 h-4" /> },
    { route: 'store-builder', label: t.sidebar.store, icon: <Store className="w-4 h-4" /> },
    { route: 'community', label: t.sidebar.community, icon: <Lightbulb className="w-4 h-4" /> },
    { route: 'billing', label: t.sidebar.billing, icon: <CreditCard className="w-4 h-4" /> },
    { route: 'settings', label: t.sidebar.settings, icon: <Settings className="w-4 h-4" /> },
  ];

  const handleNav = (route: AppRoute) => {
    onNavigate(route);
    setMobileMoreOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-68 shrink-0 flex-col bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="px-5 py-4 border-b border-slate-200">
          <button type="button" onClick={() => handleNav('dashboard')} className="text-left">
            <BrandLogo size="sm" />
          </button>
        </div>

        {/* Business Switcher */}
        <div className="px-4 py-3 border-b border-slate-100">
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Negócio ativo</label>
          {businesses.length > 0 ? (
            <select
              value={activeBusiness?.id || ''}
              onChange={(e) => void switchBusiness(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.currency})
                </option>
              ))}
            </select>
          ) : (
            <p className="text-xs text-slate-500">Sem negócio selecionado</p>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {navItems.map((item) => {
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                  active
                    ? 'bg-emerald-50 text-emerald-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className={active ? 'text-emerald-600' : 'text-slate-400'}>{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          {isStaff && (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold text-[#0F2942] bg-slate-100 hover:bg-slate-200 transition-colors mt-2"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span className="truncate">{t.sidebar.admin}</span>
            </button>
          )}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Plano {profile?.plan || 'FREE'}</span>
            <span className="font-mono-tabular font-semibold text-emerald-700">
              {profile?.aiCredits ?? 0} {t.common.credits}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => void logout()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t.sidebar.logout}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Mobile Top Bar (<= 52px) */}
        <header className="md:hidden sticky top-0 z-30 h-13 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 flex items-center justify-between gap-3">
          <button type="button" onClick={() => handleNav('dashboard')}>
            <BrandLogo size="sm" />
          </button>
          <div className="flex items-center gap-2">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => handleNav('billing')}
              className="text-xs font-mono-tabular font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg"
            >
              {profile?.aiCredits ?? 0} AI
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 md:px-8 md:py-7 pb-24 md:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Android / Mobile Bottom Thumb Navigation (<= 56px height) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 h-14 pb-safe grid grid-cols-5 items-center">
        {[
          { route: 'dashboard' as AppRoute, label: 'Início', icon: <LayoutDashboard className="w-5 h-5" /> },
          { route: 'sales' as AppRoute, label: 'Vendas', icon: <ShoppingBag className="w-5 h-5" /> },
          { route: 'products' as AppRoute, label: 'Produtos', icon: <Package className="w-5 h-5" /> },
          { route: 'assistant' as AppRoute, label: 'IA', icon: <Bot className="w-5 h-5" /> },
        ].map((tab) => {
          const active = currentRoute === tab.route;
          return (
            <button
              key={tab.route}
              type="button"
              onClick={() => handleNav(tab.route)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                active ? 'text-emerald-600 font-semibold' : 'text-slate-500'
              }`}
            >
              {tab.icon}
              <span className="text-[10px] leading-none">{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
            mobileMoreOpen ? 'text-emerald-600 font-semibold' : 'text-slate-500'
          }`}
        >
          <Menu className="w-5 h-5" />
          <span className="text-[10px] leading-none">Mais</span>
        </button>
      </nav>

      {/* Mobile Drawer Sheet for Additional Modules */}
      {mobileMoreOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end">
          <div className="w-full bg-white rounded-t-3xl p-5 pb-8 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-sm font-bold text-slate-900">{activeBusiness?.name || 'VENDEFÁCIL AI'}</p>
                <p className="text-xs text-slate-500">
                  Plano {profile?.plan || 'FREE'} · {profile?.aiCredits ?? 0} créditos AI
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {businesses.length > 1 && (
              <div className="mb-4">
                <select
                  value={activeBusiness?.id || ''}
                  onChange={(e) => void switchBusiness(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800"
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.currency})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {navItems.map((item) => (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`min-h-[48px] flex items-center gap-2.5 px-3 py-3 rounded-xl border text-left text-xs font-semibold ${
                    currentRoute === item.route
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <span className="text-emerald-600">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
              {isStaff && (
                <button
                  type="button"
                  onClick={() => handleNav('admin')}
                  className="col-span-2 min-h-[48px] flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-[#0F2942] text-white text-xs font-semibold"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  {t.sidebar.admin}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => void logout()}
              className="mt-4 w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
            >
              <LogOut className="w-4 h-4" />
              {t.sidebar.logout}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
