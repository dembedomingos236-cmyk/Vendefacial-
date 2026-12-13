import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  Flag,
  Lightbulb,
  LogOut,
  Megaphone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { useAuth } from '../../contexts/AuthContext';
import { COMMUNITY_CATEGORIES, COMMUNITY_COUNTRIES } from '../../lib/community';
import { formatMoney, isValidHttpsUrl } from '../../lib/countries';
import {
  createEditorialIdeaByAdmin,
  createTeamInvitation,
  deleteBusinessIdeaByAdmin,
  fetchAdminDashboardSnapshot,
  logAdminAction,
  moderateBusinessIdeaByAdmin,
  resolveBusinessIdeaReport,
  reviewManualPayment,
  revokeTeamInvitation,
  saveAdvertisement,
  savePlanConfig,
  updateAdminRoleMember,
  updateReportResolution,
  updateStoreByAdmin,
  updateUserStatusByAdmin,
} from '../../services/firestoreService';
import type {
  AdminLog,
  AdminRole,
  Advertisement,
  AiUsage,
  AppRoute,
  Business,
  BusinessCommunityCategory,
  BusinessIdea,
  BusinessIdeaReport,
  Payment,
  PlanConfig,
  PlanId,
  ReportItem,
  StaffRole,
  Store,
  TeamInvitation,
  UserProfile,
} from '../../types';

interface AdminPageProps {
  onNavigate: (route: AppRoute, storeSlug?: string) => void;
}

type AdminTab =
  | 'overview'
  | 'payments'
  | 'plans'
  | 'users'
  | 'ads'
  | 'community'
  | 'reports'
  | 'team'
  | 'logs';

interface AdminSnapshot {
  users: UserProfile[];
  businesses: Business[];
  stores: Store[];
  payments: Payment[];
  aiUsage: AiUsage[];
  advertisements: Advertisement[];
  reports: ReportItem[];
  logs: AdminLog[];
  adminRoles: AdminRole[];
  invitations: TeamInvitation[];
  communityIdeas: BusinessIdea[];
  communityReports: BusinessIdeaReport[];
}

const ROLE_LABELS: Record<StaffRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Administrador',
  FINANCE: 'Finanças',
  MARKETING: 'Marketing',
  SUPPORT: 'Suporte',
};

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

