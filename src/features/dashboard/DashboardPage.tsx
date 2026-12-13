import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Bot,
  Check,
  Megaphone,
  Package,
  Plus,
  Receipt,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { PerformanceChart, type ChartPoint } from '../../components/PerformanceChart';
import { useAuth } from '../../contexts/AuthContext';
import type { BusinessDataset } from '../../hooks/useBusinessData';
import { formatMoney, getLocalDateString, getLocalYearMonth } from '../../lib/countries';
import { useT } from '../../lib/i18n';
import { markNotificationRead } from '../../services/firestoreService';
import type { AppRoute } from '../../types';

interface DashboardPageProps {
  data: BusinessDataset;
  onNavigate: (route: AppRoute, storeSlug?: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ data, onNavigate }) => {
  const { profile, activeBusiness, planConfigs } = useAuth();
  const lang = profile?.language === 'en' ? 'en' : 'pt';
  const t = useT(lang);
  const currency = activeBusiness?.currency || profile?.currency || 'AOA';

  const metrics = useMemo(() => {
    const now = new Date();
    const todayStr = getLocalDateString(now);
    const monthStr = getLocalYearMonth(now);

    const validSales = data.sales.filter((s) => s.status !== 'cancelled');
    const salesToday = validSales
      .filter((s) => (s.saleDate || '').startsWith(todayStr))
      .reduce((acc, s) => acc + (s.total || 0), 0);

    const monthSalesList = validSales.filter((s) => (s.saleDate || '').startsWith(monthStr));
    const salesMonth = monthSalesList.reduce((acc, s) => acc + (s.total || 0), 0);
    const grossProfitMonth = monthSalesList.reduce((acc, s) => acc + (s.grossProfit || 0), 0);

    const expensesMonth = data.expenses
      .filter((e) => (e.expenseDate || '').startsWith(monthStr))
      .reduce((acc, e) => acc + (e.amount || 0), 0);

    const availableProducts = data.products.filter((p) => p.status === 'available' && p.quantity > 0).length;
    const lowStockProducts = data.products.filter(
      (p) => p.status !== 'archived' && p.quantity <= (p.lowStockThreshold ?? 5)
    );

    return {
      salesToday,
      salesMonth,
      grossProfitMonth,
      expensesMonth,
      netProfitMonth: grossProfitMonth - expensesMonth,
      ordersCount: data.orders.length,
      availableProducts,
      lowStockCount: lowStockProducts.length,
      lowStockProducts,
      customersCount: data.customers.length,
    };
  }, [data.sales, data.expenses, data.products, data.orders, data.customers]);

  const chartData: ChartPoint[] = useMemo(() => {
    const months: ChartPoint[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('pt-PT', { month: 'short' });

      const monthSales = data.sales.filter(
        (s) => s.status !== 'cancelled' && (s.saleDate || '').startsWith(ym)
      );
      const revenue = monthSales.reduce((sum, s) => sum + (s.total || 0), 0);
      const profit = monthSales.reduce((sum, s) => sum + (s.grossProfit || 0), 0);
      const expenses = data.expenses
        .filter((e) => (e.expenseDate || '').startsWith(ym))
        .reduce((sum, e) => sum + (e.amount || 0), 0);

      months.push({ label, revenue, expenses, profit });
    }
    return months;
  }, [data.sales, data.expenses]);

  const recentActivity = useMemo(() => {
    const items: Array<{ id: string; title: string; subtitle: string; date: string; amount?: string }> = [];
    for (const s of data.sales.slice(0, 5)) {
      items.push({
        id: s.id,
        title: `Venda · ${s.customerName || 'Cliente balcão'}`,
        subtitle: `${s.paymentMethod} · ${s.items.length} artigo(s)`,
        date: s.saleDate || '',
        amount: formatMoney(s.total, currency),
      });
    }
    for (const e of data.expenses.slice(0, 3)) {
      items.push({
        id: e.id,
        title: `Despesa · ${e.title}`,
        subtitle: e.category,
        date: e.expenseDate || '',
        amount: `- ${formatMoney(e.amount, currency)}`,
      });
    }
    for (const o of data.orders.slice(0, 3)) {
      items.push({
        id: o.id,
        title: `Encomenda Loja · ${o.customerName}`,
        subtitle: `Estado: ${o.status}`,
        date: '',
        amount: formatMoney(o.total, currency),
      });
    }
    return items.slice(0, 6);
  }, [data.sales, data.expenses, data.orders, currency]);

  const currentPlanCfg = planConfigs[profile?.plan || 'FREE'];
  const showSponsoredAd = !currentPlanCfg?.hideSponsoredAds && data.ads.some((a) => a.placement === 'dashboard_banner');
  const bannerAd = data.ads.find((a) => a.placement === 'dashboard_banner');
  const unreadNotifications = data.notifications.filter((n) => !n.read);

  const handleDismissNotification = async (notifId: string) => {
    try {
      await markNotificationRead(notifId);
      await data.reload();
    } catch {
      // Ignore silent read update failure
    }
  };

  if (data.loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-56 bg-slate-200 rounded-lg" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 bg-white border border-slate-200 rounded-xl" />
          ))}
        </div>
        <div className="h-64 bg-white border border-slate-200 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">{t.dashboard.title}</h1>
          <p className="text-sm text-slate-500">
            {activeBusiness?.name || 'Meu Negócio'} · {activeBusiness?.city || activeBusiness?.country || 'Angola'} ·{' '}
            {currency}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('sales')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t.dashboard.recordSale}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors"
          >
            <Package className="w-4 h-4" />
            {t.dashboard.addProduct}
          </button>
        </div>
      </div>

      {/* Unread Account / Billing Notifications */}
      {unreadNotifications.length > 0 && (
        <div className="space-y-2">
          {unreadNotifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-xl border p-4 flex items-start justify-between gap-3 ${
                n.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : n.type === 'warning' || n.type === 'alert'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-white border-slate-200 text-slate-800'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Bell className="w-4 h-4 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-bold">{n.title}</p>
                  <p className="text-xs opacity-90 mt-0.5">{n.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleDismissNotification(n.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white border border-current/15 text-[11px] font-semibold whitespace-nowrap shrink-0"
              >
                <Check className="w-3 h-3" />
                Marcar como lida
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Sponsored Banner (Only on plans with ads enabled and when active ad exists) */}
      {showSponsoredAd && bannerAd && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-slate-400">Conteúdo patrocinado</p>
            <p className="text-sm font-bold text-slate-900">{bannerAd.title}</p>
            {bannerAd.description && <p className="text-xs text-slate-600 mt-0.5">{bannerAd.description}</p>}
          </div>
          {bannerAd.storeSlug ? (
            <button
              type="button"
              onClick={() => onNavigate('public-store', bannerAd.storeSlug)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F2942] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Visitar Loja <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap shrink-0"
            >
              Remover anúncios no Plano PRO
            </button>
          )}
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">{t.dashboard.salesToday}</p>
          <p className="mt-2 font-mono-tabular text-xl sm:text-2xl font-bold text-slate-900">
            {formatMoney(metrics.salesToday, currency)}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">{t.dashboard.salesMonth}</p>
          <p className="mt-2 font-mono-tabular text-xl sm:text-2xl font-bold text-slate-900">
            {formatMoney(metrics.salesMonth, currency)}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">{t.dashboard.estimatedProfit}</p>
          <p className="mt-2 font-mono-tabular text-xl sm:text-2xl font-bold text-emerald-700">
            {formatMoney(metrics.grossProfitMonth, currency)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 font-mono-tabular">
            Líquido est.: {formatMoney(metrics.netProfitMonth, currency)}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">{t.dashboard.expenses}</p>
          <p className="mt-2 font-mono-tabular text-xl sm:text-2xl font-bold text-amber-700">
            {formatMoney(metrics.expensesMonth, currency)}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">{t.dashboard.orders}</p>
            <p className="mt-1 font-mono-tabular text-lg font-bold text-slate-900">{metrics.ordersCount}</p>
          </div>
          <ShoppingBag className="w-5 h-5 text-slate-400" />
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">{t.dashboard.products}</p>
            <p className="mt-1 font-mono-tabular text-lg font-bold text-slate-900">{metrics.availableProducts}</p>
          </div>
          <Package className="w-5 h-5 text-slate-400" />
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">{t.dashboard.lowStock}</p>
            <p
              className={`mt-1 font-mono-tabular text-lg font-bold ${
                metrics.lowStockCount > 0 ? 'text-amber-600' : 'text-slate-900'
              }`}
            >
              {metrics.lowStockCount}
            </p>
          </div>
          <AlertTriangle
            className={`w-5 h-5 ${metrics.lowStockCount > 0 ? 'text-amber-500' : 'text-slate-300'}`}
          />
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500">{t.dashboard.customers}</p>
            <p className="mt-1 font-mono-tabular text-lg font-bold text-slate-900">{metrics.customersCount}</p>
          </div>
          <Users className="w-5 h-5 text-slate-400" />
        </div>
      </div>

      {/* Shortcuts Grid */}
      <div className="rounded-xl bg-white border border-slate-200 p-5">
        <h2 className="text-sm font-bold text-slate-900 mb-3">{t.dashboard.quickActions}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: t.dashboard.addProduct, route: 'products' as AppRoute, icon: <Package className="w-4 h-4" /> },
            { label: t.dashboard.recordSale, route: 'sales' as AppRoute, icon: <ShoppingBag className="w-4 h-4" /> },
            { label: t.dashboard.recordExpense, route: 'expenses' as AppRoute, icon: <Receipt className="w-4 h-4" /> },
            { label: t.dashboard.createAd, route: 'ad-studio' as AppRoute, icon: <Megaphone className="w-4 h-4" /> },
            { label: t.dashboard.viewCustomers, route: 'customers' as AppRoute, icon: <Users className="w-4 h-4" /> },
            { label: t.dashboard.openAssistant, route: 'assistant' as AppRoute, icon: <Bot className="w-4 h-4" /> },
          ].map((btn) => (
            <button
              key={btn.route}
              type="button"
              onClick={() => onNavigate(btn.route)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-xs font-semibold text-slate-800 transition-colors"
            >
              <span className="text-emerald-600">{btn.icon}</span>
              <span className="truncate">{btn.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Performance Chart + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">{t.dashboard.performanceChart} (6 meses)</h2>
          <PerformanceChart data={chartData} currency={currency} />
        </div>

        <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-6 flex flex-col">
          <h2 className="text-base font-bold text-slate-900 mb-4">{t.dashboard.recentActivity}</h2>
          {recentActivity.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <p className="text-sm font-medium text-slate-700">Sem atividade registada</p>
              <p className="mt-1 text-xs text-slate-500">
                Adicione o primeiro produto ou registe uma venda para começar a acompanhar o histórico.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentActivity.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {item.subtitle} {item.date ? `· ${item.date}` : ''}
                    </p>
                  </div>
                  {item.amount && (
                    <span className="font-mono-tabular text-xs font-bold text-slate-800 whitespace-nowrap">
                      {item.amount}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {metrics.lowStockProducts.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-200">
              <p className="text-xs font-bold text-amber-700 mb-2">Alertas de Stock Baixo</p>
              <div className="space-y-1.5">
                {metrics.lowStockProducts.slice(0, 4).map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 truncate">{p.name}</span>
                    <span className="font-mono-tabular font-semibold text-amber-700">{p.quantity} un.</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
