import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bookmark,
  Calendar,
  Check,
  Compass,
  CornerDownRight,
  Edit3,
  Eye,
  Flag,
  Globe,
  Heart,
  ImagePlus,
  Lightbulb,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Share2,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  COMMUNITY_CATEGORIES,
  COMMUNITY_COUNTRIES,
  normalizeCommunityCountry,
} from '../../lib/community';
import {
  addIdeaComment,
  deleteOwnBusinessIdea,
  deleteOwnIdeaComment,
  ensureEditorialIdeasSeeded,
  listIdeaComments,
  listMyBusinessIdeas,
  listPublishedBusinessIdeas,
  listUserIdeaBookmarks,
  listUserIdeaLikes,
  listUserIdeaReports,
  saveBusinessIdea,
  submitIdeaReport,
  toggleIdeaBookmark,
  toggleIdeaLike,
  uploadMerchantImage,
} from '../../services/firestoreService';
import type {
  BusinessCommunityCategory,
  BusinessIdea,
  BusinessIdeaComment,
} from '../../types';

interface CommunityPageProps {
  initialIdeaId?: string;
}

type FeedTab = 'all' | 'editorial' | 'saved' | 'mine';
type SortMode = 'recent' | 'popular';

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

function formatDatePt(ts: unknown): string {
  const ms = toMillis(ts);
  if (!ms) return 'Agora mesmo';
  return new Date(ms).toLocaleDateString('pt-AO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function popularityScore(idea: BusinessIdea): number {
  return (idea.likesCount || 0) * 3 + (idea.commentsCount || 0) * 2 + (idea.bookmarksCount || 0) * 2;
}

export const CommunityPage: React.FC<CommunityPageProps> = ({ initialIdeaId }) => {
  const { firebaseUser, profile, activeBusiness } = useAuth();
  const uid = firebaseUser?.uid || '';

  const [ideas, setIdeas] = useState<BusinessIdea[]>([]);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [reportedIds, setReportedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Filters & sorting
  const [feedTab, setFeedTab] = useState<FeedTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortMode>('recent');

  // Composer modal + live preview
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerStep, setComposerStep] = useState<'edit' | 'preview'>('edit');
  const [editingIdeaId, setEditingIdeaId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<BusinessCommunityCategory>('Comércio e revenda');
  const [country, setCountry] = useState(() =>
    normalizeCommunityCountry(activeBusiness?.country || profile?.country || 'Angola')
  );
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [personalExperience, setPersonalExperience] = useState('');
  const [challenges, setChallenges] = useState('');
  const [improvementSuggestions, setImprovementSuggestions] = useState('');
  const [howToStart, setHowToStart] = useState('');
  const [resourcesNeeded, setResourcesNeeded] = useState('');
  const [firstCustomers, setFirstCustomers] = useState('');
  const [showAdvancedFields, setShowAdvancedFields] = useState(false);
  const [savingIdea, setSavingIdea] = useState(false);
  const [composerError, setComposerError] = useState('');
  const lastPublishAtRef = useRef<number>(0);

  // Detail modal, comments & moderation interactions
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(initialIdeaId || null);
  const [comments, setComments] = useState<BusinessIdeaComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [replyToComment, setReplyToComment] = useState<BusinessIdeaComment | null>(null);
  const [sendingComment, setSendingComment] = useState(false);
  const lastCommentAtRef = useRef<number>(0);

  // Share, delete confirm & report state
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingIdea, setDeletingIdea] = useState(false);
  const [reportingOpen, setReportingOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [sendingReport, setSendingReport] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Set<string>>(new Set());

  const loadCommunity = useCallback(async () => {
    if (!uid) return;
    setLoading(true);
    setError('');
    try {
      await ensureEditorialIdeasSeeded();
      const [publishedList, myList, userLikes, userBookmarks, userReports] = await Promise.all([
        listPublishedBusinessIdeas(),
        listMyBusinessIdeas(uid),
        listUserIdeaLikes(uid),
        listUserIdeaBookmarks(uid),
        listUserIdeaReports(uid),
      ]);

      const mergedMap = new Map<string, BusinessIdea>();
      for (const item of publishedList) mergedMap.set(item.id, item);
      for (const item of myList) mergedMap.set(item.id, item);

      setIdeas(Array.from(mergedMap.values()));
      setLikedIds(new Set(userLikes));
      setBookmarkedIds(new Set(userBookmarks));
      setReportedIds(new Set(userReports));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar a Comunidade de Negócios.'
      );
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    void loadCommunity();
  }, [loadCommunity]);

  useEffect(() => {
    if (initialIdeaId) {
      setSelectedIdeaId(initialIdeaId);
    }
  }, [initialIdeaId]);

  const selectedIdea = useMemo(
    () => ideas.find((i) => i.id === selectedIdeaId) || null,
    [ideas, selectedIdeaId]
  );

  const loadCommentsForIdea = useCallback(async (ideaId: string) => {
    setLoadingComments(true);
    try {
      const list = await listIdeaComments(ideaId);
      list.sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
      setComments(list);
    } catch {
      setComments([]);
    } finally {
      setLoadingComments(false);
    }
  }, []);

  useEffect(() => {
    if (selectedIdeaId) {
      void loadCommentsForIdea(selectedIdeaId);
      setReportingOpen(false);
      setReportReason('');
      setConfirmDeleteId(null);
      setReplyToComment(null);
    } else {
      setComments([]);
    }
  }, [selectedIdeaId, loadCommentsForIdea]);

  const availableCountries = useMemo(() => {
    const set = new Set<string>(COMMUNITY_COUNTRIES.map((c) => c.label));
    for (const idea of ideas) {
      if (idea.country) set.add(idea.country);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'));
  }, [ideas]);

  const filteredIdeas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = ideas.filter((idea) => {
      if (feedTab === 'editorial' && !idea.isEditorial) return false;
      if (feedTab === 'saved' && !bookmarkedIds.has(idea.id)) return false;
      if (feedTab === 'mine' && idea.authorId !== uid) return false;
      if (categoryFilter !== 'ALL' && idea.category !== categoryFilter) return false;
      if (countryFilter !== 'ALL' && idea.country !== countryFilter) return false;
      if (q) {
        const hay = [
          idea.title,
          idea.description,
          idea.category,
          idea.country,
          idea.authorName,
          idea.authorBusinessName || '',
          idea.personalExperience || '',
          idea.challenges || '',
          idea.improvementSuggestions || '',
          idea.howToStart || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'popular') {
        const diff = popularityScore(b) - popularityScore(a);
        if (diff !== 0) return diff;
      }
      const timeDiff = toMillis(b.createdAt) - toMillis(a.createdAt);
      if (timeDiff !== 0) return timeDiff;
      if (a.isEditorial !== b.isEditorial) return a.isEditorial ? -1 : 1;
      return a.id.localeCompare(b.id);
    });

    return list;
  }, [ideas, feedTab, bookmarkedIds, uid, categoryFilter, countryFilter, searchQuery, sortBy]);

  const openNewComposer = () => {
    setEditingIdeaId(null);
    setTitle('');
    setDescription('');
    setCategory('Comércio e revenda');
    setCountry(normalizeCommunityCountry(activeBusiness?.country || profile?.country || 'Angola'));
    setImageUrl('');
    setPersonalExperience('');
    setChallenges('');
    setImprovementSuggestions('');
    setHowToStart('');
    setResourcesNeeded('');
    setFirstCustomers('');
    setShowAdvancedFields(false);
    setComposerStep('edit');
    setComposerError('');
    setComposerOpen(true);
  };

  const openEditComposer = (idea: BusinessIdea) => {
    if (idea.isEditorial || idea.authorId !== uid) return;
    setEditingIdeaId(idea.id);
    setTitle(idea.title);
    setDescription(idea.description);
    setCategory(idea.category);
    setCountry(idea.country);
    setImageUrl(idea.imageUrl || '');
    setPersonalExperience(idea.personalExperience || '');
    setChallenges(idea.challenges || '');
    setImprovementSuggestions(idea.improvementSuggestions || '');
    setHowToStart(idea.howToStart || '');
    setResourcesNeeded(idea.resourcesNeeded || '');
    setFirstCustomers(idea.firstCustomers || '');
    setShowAdvancedFields(Boolean(idea.howToStart || idea.resourcesNeeded || idea.firstCustomers));
    setComposerStep('edit');
    setComposerError('');
    setSelectedIdeaId(null);
    setComposerOpen(true);
  };

  const handleImageUpload = async (file: File | null) => {
    if (!file || !uid) return;
    setComposerError('');
    setUploadingImage(true);
    try {
      const url = await uploadMerchantImage(file, uid, 'public');
      setImageUrl(url);
    } catch (err) {
      setComposerError(
        err instanceof Error ? err.message : 'Erro ao carregar a imagem para a publicação.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const validateComposer = (): string | null => {
    if (title.trim().length < 4) {
      return 'O título da ideia deve ter pelo menos 4 caracteres.';
    }
    if (description.trim().length < 10) {
      return 'A descrição completa deve ter pelo menos 10 caracteres.';
    }
    if (imageUrl.trim() && !imageUrl.trim().startsWith('https://')) {
      return 'O link da imagem deve começar por https:// ou utilize o botão de carregamento.';
    }
    if (!editingIdeaId && Date.now() - lastPublishAtRef.current < 30_000) {
      return 'Aguarde alguns segundos antes de publicar outra ideia.';
    }
    return null;
  };

  const handlePreviewClick = () => {
    const validationErr = validateComposer();
    if (validationErr) {
      setComposerError(validationErr);
      return;
    }
    setComposerError('');
    setComposerStep('preview');
  };

  const handlePublishIdea = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!uid) return;
    const validationErr = validateComposer();
    if (validationErr) {
      setComposerError(validationErr);
      return;
    }

    setSavingIdea(true);
    setComposerError('');
    try {
      const savedId = await saveBusinessIdea(
        uid,
        profile?.name || firebaseUser?.displayName || 'Comerciante',
        activeBusiness?.name,
        {
          id: editingIdeaId || undefined,
          title,
          description,
          category,
          country,
          imageUrl,
          personalExperience,
          challenges,
          improvementSuggestions,
          howToStart,
          resourcesNeeded,
          firstCustomers,
        }
      );
      if (!editingIdeaId) {
        lastPublishAtRef.current = Date.now();
      }
      setComposerOpen(false);
      setNotice(
        editingIdeaId
          ? 'Publicação atualizada com sucesso.'
          : 'A sua ideia foi publicada na Comunidade de Negócios.'
      );
      await loadCommunity();
      setSelectedIdeaId(savedId);
    } catch (err) {
      setComposerError(
        err instanceof Error ? err.message : 'Não foi possível guardar a publicação.'
      );
    } finally {
      setSavingIdea(false);
    }
  };

  const handleToggleLike = async (idea: BusinessIdea) => {
    if (!uid) return;
    const wasLiked = likedIds.has(idea.id);
    // Optimistic update
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (wasLiked) next.delete(idea.id);
      else next.add(idea.id);
      return next;
    });
    setIdeas((prev) =>
      prev.map((item) =>
        item.id === idea.id
          ? {
              ...item,
              likesCount: Math.max(0, (item.likesCount || 0) + (wasLiked ? -1 : 1)),
            }
          : item
      )
    );
    try {
      await toggleIdeaLike(idea.id, uid);
    } catch {
      await loadCommunity();
    }
  };

  const handleToggleBookmark = async (idea: BusinessIdea) => {
    if (!uid) return;
    const wasSaved = bookmarkedIds.has(idea.id);
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (wasSaved) next.delete(idea.id);
      else next.add(idea.id);
      return next;
    });
    setIdeas((prev) =>
      prev.map((item) =>
        item.id === idea.id
          ? {
              ...item,
              bookmarksCount: Math.max(0, (item.bookmarksCount || 0) + (wasSaved ? -1 : 1)),
            }
          : item
      )
    );
    try {
      await toggleIdeaBookmark(idea.id, uid);
    } catch {
      await loadCommunity();
    }
  };

  const buildShareUrl = (ideaId: string) => {
    const base = window.location.origin;
    return `${base}/#/community?idea=${encodeURIComponent(ideaId)}`;
  };

  const handleCopyShareLink = async (idea: BusinessIdea) => {
    const shareUrl = buildShareUrl(idea.id);
    try {
      await navigator.clipboard.writeText(`${idea.title} — VENDEFÁCIL AI\n${shareUrl}`);
      setCopiedId(idea.id);
      setTimeout(() => setCopiedId((prev) => (prev === idea.id ? null : prev)), 2500);
    } catch {
      setNotice(`Copie a ligação: ${shareUrl}`);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || !selectedIdea) return;
    if (commentText.trim().length < 2) {
      setError('O comentário deve ter pelo menos 2 caracteres.');
      return;
    }
    if (Date.now() - lastCommentAtRef.current < 8_000) {
      setError('Aguarde alguns segundos antes de enviar outro comentário.');
      return;
    }

    setSendingComment(true);
    setError('');
    try {
      await addIdeaComment({
        ideaId: selectedIdea.id,
        parentCommentId: replyToComment?.id,
        authorId: uid,
        authorName: profile?.name || firebaseUser?.displayName || 'Comerciante',
        authorBusinessName: activeBusiness?.name,
        content: commentText,
      });
      lastCommentAtRef.current = Date.now();
      setCommentText('');
      setReplyToComment(null);
      setIdeas((prev) =>
        prev.map((i) =>
          i.id === selectedIdea.id ? { ...i, commentsCount: (i.commentsCount || 0) + 1 } : i
        )
      );
      await loadCommentsForIdea(selectedIdea.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar comentário.');
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = async (comment: BusinessIdeaComment) => {
    if (!selectedIdea || comment.authorId !== uid) return;
    try {
      await deleteOwnIdeaComment(comment.id, selectedIdea.id);
      setIdeas((prev) =>
        prev.map((i) =>
          i.id === selectedIdea.id
            ? { ...i, commentsCount: Math.max(0, (i.commentsCount || 0) - 1) }
            : i
        )
      );
      await loadCommentsForIdea(selectedIdea.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível eliminar o comentário.');
    }
  };

  const handleDeleteOwnIdea = async (idea: BusinessIdea) => {
    if (idea.isEditorial || idea.authorId !== uid) return;
    setDeletingIdea(true);
    try {
      await deleteOwnBusinessIdea(idea.id);
      setConfirmDeleteId(null);
      setSelectedIdeaId(null);
      setNotice('A sua publicação foi eliminada.');
      await loadCommunity();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível eliminar a publicação.');
    } finally {
      setDeletingIdea(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || !selectedIdea) return;
    if (reportReason.trim().length < 4) {
      setError('Descreva o motivo da denúncia (mínimo 4 caracteres).');
      return;
    }
    setSendingReport(true);
    setError('');
    try {
      await submitIdeaReport({
        ideaId: selectedIdea.id,
        ideaTitle: selectedIdea.title,
        reporterUid: uid,
        reason: reportReason,
      });
      setReportedIds((prev) => new Set(prev).add(selectedIdea.id));
      setReportingOpen(false);
      setReportReason('');
      setNotice('Denúncia enviada à equipa de moderação do VENDEFÁCIL AI.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registar denúncia.');
    } finally {
      setSendingReport(false);
    }
  };

  const topLevelComments = useMemo(
    () => comments.filter((c) => !c.parentCommentId),
    [comments]
  );

  const repliesByParent = useMemo(() => {
    const map = new Map<string, BusinessIdeaComment[]>();
    for (const c of comments) {
      if (!c.parentCommentId) continue;
      const list = map.get(c.parentCommentId) || [];
      list.push(c);
      map.set(c.parentCommentId, list);
    }
    return map;
  }, [comments]);

  const editorialCount = useMemo(() => ideas.filter((i) => i.isEditorial).length, [ideas]);
  const savedCount = useMemo(
    () => ideas.filter((i) => bookmarkedIds.has(i.id)).length,
    [ideas, bookmarkedIds]
  );
  const myCount = useMemo(() => ideas.filter((i) => i.authorId === uid).length, [ideas, uid]);

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700">
            <Compass className="w-4 h-4" />
            <span>Rede de Empreendedores &amp; Comerciantes</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Comunidade de Negócios
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Explore modelos práticos da Equipa VENDEFÁCIL AI, partilhe as suas ideias de negócio,
            troque experiências reais e descubra novas oportunidades comerciais.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void loadCommunity()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
          <button
            type="button"
            onClick={openNewComposer}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold tracking-wide shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            PUBLICAR IDEIA
          </button>
        </div>
      </div>

      {/* Feedback banners */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="text-red-700 font-semibold">
            Fechar
          </button>
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-emerald-700 font-semibold"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Navigation Tabs + KPI Strip */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(
            [
              { id: 'all', label: `Feed Geral (${ideas.length})` },
              { id: 'editorial', label: `Equipa VENDEFÁCIL AI (${editorialCount})` },
              { id: 'saved', label: `Guardadas (${savedCount})` },
              { id: 'mine', label: `Minhas Ideias (${myCount})` },
            ] as Array<{ id: FeedTab; label: string }>
          ).map((tItem) => (
            <button
              key={tItem.id}
              type="button"
              onClick={() => setFeedTab(tItem.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                feedTab === tItem.id
                  ? 'bg-[#0F2942] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tItem.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 font-mono-tabular">
          <span>{filteredIdeas.length} resultados visíveis</span>
        </div>
      </div>

      {/* Search, Category, Country, Sort Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar ideias por palavra-chave, autor ou estratégia..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filtrar por categoria"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="ALL">Todas as categorias (11)</option>
              {COMMUNITY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              aria-label="Filtrar por país"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="ALL">Todos os países</option>
              {availableCountries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              aria-label="Ordenar publicações"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="recent">Mais recentes</option>
              <option value="popular">Mais populares</option>
            </select>
          </div>
        </div>

        {/* Category Quick Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
              categoryFilter === 'ALL'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Todas
          </button>
          {COMMUNITY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat === categoryFilter ? 'ALL' : cat)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                categoryFilter === cat
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Feed Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((skeleton) => (
            <div
              key={skeleton}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 animate-pulse"
            >
              <div className="h-4 w-40 bg-slate-200 rounded" />
              <div className="h-6 w-3/4 bg-slate-200 rounded" />
              <div className="h-16 w-full bg-slate-100 rounded" />
              <div className="h-8 w-1/2 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : filteredIdeas.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <Lightbulb className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Nenhuma ideia encontrada para os filtros selecionados
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Experimente limpar a pesquisa ou seja o primeiro empreendedor a partilhar uma estratégia
            nesta categoria.
          </p>
          <div className="pt-2 flex items-center justify-center gap-2">
            {(searchQuery || categoryFilter !== 'ALL' || countryFilter !== 'ALL' || feedTab !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('ALL');
                  setCountryFilter('ALL');
                  setFeedTab('all');
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Limpar filtros
              </button>
            )}
            <button
              type="button"
              onClick={openNewComposer}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              PUBLICAR IDEIA
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredIdeas.map((idea) => {
            const isLiked = likedIds.has(idea.id);
            const isSaved = bookmarkedIds.has(idea.id);
            const showImage = Boolean(idea.imageUrl && !brokenImages.has(idea.id));
            const shareText = encodeURIComponent(
              `Ideia de negócio no VENDEFÁCIL AI: "${idea.title}" (${idea.category})\n${buildShareUrl(idea.id)}`
            );

            return (
              <article
                key={idea.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  {/* Top Metadata Line */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {idea.isEditorial ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-[11px]">
                          <Award className="w-3.5 h-3.5 text-emerald-600" />
                          Ideia da Equipa VENDEFÁCIL AI
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-700 font-semibold">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          {idea.authorName}
                          {idea.authorBusinessName ? ` · ${idea.authorBusinessName}` : ''}
                        </span>
                      )}
                      {idea.featured && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                          <Sparkles className="w-3 h-3" />
                          Destaque
                        </span>
                      )}
                      {idea.status !== 'published' && (
                        <span className="px-2 py-0.5 rounded-md bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold">
                          {idea.status === 'blocked' ? 'Bloqueada' : 'Oculta'}
                        </span>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Calendar className="w-3 h-3" />
                      {formatDatePt(idea.createdAt)}
                    </span>
                  </div>

                  {/* Category & Country */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-600">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold">
                      {idea.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Globe className="w-3 h-3" />
                      {idea.country}
                    </span>
                  </div>

                  {/* Title & Summary */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setSelectedIdeaId(idea.id)}
                      className="text-left group"
                    >
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-emerald-700 transition-colors leading-snug">
                        {idea.title}
                      </h2>
                    </button>
                    <p className="mt-1.5 text-sm text-slate-600 line-clamp-3 leading-relaxed">
                      {idea.description}
                    </p>
                  </div>

                  {showImage && (
                    <button
                      type="button"
                      onClick={() => setSelectedIdeaId(idea.id)}
                      className="block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                    >
                      <img
                        src={idea.imageUrl}
                        alt={idea.title}
                        onError={() => setBrokenImages((prev) => new Set(prev).add(idea.id))}
                        className="w-full h-44 object-cover"
                      />
                    </button>
                  )}

                  {/* Quick Highlight Snippet */}
                  {(idea.howToStart || idea.personalExperience) && (
                    <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5 text-xs text-slate-700">
                      <span className="font-bold text-slate-900">
                        {idea.howToStart ? 'Como começar: ' : 'Experiência: '}
                      </span>
                      <span className="line-clamp-2">
                        {idea.howToStart || idea.personalExperience}
                      </span>
                    </div>
                  )}
                </div>

                {/* Bottom Action Toolbar */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleLike(idea)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        isLiked
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-rose-600 text-rose-600' : ''}`} />
                      <span className="font-mono-tabular">{idea.likesCount || 0}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedIdeaId(idea.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span className="font-mono-tabular">{idea.commentsCount || 0}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleToggleBookmark(idea)}
                      title={isSaved ? 'Remover dos favoritos' : 'Guardar ideia favorita'}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        isSaved
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${isSaved ? 'fill-emerald-600 text-emerald-600' : ''}`}
                      />
                      <span className="font-mono-tabular">{idea.bookmarksCount || 0}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyShareLink(idea)}
                      title="Copiar ligação da ideia"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      {copiedId === idea.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Copiado</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Partilhar</span>
                        </>
                      )}
                    </button>
                    <a
                      href={`https://wa.me/?text=${shareText}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                    >
                      WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => setSelectedIdeaId(idea.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#0F2942] hover:bg-slate-800 text-white text-xs font-semibold"
                    >
                      Ver detalhes
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Composer & Live Preview Modal */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  {editingIdeaId ? 'Editar Publicação' : 'Publicar Nova Ideia de Negócio'}
                </h2>
                <p className="text-xs text-slate-500">
                  Publicado em nome de <strong className="text-slate-700">{profile?.name || 'Comerciante'}</strong>
                  {activeBusiness?.name ? ` (${activeBusiness.name})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step Tabs: Escrever vs Pré-visualização */}
            <div className="px-5 pt-3 border-b border-slate-100 flex items-center gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setComposerStep('edit')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${
                  composerStep === 'edit'
                    ? 'border-emerald-600 text-emerald-700 bg-white rounded-t-lg'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                1. Escrever Conteúdo
              </button>
              <button
                type="button"
                onClick={handlePreviewClick}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${
                  composerStep === 'preview'
                    ? 'border-emerald-600 text-emerald-700 bg-white rounded-t-lg'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                2. Pré-visualização antes de publicar
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {composerError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {composerError}
                </div>
              )}

              {composerStep === 'edit' ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Título da ideia *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ex.: Serviço de entregas rápidas para lojas de roupa no bairro"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Categoria do negócio *
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as BusinessCommunityCategory)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      >
                        {COMMUNITY_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        País *
                      </label>
                      <select
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Descrição completa *
                    </label>
                    <textarea
                      required
                      rows={4}
                      maxLength={3000}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Explique como funciona o negócio, quem compra e por que razão gera valor..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  {/* Optional Image Upload or URL */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-700">
                        Imagem opcional
                      </label>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{uploadingImage ? 'A enviar imagem...' : 'Carregar ficheiro'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="hidden"
                          disabled={uploadingImage}
                          onChange={(e) => void handleImageUpload(e.target.files?.[0] || null)}
                        />
                      </label>
                    </div>
                    <input
                      type="url"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="Ou cole um link seguro de imagem (https://...)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    {imageUrl.trim().startsWith('https://') && (
                      <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-white">
                        <img
                          src={imageUrl.trim()}
                          alt="Prévia da imagem"
                          className="w-full h-36 object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setImageUrl('')}
                          className="absolute top-2 right-2 px-2 py-1 rounded-md bg-slate-900/75 text-white text-[11px] font-semibold"
                        >
                          Remover
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Experiência pessoal ou opinião
                      </label>
                      <textarea
                        rows={3}
                        maxLength={1500}
                        value={personalExperience}
                        onChange={(e) => setPersonalExperience(e.target.value)}
                        placeholder="Já testou ou observou este negócio? Partilhe o que aprendeu..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Dificuldades encontradas
                      </label>
                      <textarea
                        rows={3}
                        maxLength={1500}
                        value={challenges}
                        onChange={(e) => setChallenges(e.target.value)}
                        placeholder="Principais riscos, obstáculos ou erros a evitar..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Sugestões para melhorar o negócio
                    </label>
                    <textarea
                      rows={2}
                      maxLength={1500}
                      value={improvementSuggestions}
                      onChange={(e) => setImprovementSuggestions(e.target.value)}
                      placeholder="Que melhorias aumentam a margem de lucro ou fidelizam os clientes?"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedFields((v) => !v)}
                      className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                    >
                      {showAdvancedFields
                        ? 'Ocultar guia prático opcional'
                        : '+ Adicionar guia prático (Como começar, recursos e primeiros clientes)'}
                    </button>

                    {showAdvancedFields && (
                      <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Como começar
                          </label>
                          <textarea
                            rows={2}
                            maxLength={1500}
                            value={howToStart}
                            onChange={(e) => setHowToStart(e.target.value)}
                            placeholder="Passos práticos iniciais..."
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Materiais ou recursos necessários
                            </label>
                            <textarea
                              rows={2}
                              maxLength={1500}
                              value={resourcesNeeded}
                              onChange={(e) => setResourcesNeeded(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Como conseguir os primeiros clientes
                            </label>
                            <textarea
                              rows={2}
                              maxLength={1500}
                              value={firstCustomers}
                              onChange={(e) => setFirstCustomers(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Live Preview Pane */
                <div className="space-y-4">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
                    Pré-visualização exata de como a sua publicação aparecerá na Comunidade de Negócios.
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        {profile?.name || 'Comerciante'}
                        {activeBusiness?.name ? ` · ${activeBusiness.name}` : ''}
                      </span>
                      <span>Hoje</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="px-2.5 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold">
                        {category}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Globe className="w-3 h-3" />
                        {country}
                      </span>
                    </div>

                    <h3 className="text-xl font-extrabold text-slate-900 leading-snug">{title}</h3>
                    <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {description}
                    </p>

                    {imageUrl.trim().startsWith('https://') && (
                      <img
                        src={imageUrl.trim()}
                        alt={title}
                        className="w-full max-h-64 object-cover rounded-xl border border-slate-200"
                      />
                    )}

                    {howToStart.trim() && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                        <p className="text-xs font-bold text-slate-900 mb-1">Como começar</p>
                        <p className="text-xs text-slate-700 whitespace-pre-line">{howToStart}</p>
                      </div>
                    )}
                    {resourcesNeeded.trim() && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                        <p className="text-xs font-bold text-slate-900 mb-1">
                          Materiais ou recursos necessários
                        </p>
                        <p className="text-xs text-slate-700 whitespace-pre-line">
                          {resourcesNeeded}
                        </p>
                      </div>
                    )}
                    {firstCustomers.trim() && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                        <p className="text-xs font-bold text-slate-900 mb-1">
                          Como conseguir os primeiros clientes
                        </p>
                        <p className="text-xs text-slate-700 whitespace-pre-line">
                          {firstCustomers}
                        </p>
                      </div>
                    )}
                    {personalExperience.trim() && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                        <p className="text-xs font-bold text-slate-900 mb-1">
                          Experiência pessoal ou opinião
                        </p>
                        <p className="text-xs text-slate-700 whitespace-pre-line">
                          {personalExperience}
                        </p>
                      </div>
                    )}
                    {challenges.trim() && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                        <p className="text-xs font-bold text-slate-900 mb-1">
                          Dificuldades encontradas
                        </p>
                        <p className="text-xs text-slate-700 whitespace-pre-line">{challenges}</p>
                      </div>
                    )}
                    {improvementSuggestions.trim() && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                        <p className="text-xs font-bold text-slate-900 mb-1">
                          Sugestões para melhorar o negócio
                        </p>
                        <p className="text-xs text-slate-700 whitespace-pre-line">
                          {improvementSuggestions}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancelar
              </button>

              <div className="flex items-center gap-2">
                {composerStep === 'edit' ? (
                  <button
                    type="button"
                    onClick={handlePreviewClick}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#0F2942] text-[#0F2942] bg-white hover:bg-slate-100 text-xs font-bold"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Pré-visualizar
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setComposerStep('edit')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold"
                  >
                    Voltar a editar
                  </button>
                )}
                <button
                  type="button"
                  disabled={savingIdea || uploadingImage}
                  onClick={() => void handlePublishIdea()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {savingIdea
                    ? 'A publicar...'
                    : editingIdeaId
                      ? 'Guardar Alterações'
                      : 'Confirmar e Publicar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Idea Detail & Discussion Modal */}
      {selectedIdea && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Top Bar */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {selectedIdea.isEditorial ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                    <Award className="w-3.5 h-3.5 text-emerald-600" />
                    Ideia da Equipa VENDEFÁCIL AI
                  </span>
                ) : (
                  <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    {selectedIdea.authorName}
                    {selectedIdea.authorBusinessName ? ` · ${selectedIdea.authorBusinessName}` : ''}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                  {selectedIdea.category}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <Globe className="w-3 h-3" />
                  {selectedIdea.country}
                </span>
                <span className="text-slate-400">· {formatDatePt(selectedIdea.createdAt)}</span>
              </div>

              <button
                type="button"
                onClick={() => setSelectedIdeaId(null)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              <div className="space-y-3">
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight">
                  {selectedIdea.title}
                </h2>
                <p className="text-sm sm:text-base text-slate-700 whitespace-pre-line leading-relaxed">
                  {selectedIdea.description}
                </p>
              </div>

              {selectedIdea.imageUrl && !brokenImages.has(selectedIdea.id) && (
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={selectedIdea.imageUrl}
                    alt={selectedIdea.title}
                    onError={() =>
                      setBrokenImages((prev) => new Set(prev).add(selectedIdea.id))
                    }
                    className="w-full max-h-80 object-cover"
                  />
                </div>
              )}

              {/* Structured Sections */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {selectedIdea.howToStart && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-[#0F2942]">
                      Como começar
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {selectedIdea.howToStart}
                    </p>
                  </div>
                )}

                {selectedIdea.resourcesNeeded && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-[#0F2942]">
                      Materiais ou recursos necessários
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {selectedIdea.resourcesNeeded}
                    </p>
                  </div>
                )}

                {selectedIdea.firstCustomers && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-[#0F2942]">
                      Como conseguir os primeiros clientes
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {selectedIdea.firstCustomers}
                    </p>
                  </div>
                )}

                {selectedIdea.challenges && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-amber-800">
                      Possíveis dificuldades
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {selectedIdea.challenges}
                    </p>
                  </div>
                )}

                {selectedIdea.personalExperience && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                      Experiência pessoal ou opinião
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {selectedIdea.personalExperience}
                    </p>
                  </div>
                )}

                {selectedIdea.improvementSuggestions && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                      Sugestões para melhorar o negócio
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {selectedIdea.improvementSuggestions}
                    </p>
                  </div>
                )}
              </div>

              {/* Action Strip inside Detail */}
              <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-slate-200">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleLike(selectedIdea)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold ${
                      likedIds.has(selectedIdea.id)
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 ${likedIds.has(selectedIdea.id) ? 'fill-rose-600 text-rose-600' : ''}`}
                    />
                    Gostar ({selectedIdea.likesCount || 0})
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggleBookmark(selectedIdea)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold ${
                      bookmarkedIds.has(selectedIdea.id)
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Bookmark
                      className={`w-4 h-4 ${
                        bookmarkedIds.has(selectedIdea.id) ? 'fill-emerald-600 text-emerald-600' : ''
                      }`}
                    />
                    Guardar ({selectedIdea.bookmarksCount || 0})
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink(selectedIdea)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Share2 className="w-4 h-4" />
                    {copiedId === selectedIdea.id ? 'Ligação copiada' : 'Copiar ligação'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!selectedIdea.isEditorial && selectedIdea.authorId === uid && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditComposer(selectedIdea)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Editar
                      </button>
                      {confirmDeleteId === selectedIdea.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingIdea}
                            onClick={() => void handleDeleteOwnIdea(selectedIdea)}
                            className="px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold disabled:opacity-50"
                          >
                            {deletingIdea ? 'A eliminar...' : 'Confirmar eliminação'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(selectedIdea.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Eliminar
                        </button>
                      )}
                    </>
                  )}

                  {!selectedIdea.isEditorial && selectedIdea.authorId !== uid && (
                    <button
                      type="button"
                      disabled={reportedIds.has(selectedIdea.id)}
                      onClick={() => setReportingOpen((v) => !v)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      {reportedIds.has(selectedIdea.id) ? 'Denunciada' : 'Denunciar'}
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Abuse Report Form */}
              {reportingOpen && !reportedIds.has(selectedIdea.id) && (
                <form
                  onSubmit={(e) => void handleSubmitReport(e)}
                  className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2.5"
                >
                  <p className="text-xs font-bold text-amber-900">
                    Denunciar conteúdo impróprio ou spam
                  </p>
                  <textarea
                    rows={2}
                    required
                    maxLength={600}
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="Explique brevemente o motivo da denúncia..."
                    className="w-full px-3 py-2 rounded-lg border border-amber-300 bg-white text-xs text-slate-900"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setReportingOpen(false)}
                      className="px-3 py-1.5 rounded-lg border border-amber-300 text-xs font-semibold text-amber-900"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={sendingReport}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {sendingReport ? 'A enviar...' : 'Enviar denúncia'}
                    </button>
                  </div>
                </form>
              )}

              {/* Comments & Threaded Replies */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900">
                  Comentários e Discussão ({comments.length})
                </h3>

                <form onSubmit={(e) => void handleSubmitComment(e)} className="space-y-2">
                  {replyToComment && (
                    <div className="flex items-center justify-between rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs text-emerald-900">
                      <span>
                        A responder a <strong>{replyToComment.authorName}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setReplyToComment(null)}
                        className="text-emerald-700 font-semibold"
                      >
                        Cancelar resposta
                      </button>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={1200}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder={
                        replyToComment
                          ? `Escreva a sua resposta para ${replyToComment.authorName}...`
                          : 'Partilhe a sua opinião, experiência ou dúvida sobre esta ideia...'
                      }
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <button
                      type="submit"
                      disabled={sendingComment || commentText.trim().length < 2}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {sendingComment ? 'A enviar...' : 'Enviar'}
                    </button>
                  </div>
                </form>

                {loadingComments ? (
                  <p className="text-xs text-slate-500">A carregar comentários...</p>
                ) : topLevelComments.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">
                    Ainda não existem comentários nesta publicação. Partilhe a sua perspetiva acima.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {topLevelComments.map((comment) => {
                      const replies = repliesByParent.get(comment.id) || [];
                      return (
                        <div
                          key={comment.id}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs">
                              <span className="font-bold text-slate-900">{comment.authorName}</span>
                              {comment.authorBusinessName && (
                                <span className="text-slate-500">
                                  {' '}
                                  · {comment.authorBusinessName}
                                </span>
                              )}
                              <span className="text-slate-400">
                                {' '}
                                · {formatDatePt(comment.createdAt)}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 text-[11px]">
                              <button
                                type="button"
                                onClick={() => setReplyToComment(comment)}
                                className="font-semibold text-emerald-700 hover:text-emerald-800"
                              >
                                Responder
                              </button>
                              {comment.authorId === uid && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteComment(comment)}
                                  className="font-semibold text-red-600 hover:text-red-700"
                                >
                                  Eliminar
                                </button>
                              )}
                            </div>
                          </div>

                          <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-line">
                            {comment.content}
                          </p>

                          {replies.length > 0 && (
                            <div className="pl-4 border-l border-slate-300 space-y-2 mt-2">
                              {replies.map((reply) => (
                                <div
                                  key={reply.id}
                                  className="rounded-lg bg-white border border-slate-200 p-2.5 space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-2 text-[11px]">
                                    <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                                      <CornerDownRight className="w-3 h-3 text-emerald-600" />
                                      {reply.authorName}
                                      <span className="font-normal text-slate-400">
                                        · {formatDatePt(reply.createdAt)}
                                      </span>
                                    </span>
                                    {reply.authorId === uid && (
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteComment(reply)}
                                        className="font-semibold text-red-600 hover:text-red-700"
                                      >
                                        Eliminar
                                      </button>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-700 whitespace-pre-line">
                                    {reply.content}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