function formatTs(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return '—';
  return new Date(ms).toLocaleString('pt-AO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AdminPage: React.FC<AdminPageProps> = ({ onNavigate }) => {
  const { firebaseUser, adminRole, planConfigs, refreshWorkspace, logout } = useAuth();
  const role: StaffRole = adminRole?.role || 'SUPPORT';

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [snapshot, setSnapshot] = useState<AdminSnapshot>({
    users: [],
    businesses: [],
    stores: [],
    payments: [],
    aiUsage: [],
    advertisements: [],
    reports: [],
    logs: [],
    adminRoles: [],
    invitations: [],
    communityIdeas: [],
    communityReports: [],
  });

  // Payment filters & rejection state
  const [payFilter, setPayFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Plan editing state
  const [editablePlans, setEditablePlans] = useState<Record<PlanId, PlanConfig>>(planConfigs);
  const [savingPlan, setSavingPlan] = useState<PlanId | null>(null);

  // Users search
  const [userSearch, setUserSearch] = useState('');

  // Ad creation state
  const [adTitle, setAdTitle] = useState('');
  const [adDesc, setAdDesc] = useState('');
  const [adPlacement, setAdPlacement] = useState<Advertisement['placement']>('dashboard_banner');
  const [adStoreSlug, setAdStoreSlug] = useState('');
  const [adTargetUrl, setAdTargetUrl] = useState('');
  const [savingAd, setSavingAd] = useState(false);

  // Report resolution state
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  // Team invitation state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<StaffRole, 'SUPER_ADMIN'>>('ADMIN');
  const [inviting, setInviting] = useState(false);
  const [lastCreatedInvite, setLastCreatedInvite] = useState<TeamInvitation | null>(null);

  // Community moderation & editorial creation state
  const [communityFilter, setCommunityFilter] = useState<'all' | 'editorial' | 'users' | 'hidden' | 'blocked'>('all');
  const [communitySearch, setCommunitySearch] = useState('');
  const [confirmDeleteIdeaId, setConfirmDeleteIdeaId] = useState<string | null>(null);
  const [commReportNotes, setCommReportNotes] = useState<Record<string, string>>({});
  const [edTitle, setEdTitle] = useState('');
  const [edDesc, setEdDesc] = useState('');
  const [edCategory, setEdCategory] = useState<BusinessCommunityCategory>('Comércio e revenda');
  const [edCountry, setEdCountry] = useState('Angola');
  const [edHowToStart, setEdHowToStart] = useState('');
  const [edResources, setEdResources] = useState('');
  const [edFirstCustomers, setEdFirstCustomers] = useState('');
  const [edChallenges, setEdChallenges] = useState('');
  const [edFeatured, setEdFeatured] = useState(true);
  const [savingEditorial, setSavingEditorial] = useState(false);

  useEffect(() => {
    setEditablePlans(planConfigs);
  }, [planConfigs]);

  const loadSnapshot = useCallback(async () => {
    if (!adminRole || adminRole.status !== 'active') return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchAdminDashboardSnapshot(role);
      setSnapshot(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar dados administrativos.');
    } finally {
      setLoading(false);
    }
  }, [adminRole, role]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  const canFinance = role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'FINANCE';
  const canMarketing = role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'MARKETING';
  const canSupport = role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'SUPPORT';
  const isSuper = role === 'SUPER_ADMIN';

  const metrics = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const newUsers7d = snapshot.users.filter((u) => toMillis(u.createdAt) >= sevenDaysAgo).length;
    const activeUsers = snapshot.users.filter((u) => u.status === 'active').length;
    const paidUsers = snapshot.users.filter((u) => u.plan !== 'FREE').length;

    const approvedPayments = snapshot.payments.filter((p) => p.status === 'approved');
    const pendingPayments = snapshot.payments.filter((p) => p.status === 'pending');
    const receivedRevenueKz = approvedPayments
      .filter((p) => p.currency === 'AOA')
      .reduce((acc, p) => acc + (p.amount || 0), 0);

    const totalAiCredits = snapshot.aiUsage.reduce((acc, a) => acc + (a.creditsUsed || 0), 0);
    const totalAiCostUsd = snapshot.aiUsage.reduce((acc, a) => acc + (a.estimatedCostUsd || 0), 0);
    const activeAds = snapshot.advertisements.filter((a) => a.status === 'active').length;
    const openReports = snapshot.reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length;
    const openCommunityReports = snapshot.communityReports.filter(
      (r) => r.status === 'open' || r.status === 'reviewing'
    ).length;

    return {
      totalUsers: snapshot.users.length,
      newUsers7d,
      activeUsers,
      totalBusinesses: snapshot.businesses.length,
      paidUsers,
      receivedRevenueKz,
      pendingPaymentsCount: pendingPayments.length,
      totalAiCredits,
      totalAiCostUsd,
      activeAds,
      openReports,
      openCommunityReports,
    };
  }, [snapshot]);

  const filteredPayments = useMemo(() => {
    return snapshot.payments
      .filter((p) => (payFilter === 'all' ? true : p.status === payFilter))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  }, [snapshot.payments, payFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return snapshot.users
      .filter((u) =>
        !q
          ? true
          : u.name.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            (u.country || '').toLowerCase().includes(q)
      )
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  }, [snapshot.users, userSearch]);

  const sortedLogs = useMemo(
    () => [...snapshot.logs].sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)),
    [snapshot.logs]
  );

  const handleReviewPayment = async (payment: Payment, decision: 'approved' | 'rejected') => {
    if (!firebaseUser) return;
    if (decision === 'rejected' && !rejectionReason.trim()) {
      setError('Indique o motivo da rejeição para notificar o comerciante.');
      return;
    }
    setProcessingId(payment.id);
    setError('');
    setNotice('');
    try {
      await reviewManualPayment({
        payment,
        decision,
        rejectionReason: decision === 'rejected' ? rejectionReason.trim() : undefined,
        reviewerUid: firebaseUser.uid,
        reviewerEmail: firebaseUser.email || '',
        reviewerRole: role,
        planConfigs,
      });
      setRejectingId(null);
      setRejectionReason('');
      setNotice(
        decision === 'approved'
          ? `Pagamento ${payment.reference} aprovado e benefícios atribuídos.`
          : `Pagamento ${payment.reference} rejeitado com justificação.`
      );
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar pagamento.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleSavePlan = async (planId: PlanId) => {
    if (!firebaseUser || !isSuper) return;
    setSavingPlan(planId);
    setError('');
    setNotice('');
    try {
      const cfg = editablePlans[planId];
      await savePlanConfig({
        id: planId,
        name: cfg.name,
        monthlyPriceKz: Math.max(0, Number(cfg.monthlyPriceKz) || 0),
        maxProducts: Math.max(1, Number(cfg.maxProducts) || 1),
        maxBusinesses: Math.max(1, Number(cfg.maxBusinesses) || 1),
        monthlyAiCredits: Math.max(0, Number(cfg.monthlyAiCredits) || 0),
        hideSponsoredAds: Boolean(cfg.hideSponsoredAds),
      });
      await logAdminAction({
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
        actorRole: role,
        action: 'PLAN_CONFIG_UPDATED',
        targetCollection: 'plan_configs',
        targetId: planId,
        details: `${cfg.monthlyPriceKz} Kz · ${cfg.maxProducts} produtos · ${cfg.monthlyAiCredits} créditos AI`,
      });
      await refreshWorkspace();
      await loadSnapshot();
      setNotice(`Plano ${planId} atualizado na plataforma.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar plano.');
    } finally {
      setSavingPlan(null);
    }
  };

  const handleToggleUserStatus = async (user: UserProfile) => {
    if (!firebaseUser || !canFinance || user.uid === firebaseUser.uid) return;
    const nextStatus = user.status === 'suspended' ? 'active' : 'suspended';
    setError('');
    setNotice('');
    try {
      await updateUserStatusByAdmin({
        targetUid: user.uid,
        status: nextStatus,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
        actorRole: role,
      });
      setNotice(`Estado de ${user.email} alterado para ${nextStatus}.`);
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao alterar estado do utilizador.');
    }
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !canMarketing || !adTitle.trim()) return;
    setSavingAd(true);
    setError('');
    setNotice('');
    try {
      await saveAdvertisement({
        title: adTitle,
        description: adDesc,
        placement: adPlacement,
        storeSlug: adStoreSlug || undefined,
        targetUrl: adTargetUrl || undefined,
        status: 'active',
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
        actorRole: role,
      });
      setAdTitle('');
      setAdDesc('');
      setAdStoreSlug('');
      setAdTargetUrl('');
      setNotice('Anúncio patrocinado publicado.');
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar anúncio.');
    } finally {
      setSavingAd(false);
    }
  };

  const handleToggleAdStatus = async (ad: Advertisement) => {
    if (!firebaseUser || !canMarketing) return;
    const nextStatus: Advertisement['status'] = ad.status === 'active' ? 'paused' : 'active';
    try {
      await saveAdvertisement({
        id: ad.id,
        title: ad.title,
        description: ad.description || '',
        placement: ad.placement,
        storeSlug: ad.storeSlug,
        targetUrl: ad.targetUrl,
        status: nextStatus,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
        actorRole: role,
      });
      setNotice(`Anúncio "${ad.title}" ${nextStatus === 'active' ? 'ativado' : 'pausado'}.`);
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar anúncio.');
    }
  };

  const handleResolveReport = async (rep: ReportItem, status: ReportItem['status']) => {
    if (!firebaseUser || !canSupport) return;
    const note = resolutionNotes[rep.id] || rep.resolutionNote || 'Analisado pela moderação.';
    try {
      await updateReportResolution({
        reportId: rep.id,
        status,
        resolutionNote: note,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
        actorRole: role,
      });
      setNotice(`Denúncia marcada como ${status}.`);
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar denúncia.');
    }
  };

  const handleCreateInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isSuper || !inviteEmail.trim()) return;
    setInviting(true);
    setError('');
    setNotice('');
    try {
      const inv = await createTeamInvitation({
        email: inviteEmail,
        role: inviteRole,
        invitedByUid: firebaseUser.uid,
        invitedByEmail: firebaseUser.email || '',
      });
      setLastCreatedInvite(inv);
      setInviteEmail('');
      setNotice(`Convite criado para ${inv.email} (${inv.role}) com validade de 7 dias.`);
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar convite.');
    } finally {
      setInviting(false);
    }
  };

  const handleMemberUpdate = async (
    member: AdminRole,
    nextRole: StaffRole,
    nextStatus: AdminRole['status']
  ) => {
    if (!firebaseUser || !isSuper) return;
    if (member.uid === firebaseUser.uid) {
      setError('Não é permitido alterar ou suspender a sua própria conta SUPER_ADMIN.');
      return;
    }
    if (nextRole === 'SUPER_ADMIN') {
      setError('A atribuição de SUPER_ADMIN a outros utilizadores está bloqueada por segurança.');
      return;
    }
    try {
      await updateAdminRoleMember({
        targetUid: member.uid,
        role: nextRole,
        status: nextStatus,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
      });
      setNotice(`Permissões de ${member.email} atualizadas.`);
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar membro.');
    }
  };

  const handleRevokeInvitation = async (inv: TeamInvitation) => {
    if (!firebaseUser || !isSuper) return;
    setError('');
    setNotice('');
    try {
      await revokeTeamInvitation({
        invitationId: inv.id,
        email: inv.email,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
      });
      setNotice(`Convite para ${inv.email} revogado.`);
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao revogar convite.');
    }
  };

  const handleModerateStore = async (store: Store, nextFeatured: boolean, nextPublished: boolean) => {
    if (!firebaseUser || !canMarketing) return;
    setError('');
    setNotice('');
    try {
      await updateStoreByAdmin({
        storeId: store.id,
        storeName: store.name,
        featured: nextFeatured,
        isPublished: nextPublished,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
        actorRole: role,
      });
      setNotice(`Loja "${store.name}" atualizada.`);
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao moderar loja.');
    }
  };

  const handleModerateCommunityIdea = async (
    idea: BusinessIdea,
    nextStatus: BusinessIdea['status'],
    nextFeatured: boolean
  ) => {
    if (!firebaseUser) return;
    setError('');
    setNotice('');
    try {
      await moderateBusinessIdeaByAdmin({
        ideaId: idea.id,
        ideaTitle: idea.title,
        status: nextStatus,
        featured: nextFeatured,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
        actorRole: role,
      });
      setNotice(`Ideia "${idea.title}" atualizada (${nextStatus}).`);
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao moderar publicação.');
    }
  };

  const handleDeleteCommunityIdea = async (idea: BusinessIdea) => {
    if (!firebaseUser) return;
    setError('');
    setNotice('');
    try {
      await deleteBusinessIdeaByAdmin({
        ideaId: idea.id,
        ideaTitle: idea.title,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
        actorRole: role,
      });
      setConfirmDeleteIdeaId(null);
      setNotice(`Publicação "${idea.title}" removida permanentemente.`);
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao eliminar publicação.');
    }
  };

  const handleCreateEditorialIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || edTitle.trim().length < 4 || edDesc.trim().length < 10) return;
    setSavingEditorial(true);
    setError('');
    setNotice('');
    try {
      await createEditorialIdeaByAdmin({
        title: edTitle,
        description: edDesc,
        category: edCategory,
        country: edCountry,
        howToStart: edHowToStart,
        resourcesNeeded: edResources,
        firstCustomers: edFirstCustomers,
        challenges: edChallenges,
        featured: edFeatured,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
        actorRole: role,
      });
      setEdTitle('');
      setEdDesc('');
      setEdHowToStart('');
      setEdResources('');
      setEdFirstCustomers('');
      setEdChallenges('');
      setNotice('Nova ideia da Equipa VENDEFÁCIL AI publicada na Comunidade de Negócios.');
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao publicar ideia editorial.');
    } finally {
      setSavingEditorial(false);
    }
  };

  const handleResolveCommunityReport = async (
    rep: BusinessIdeaReport,
    status: BusinessIdeaReport['status'],
    blockIdea = false
  ) => {
    if (!firebaseUser || !canSupport) return;
    const note = commReportNotes[rep.id] || rep.resolutionNote || 'Analisado pela moderação.';
    try {
      await resolveBusinessIdeaReport({
        reportId: rep.id,
        ideaId: rep.ideaId,
        status,
        resolutionNote: note,
        blockIdea,
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
        actorRole: role,
      });
      setNotice(
        blockIdea
          ? 'Denúncia resolvida e publicação bloqueada na Comunidade.'
          : `Denúncia marcada como ${status}.`
      );
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao resolver denúncia comunitária.');
    }
  };

  const filteredCommunityIdeas = useMemo(() => {
    const q = communitySearch.trim().toLowerCase();
    return snapshot.communityIdeas
      .filter((idea) => {
        if (communityFilter === 'editorial' && !idea.isEditorial) return false;
        if (communityFilter === 'users' && idea.isEditorial) return false;
        if (communityFilter === 'hidden' && idea.status !== 'hidden') return false;
        if (communityFilter === 'blocked' && idea.status !== 'blocked') return false;
        if (q) {
          const hay = `${idea.title} ${idea.authorName} ${idea.category} ${idea.country}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  }, [snapshot.communityIdeas, communityFilter, communitySearch]);

  const navTabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode; visible: boolean }> = [
    { id: 'overview', label: 'Visão Geral', icon: <ShieldCheck className="w-4 h-4" />, visible: true },
    { id: 'payments', label: `Pagamentos (${metrics.pendingPaymentsCount})`, icon: <CreditCard className="w-4 h-4" />, visible: canFinance },
    { id: 'plans', label: 'Planos & Preços', icon: <Sliders className="w-4 h-4" />, visible: isSuper },
    { id: 'users', label: 'Utilizadores & Empresas', icon: <Users className="w-4 h-4" />, visible: true },
    { id: 'ads', label: 'Anúncios & Destaques', icon: <Megaphone className="w-4 h-4" />, visible: canMarketing },
    {
      id: 'community',
      label: `Comunidade (${snapshot.communityIdeas.length}${
        metrics.openCommunityReports > 0 ? ` · ${metrics.openCommunityReports} den.` : ''
      })`,
      icon: <Lightbulb className="w-4 h-4" />,
      visible: true,
    },
    { id: 'reports', label: `Denúncias (${metrics.openReports})`, icon: <Flag className="w-4 h-4" />, visible: canSupport },
    { id: 'team', label: 'Equipa RBAC', icon: <UserPlus className="w-4 h-4" />, visible: isSuper },
    { id: 'logs', label: 'Auditoria', icon: <FileText className="w-4 h-4" />, visible: true },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Separate Backoffice Header */}
      <header className="sticky top-0 z-30 bg-[#0F2942] text-white border-b border-slate-800 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <BrandLogo inverted size="sm" />
          <div className="hidden sm:flex items-center gap-2 pl-4 border-l border-white/15">
            <span className="text-xs font-semibold text-emerald-300">Backoffice RBAC</span>
            <span className="px-2 py-0.5 rounded bg-white/10 text-[11px] font-mono-tabular font-semibold">
              {ROLE_LABELS[role]}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSnapshot()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Atualizar</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Painel Comercial
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/20 hover:bg-white/10 text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex items-center gap-1 overflow-x-auto py-2">
          {navTabs
            .filter((t) => t.visible)
            .map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#0F2942] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => setError('')} className="text-xs font-semibold underline">
              Fechar
            </button>
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice}</span>
            </div>
            <button type="button" onClick={() => setNotice('')} className="text-xs font-semibold underline">
              Fechar
            </button>
          </div>
        )}

        {/* TAB: OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Controlo Executivo da Plataforma</h1>
                <p className="text-sm text-slate-500">
                  Métricas reais consolidadas a partir da base de dados operacional.
                </p>
              </div>
              <span className="text-xs text-slate-500 font-medium">
                Sessão: {firebaseUser?.email}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Utilizadores Registados</p>
                <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900">{metrics.totalUsers}</p>
                <p className="mt-1 text-xs text-slate-500">
                  +{metrics.newUsers7d} nos últimos 7 dias · {metrics.activeUsers} ativos
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Empresas & Planos Pagos</p>
                <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900">{metrics.totalBusinesses}</p>
                <p className="mt-1 text-xs text-emerald-700 font-medium">
                  {metrics.paidUsers} contas PRO/BUSINESS ativas
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Receita Recebida (AOA)</p>
                <p className="mt-2 text-2xl font-bold font-mono-tabular text-emerald-700">
                  {canFinance ? formatMoney(metrics.receivedRevenueKz, 'AOA') : 'Restrito'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {canFinance ? `${metrics.pendingPaymentsCount} pagamentos pendentes` : 'Acesso reservado a Finanças/Admin'}
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Consumo & Custo Gemini</p>
                <p className="mt-2 text-2xl font-bold font-mono-tabular text-[#0F2942]">
                  {metrics.totalAiCredits} cr
                </p>
                <p className="mt-1 text-xs text-slate-500 font-mono-tabular">
                  Custo estimado: ${metrics.totalAiCostUsd.toFixed(4)} USD
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Bot className="w-4 h-4 text-emerald-600" />
                    Atividade Recente de IA
                  </h2>
                  <span className="text-xs text-slate-500">{snapshot.aiUsage.length} registos</span>
                </div>
                {snapshot.aiUsage.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">Sem chamadas de IA registadas ainda.</p>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {snapshot.aiUsage.slice(0, 8).map((u) => (
                      <div key={u.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-semibold text-slate-800">
                            {u.feature === 'ad_studio' ? 'Estúdio de Publicidade' : 'Assistente Comercial'}
                          </p>
                          <p className="text-slate-500 font-mono-tabular">
                            {u.model} · {u.promptTokens || 0} in / {u.outputTokens || 0} out
                          </p>
                        </div>
                        <div className="text-right font-mono-tabular">
                          <p className="font-semibold text-slate-900">-{u.creditsUsed} cr</p>
                          <p className="text-slate-500">${(u.estimatedCostUsd || 0).toFixed(4)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#0F2942]" />
                    Últimas Ações Administrativas
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('logs')}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Ver tudo
                  </button>
                </div>
                {sortedLogs.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">Sem registos de auditoria ainda.</p>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {sortedLogs.slice(0, 8).map((log) => (
                      <div key={log.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800">{log.action}</p>
                          <p className="text-slate-500 truncate">{log.details || log.targetId || '—'}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-medium text-slate-700">{log.actorRole}</p>
                          <p className="text-slate-400">{formatTs(log.createdAt)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB: PAYMENTS */}
        {tab === 'payments' && canFinance && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Validação Manual de Pagamentos</h2>
                <p className="text-xs text-slate-500">
                  Apenas pagamentos aprovados contabilizam receita e ativam planos ou créditos AI.
                </p>
              </div>
              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg p-1">
                {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setPayFilter(status)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                      payFilter === status ? 'bg-[#0F2942] text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {status === 'pending'
                      ? 'Pendentes'
                      : status === 'approved'
                      ? 'Aprovados'
                      : status === 'rejected'
                      ? 'Rejeitados'
                      : 'Todos'}
                  </button>
                ))}
              </div>
            </div>

            {filteredPayments.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                Nenhum pagamento encontrado neste filtro.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredPayments.map((pay) => (
                  <div key={pay.id} className="bg-white border border-slate-200 rounded-xl p-5">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {pay.ownerName || pay.ownerEmail || pay.ownerId}
                          </span>
                          <span className="text-xs text-slate-500">{pay.ownerEmail}</span>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                              pay.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700'
                                : pay.status === 'rejected'
                                ? 'bg-red-50 text-red-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {pay.status === 'approved'
                              ? 'Aprovado'
                              : pay.status === 'rejected'
                              ? 'Rejeitado'
                              : 'Pendente'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Item:{' '}
                          <strong>
                            {pay.itemType === 'plan'
                              ? `Plano ${pay.targetPlan}`
                              : pay.itemType === 'ai_credits'
                              ? `${pay.creditsAmount} Créditos AI`
                              : pay.itemType}
                          </strong>{' '}
                          · Método: {pay.paymentMethod} · Ref: <span className="font-mono-tabular">{pay.reference}</span>
                        </p>
                        <p className="text-xs text-slate-400">Submetido em {formatTs(pay.createdAt)}</p>
                        {pay.proofUrl && (
                          isValidHttpsUrl(pay.proofUrl) ? (
                            <a
                              href={pay.proofUrl.trim()}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-block text-xs font-semibold text-emerald-700 hover:underline mt-1"
                            >
                              Abrir comprovativo enviado
                            </a>
                          ) : (
                            <span className="inline-block text-xs text-amber-700 mt-1">
                              Link de comprovativo bloqueado por não usar HTTPS seguro
                            </span>
                          )
                        )}
                        {pay.rejectionReason && (
                          <p className="text-xs text-red-600 mt-1">Motivo: {pay.rejectionReason}</p>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="text-left sm:text-right mr-2">
                          <p className="text-lg font-bold font-mono-tabular text-slate-900">
                            {formatMoney(pay.amount, pay.currency)}
                          </p>
                        </div>

                        {pay.status === 'pending' && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={processingId === pay.id}
                              onClick={() => void handleReviewPayment(pay, 'approved')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Aprovar
                            </button>
                            <button
                              type="button"
                              disabled={processingId === pay.id}
                              onClick={() => {
                                setRejectingId(rejectingId === pay.id ? null : pay.id);
                                setRejectionReason('');
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Rejeitar
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {rejectingId === pay.id && (
                      <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder="Motivo obrigatório da rejeição (ex: Referência não confirmada no extrato)"
                          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                        />
                        <button
                          type="button"
                          disabled={processingId === pay.id}
                          onClick={() => void handleReviewPayment(pay, 'rejected')}
                          className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                        >
                          Confirmar Rejeição
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: PLANS */}
        {tab === 'plans' && isSuper && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Configuração Dinâmica de Planos</h2>
              <p className="text-xs text-slate-500">
                Alterações refletem imediatamente na página inicial, faturação e limites da aplicação.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {(['FREE', 'PRO', 'BUSINESS'] as PlanId[]).map((planId) => {
                const cfg = editablePlans[planId];
                return (
                  <div key={planId} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-slate-900">{planId}</h3>
                      <span className="text-xs font-mono-tabular font-semibold text-emerald-700">
                        {formatMoney(cfg.monthlyPriceKz, 'AOA')}/mês
                      </span>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Preço Mensal (Kz)</label>
                        <input
                          type="number"
                          min={0}
                          value={cfg.monthlyPriceKz}
                          onChange={(e) =>
                            setEditablePlans((prev) => ({
                              ...prev,
                              [planId]: { ...prev[planId], monthlyPriceKz: Number(e.target.value) },
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Máx. Produtos</label>
                        <input
                          type="number"
                          min={1}
                          value={cfg.maxProducts}
                          onChange={(e) =>
                            setEditablePlans((prev) => ({
                              ...prev,
                              [planId]: { ...prev[planId], maxProducts: Number(e.target.value) },
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Máx. Negócios</label>
                        <input
                          type="number"
                          min={1}
                          value={cfg.maxBusinesses}
                          onChange={(e) =>
                            setEditablePlans((prev) => ({
                              ...prev,
                              [planId]: { ...prev[planId], maxBusinesses: Number(e.target.value) },
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Créditos AI Mensais</label>
                        <input
                          type="number"
                          min={0}
                          value={cfg.monthlyAiCredits}
                          onChange={(e) =>
                            setEditablePlans((prev) => ({
                              ...prev,
                              [planId]: { ...prev[planId], monthlyAiCredits: Number(e.target.value) },
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-tabular"
                        />
                      </div>
                      <label className="flex items-center gap-2 pt-1 font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cfg.hideSponsoredAds}
                          onChange={(e) =>
                            setEditablePlans((prev) => ({
                              ...prev,
                              [planId]: { ...prev[planId], hideSponsoredAds: e.target.checked },
                            }))
                          }
                          className="rounded border-slate-300 text-emerald-600"
                        />
                        Ocultar anúncios patrocinados
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={savingPlan === planId}
                      onClick={() => void handleSavePlan(planId)}
                      className="w-full py-2.5 rounded-lg bg-[#0F2942] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {savingPlan === planId ? 'A guardar...' : `Guardar Plano ${planId}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB: USERS & BUSINESSES */}
        {tab === 'users' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Utilizadores e Negócios</h2>
                <p className="text-xs text-slate-500">
                  Consulta operacional de contas registadas e estabelecimentos ativos.
                </p>
              </div>
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Pesquisar por nome, email ou país..."
                className="w-full sm:w-72 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Comerciante</th>
                      <th className="px-4 py-3 font-semibold">País / Cidade</th>
                      <th className="px-4 py-3 font-semibold">Plano</th>
                      <th className="px-4 py-3 font-semibold">Créditos AI</th>
                      <th className="px-4 py-3 font-semibold">Estado</th>
                      {canFinance && <th className="px-4 py-3 font-semibold text-right">Ação</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => (
                      <tr key={u.uid} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{u.name}</p>
                          <p className="text-slate-500">{u.email}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {u.country || '—'} {u.city ? `· ${u.city}` : ''}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#0F2942]">{u.plan}</td>
                        <td className="px-4 py-3 font-mono-tabular">
                          {u.aiCredits} disp. ({u.aiUsedThisMonth || 0} usados)
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded font-semibold ${
                              u.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        {canFinance && (
                          <td className="px-4 py-3 text-right">
                            {u.uid !== firebaseUser?.uid && (
                              <button
                                type="button"
                                onClick={() => void handleToggleUserStatus(u)}
                                className="px-2.5 py-1 rounded border border-slate-300 text-xs font-semibold hover:bg-slate-100"
                              >
                                {u.status === 'suspended' ? 'Reativar' : 'Suspender'}
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
                <Building2 className="w-4 h-4 text-emerald-600" />
                Negócios Registados ({snapshot.businesses.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {snapshot.businesses.map((b) => (
                  <div key={b.id} className="border border-slate-200 rounded-lg p-3 text-xs">
                    <p className="font-bold text-slate-900">{b.name}</p>
                    <p className="text-slate-500">
                      {b.category} · {b.country} {b.city ? `(${b.city})` : ''}
                    </p>
                    <p className="text-slate-400 mt-1 font-mono-tabular">Moeda: {b.currency}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB: ADS */}
        {tab === 'ads' && canMarketing && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleCreateAd}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit"
            >
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-600" />
                Criar Anúncio / Destaque
              </h2>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Título da Campanha</label>
                  <input
                    type="text"
                    required
                    value={adTitle}
                    onChange={(e) => setAdTitle(e.target.value)}
                    placeholder="Ex: Destaque Loja Kilamba Modas"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Descrição</label>
                  <textarea
                    rows={3}
                    value={adDesc}
                    onChange={(e) => setAdDesc(e.target.value)}
                    placeholder="Mensagem curta exibida nos banners ou diretório..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Posição</label>
                  <select
                    value={adPlacement}
                    onChange={(e) => setAdPlacement(e.target.value as Advertisement['placement'])}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="dashboard_banner">Banner no Dashboard (Plano FREE)</option>
                    <option value="store_directory">Diretório de Lojas</option>
                    <option value="featured_store">Loja em Destaque</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Slug da Loja (opcional)</label>
                  <input
                    type="text"
                    value={adStoreSlug}
                    onChange={(e) => setAdStoreSlug(e.target.value)}
                    placeholder="ex: minha-loja-abcd"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">URL Externa (opcional)</label>
                  <input
                    type="url"
                    value={adTargetUrl}
                    onChange={(e) => setAdTargetUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingAd}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingAd ? 'A publicar...' : 'Publicar Anúncio'}
              </button>
            </form>

            <div className="lg:col-span-2 space-y-6">
              <div className="space-y-3">
                <h2 className="text-base font-bold text-slate-900">Campanhas Patrocinadas</h2>
                {snapshot.advertisements.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                    Nenhum anúncio criado ainda.
                  </div>
                ) : (
                  snapshot.advertisements.map((ad) => (
                    <div
                      key={ad.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-slate-900">{ad.title}</p>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                              ad.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {ad.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{ad.description}</p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Posição: {ad.placement} {ad.storeSlug ? `· /loja/${ad.storeSlug}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleAdStatus(ad)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-100 shrink-0"
                      >
                        {ad.status === 'active' ? 'Pausar' : 'Ativar'}
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-3">
                <h2 className="text-base font-bold text-slate-900">
                  Moderação e Destaque de Lojas ({snapshot.stores.length})
                </h2>
                {snapshot.stores.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                    Nenhuma loja criada ainda.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {snapshot.stores.map((st) => (
                      <div
                        key={st.id}
                        className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-slate-900">{st.name}</p>
                            {st.featured && (
                              <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">
                                Destaque
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded font-semibold ${
                                st.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {st.isPublished ? 'Publicada' : 'Rascunho'}
                            </span>
                          </div>
                          <p className="text-slate-500 mt-0.5">
                            /loja/{st.slug} · {st.location || 'Sem localização'} · {st.whatsapp}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleModerateStore(st, !st.featured, st.isPublished)}
                            className={`px-3 py-1.5 rounded-lg border font-semibold ${
                              st.featured
                                ? 'border-amber-300 bg-amber-50 text-amber-900'
                                : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {st.featured ? 'Remover Destaque' : 'Destacar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleModerateStore(st, Boolean(st.featured), !st.isPublished)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
                          >
                            {st.isPublished ? 'Despublicar' : 'Publicar'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB: COMMUNITY MODERATION */}
        {tab === 'community' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Publish New Editorial Idea */}
              <form
                onSubmit={(e) => void handleCreateEditorialIdea(e)}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5 h-fit"
              >
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Publicar Ideia da Equipa VENDEFÁCIL AI
                  </h2>
                  <p className="text-xs text-slate-500">
                    Publicação oficial permanente com selo editorial da equipa.
                  </p>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Título *</label>
                    <input
                      type="text"
                      required
                      minLength={4}
                      maxLength={140}
                      value={edTitle}
                      onChange={(e) => setEdTitle(e.target.value)}
                      placeholder="Ex.: IDEIA 11 — Clube semanal de compras"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Categoria *</label>
                      <select
                        value={edCategory}
                        onChange={(e) => setEdCategory(e.target.value as BusinessCommunityCategory)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                      >
                        {COMMUNITY_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">País *</label>
                      <select
                        value={edCountry}
                        onChange={(e) => setEdCountry(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
                      >
                        {COMMUNITY_COUNTRIES.map((c) => (
                          <option key={c.code} value={c.label}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Descrição *</label>
                    <textarea
                      required
                      minLength={10}
                      rows={3}
                      maxLength={3000}
                      value={edDesc}
                      onChange={(e) => setEdDesc(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Como começar</label>
                    <textarea
                      rows={2}
                      value={edHowToStart}
                      onChange={(e) => setEdHowToStart(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Materiais ou recursos necessários
                    </label>
                    <textarea
                      rows={2}
                      value={edResources}
                      onChange={(e) => setEdResources(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Como conseguir os primeiros clientes
                    </label>
                    <textarea
                      rows={2}
                      value={edFirstCustomers}
                      onChange={(e) => setEdFirstCustomers(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Possíveis dificuldades
                    </label>
                    <textarea
                      rows={2}
                      value={edChallenges}
                      onChange={(e) => setEdChallenges(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <label className="flex items-center gap-2 font-semibold text-slate-700 pt-1">
                    <input
                      type="checkbox"
                      checked={edFeatured}
                      onChange={(e) => setEdFeatured(e.target.checked)}
                    />
                    Destacar publicação no feed
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingEditorial}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {savingEditorial ? 'A publicar...' : 'Publicar Ideia Editorial'}
                </button>
              </form>

              {/* Moderation Queue */}
              <div className="lg:col-span-2 space-y-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'Todas' },
                        { id: 'editorial', label: 'Equipa VENDEFÁCIL AI' },
                        { id: 'users', label: 'Utilizadores Reais' },
                        { id: 'hidden', label: 'Ocultas' },
                        { id: 'blocked', label: 'Bloqueadas' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setCommunityFilter(f.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                          communityFilter === f.id
                            ? 'bg-[#0F2942] text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={communitySearch}
                    onChange={(e) => setCommunitySearch(e.target.value)}
                    placeholder="Filtrar publicações..."
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>

                {filteredCommunityIdeas.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                    Nenhuma publicação comunitária corresponde ao filtro.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredCommunityIdeas.map((idea) => (
                      <div
                        key={idea.id}
                        className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              {idea.isEditorial ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                                  Equipa VENDEFÁCIL AI
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold">
                                  Utilizador: {idea.authorName}
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-slate-600">
                                {idea.category} · {idea.country}
                              </span>
                              {idea.featured && (
                                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">
                                  Destaque
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded font-semibold ${
                                  idea.status === 'published'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : idea.status === 'blocked'
                                      ? 'bg-red-50 text-red-700'
                                      : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {idea.status}
                              </span>
                            </div>
                            <p className="text-sm font-bold text-slate-900">{idea.title}</p>
                            <p className="text-slate-600 line-clamp-2">{idea.description}</p>
                            <p className="text-[11px] text-slate-400 font-mono-tabular">
                              {idea.likesCount || 0} gostos · {idea.commentsCount || 0} comentários ·{' '}
                              {idea.bookmarksCount || 0} guardadas · {idea.reportsCount || 0}{' '}
                              denúncias · {formatTs(idea.createdAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() =>
                              void handleModerateCommunityIdea(
                                idea,
                                idea.status,
                                !idea.featured
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold hover:bg-slate-50"
                          >
                            {idea.featured ? 'Remover Destaque' : 'Destacar'}
                          </button>

                          {idea.status !== 'published' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleModerateCommunityIdea(
                                  idea,
                                  'published',
                                  idea.featured
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                            >
                              Aprovar / Publicar
                            </button>
                          )}

                          {idea.status === 'published' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleModerateCommunityIdea(idea, 'hidden', false)
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-amber-300 text-amber-800 font-semibold hover:bg-amber-50"
                            >
                              Ocultar
                            </button>
                          )}

                          {idea.status !== 'blocked' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleModerateCommunityIdea(idea, 'blocked', false)
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 font-semibold hover:bg-red-50"
                            >
                              Bloquear
                            </button>
                          )}

                          {confirmDeleteIdeaId === idea.id ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleDeleteCommunityIdea(idea)}
                                className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-semibold"
                              >
                                Confirmar Remoção
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteIdeaId(null)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold"
                              >
                                Cancelar
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteIdeaId(idea.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-red-700 font-semibold hover:bg-red-50 ml-auto"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Eliminar
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Community Abuse Reports */}
            {canSupport && (
              <div className="space-y-3">
                <h3 className="text-base font-bold text-slate-900">
                  Denúncias da Comunidade ({snapshot.communityReports.length} · {metrics.openCommunityReports} em aberto)
                </h3>
                {snapshot.communityReports.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                    Nenhuma denúncia comunitária registada.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {snapshot.communityReports.map((rep) => (
                      <div
                        key={rep.id}
                        className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-900">
                              {rep.ideaTitle || rep.ideaId}
                            </span>
                            <span className="mx-2 text-slate-300">·</span>
                            <span className="text-slate-500">
                              Denunciante: {rep.reporterUid}
                            </span>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700">
                            {rep.status}
                          </span>
                        </div>
                        <p className="text-sm text-slate-800">{rep.reason}</p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={commReportNotes[rep.id] ?? rep.resolutionNote ?? ''}
                            onChange={(e) =>
                              setCommReportNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                            }
                            placeholder="Nota de moderação..."
                            className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleResolveCommunityReport(rep, 'resolved', false)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                            >
                              Resolver
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleResolveCommunityReport(rep, 'resolved', true)}
                              className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold"
                            >
                              Bloquear Ideia
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleResolveCommunityReport(rep, 'dismissed', false)}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold"
                            >
                              Arquivar
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB: REPORTS */}
        {tab === 'reports' && canSupport && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Moderação e Denúncias</h2>
              <p className="text-xs text-slate-500">
                Denúncias enviadas por clientes nas lojas públicas ou utilizadores da plataforma.
              </p>
            </div>
            {snapshot.reports.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                Nenhuma denúncia registada.
              </div>
            ) : (
              <div className="space-y-3">
                {snapshot.reports.map((rep) => (
                  <div key={rep.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold uppercase text-[#0F2942]">{rep.targetType}</span>
                        <span className="mx-2 text-slate-300">·</span>
                        <span className="text-xs font-mono-tabular text-slate-600">{rep.targetId}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-semibold ${
                          rep.status === 'open'
                            ? 'bg-amber-50 text-amber-700'
                            : rep.status === 'resolved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {rep.status}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800">{rep.reason}</p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={resolutionNotes[rep.id] ?? rep.resolutionNote ?? ''}
                        onChange={(e) =>
                          setResolutionNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                        }
                        placeholder="Nota interna de resolução..."
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleResolveReport(rep, 'resolved')}
                          className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Resolver
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleResolveReport(rep, 'dismissed')}
                          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-100"
                        >
                          Arquivar
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: TEAM RBAC */}
        {tab === 'team' && isSuper && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleCreateInvitation}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit"
            >
              <h2 className="text-base font-bold text-slate-900">Convidar Membro da Equipa</h2>
              <p className="text-xs text-slate-500">
                O colaborador recebe acesso ao iniciar sessão com o mesmo email verificado dentro de 7 dias.
              </p>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email do Colaborador</label>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="colaborador@empresa.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Função RBAC</label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as Exclude<StaffRole, 'SUPER_ADMIN'>)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="ADMIN">ADMIN (Gestão Operacional)</option>
                    <option value="FINANCE">FINANCE (Pagamentos & Receitas)</option>
                    <option value="MARKETING">MARKETING (Anúncios & Lojas)</option>
                    <option value="SUPPORT">SUPPORT (Denúncias & Suporte)</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={inviting}
                className="w-full py-2.5 rounded-lg bg-[#0F2942] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
              >
                {inviting ? 'A gerar convite...' : 'Gerar Convite Seguro'}
              </button>

              {lastCreatedInvite && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 space-y-1">
                  <p className="font-bold">Convite ativo (expira em 7 dias)</p>
                  <p>Email: {lastCreatedInvite.email}</p>
                  <p className="font-mono-tabular break-all text-[11px]">
                    Link: {window.location.origin}/#/auth?invite={lastCreatedInvite.token}
                  </p>
                </div>
              )}
            </form>

            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Equipa Administrativa Ativa</h3>
                <div className="divide-y divide-slate-100">
                  {snapshot.adminRoles.map((member) => {
                    const isSelf = member.uid === firebaseUser?.uid;
                    return (
                      <div
                        key={member.uid}
                        className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-900">
                            {member.name || member.email} {isSelf ? '(Você)' : ''}
                          </p>
                          <p className="text-slate-500">{member.email}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            disabled={isSelf || member.role === 'SUPER_ADMIN'}
                            value={member.role}
                            onChange={(e) =>
                              void handleMemberUpdate(member, e.target.value as StaffRole, member.status)
                            }
                            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                          >
                            {member.role === 'SUPER_ADMIN' && <option value="SUPER_ADMIN">SUPER_ADMIN</option>}
                            <option value="ADMIN">ADMIN</option>
                            <option value="FINANCE">FINANCE</option>
                            <option value="MARKETING">MARKETING</option>
                            <option value="SUPPORT">SUPPORT</option>
                          </select>

                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleMemberUpdate(
                                  member,
                                  member.role,
                                  member.status === 'active' ? 'suspended' : 'active'
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-semibold hover:bg-slate-100"
                            >
                              {member.status === 'active' ? 'Suspender' : 'Reativar'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Histórico de Convites</h3>
                {snapshot.invitations.length === 0 ? (
                  <p className="text-xs text-slate-500">Sem convites emitidos ainda.</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {snapshot.invitations.map((inv) => (
                      <div key={inv.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-900">{inv.email}</p>
                          <p className="text-slate-500">
                            {inv.role} · Expira em {new Date(inv.expiresAtMs).toLocaleDateString('pt-AO')}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                            {inv.status}
                          </span>
                          {inv.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => void handleRevokeInvitation(inv)}
                              className="px-2.5 py-1 rounded border border-red-200 text-red-700 font-semibold hover:bg-red-50"
                            >
                              Revogar
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB: AUDIT LOGS */}
        {tab === 'logs' && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">Registo Imutável de Auditoria</h2>
              <p className="text-xs text-slate-500">
                Todas as aprovações financeiras, alterações de plano, permissões e moderações ficam registadas.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Data</th>
                    <th className="px-4 py-3 font-semibold">Responsável</th>
                    <th className="px-4 py-3 font-semibold">Ação</th>
                    <th className="px-4 py-3 font-semibold">Alvo / Detalhes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                        Sem registos de auditoria disponíveis.
                      </td>
                    </tr>
                  ) : (
                    sortedLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatTs(log.createdAt)}</td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{log.actorEmail || log.actorUid}</p>
                          <p className="text-[11px] text-slate-500">{log.actorRole}</p>
                        </td>
                        <td className="px-4 py-3 font-mono-tabular font-semibold text-[#0F2942]">{log.action}</td>
                        <td className="px-4 py-3 text-slate-600">{log.details || log.targetId || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
