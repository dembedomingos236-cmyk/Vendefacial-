export type LanguageCode = 'pt' | 'en';
export type PlanId = 'FREE' | 'PRO' | 'BUSINESS';
export type StaffRole = 'SUPER_ADMIN' | 'ADMIN' | 'MARKETING' | 'SUPPORT' | 'FINANCE';

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  country?: string;
  city?: string;
  language?: LanguageCode;
  currency?: string;
  plan: PlanId;
  aiCredits: number;
  aiUsedThisMonth: number;
  onboardingCompleted: boolean;
  consentAccepted: boolean;
  status: 'active' | 'suspended' | 'deleted_requested';
  activeBusinessId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Business {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  country: string;
  city?: string;
  currency: string;
  language?: LanguageCode;
  phone?: string;
  status: 'active' | 'suspended';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  ownerId: string;
  businessId: string;
  name: string;
  description?: string;
  category?: string;
  sku?: string;
  costPrice: number;
  salePrice: number;
  quantity: number;
  lowStockThreshold?: number;
  status: 'available' | 'out_of_stock' | 'archived';
  imageUrl?: string;
  showInStore?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductHistory {
  id: string;
  ownerId: string;
  businessId: string;
  productId: string;
  productName?: string;
  action: 'created' | 'updated' | 'stock_adjusted' | 'sale_deduction' | 'archived';
  previousQty?: number;
  newQty?: number;
  note?: string;
  createdAt?: unknown;
}

export interface SaleItem {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  lineTotal: number;
}

export interface Sale {
  id: string;
  ownerId: string;
  businessId: string;
  customerId?: string;
  customerName?: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  totalCost: number;
  grossProfit: number;
  paymentMethod: string;
  status: 'completed' | 'pending' | 'cancelled';
  notes?: string;
  saleDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Expense {
  id: string;
  ownerId: string;
  businessId: string;
  title: string;
  category: string;
  amount: number;
  expenseDate: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  ownerId: string;
  businessId: string;
  name: string;
  phone: string;
  email?: string;
  preferences?: string;
  notes?: string;
  consentWhatsApp: boolean;
  totalPurchases: number;
  totalSpent: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  ownerId: string;
  businessId: string;
  storeId: string;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  total: number;
  notes?: string;
  status: 'pending' | 'confirmed' | 'fulfilled' | 'cancelled';
  source: 'storefront' | 'whatsapp' | 'manual';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Store {
  id: string;
  ownerId: string;
  businessId: string;
  slug: string;
  name: string;
  description?: string;
  whatsapp: string;
  email?: string;
  location?: string;
  currency: string;
  logoUrl?: string;
  coverUrl?: string;
  isPublished: boolean;
  featured?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreCatalogItem {
  id: string;
  ownerId: string;
  storeId: string;
  name: string;
  description?: string;
  category?: string;
  salePrice: number;
  inStock: boolean;
  imageUrl?: string;
  updatedAt?: unknown;
}

export interface PlanConfig {
  id: PlanId;
  name: string;
  monthlyPriceKz: number;
  maxProducts: number;
  maxBusinesses: number;
  monthlyAiCredits: number;
  hideSponsoredAds: boolean;
  updatedAt?: unknown;
}

export interface Payment {
  id: string;
  ownerId: string;
  ownerEmail?: string;
  ownerName?: string;
  itemType: 'plan' | 'ai_credits' | 'store_highlight' | 'enterprise_service';
  targetPlan?: PlanId;
  creditsAmount?: number;
  amount: number;
  currency: string;
  paymentMethod: string;
  reference: string;
  proofUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  reviewedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiUsage {
  id: string;
  ownerId: string;
  businessId?: string;
  feature: 'ad_studio' | 'assistant';
  model: string;
  promptTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  creditsUsed: number;
  createdAt?: unknown;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
  createdAtIso: string;
}

export interface AiConversation {
  id: string;
  ownerId: string;
  businessId: string;
  title: string;
  messages: AiChatMessage[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Advertisement {
  id: string;
  title: string;
  description?: string;
  targetUrl?: string;
  storeSlug?: string;
  placement: 'dashboard_banner' | 'store_directory' | 'featured_store';
  status: 'active' | 'paused' | 'ended';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'alert';
  read: boolean;
  createdAt?: unknown;
}

export interface AdminRole {
  uid: string;
  email: string;
  name?: string;
  role: StaffRole;
  status: 'active' | 'suspended' | 'revoked';
  assignedBy: string;
  invitationId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminLog {
  id: string;
  actorUid: string;
  actorEmail?: string;
  actorRole: string;
  action: string;
  targetCollection?: string;
  targetId?: string;
  details?: string;
  createdAt?: unknown;
}

export interface TeamInvitation {
  id: string;
  email: string;
  role: Exclude<StaffRole, 'SUPER_ADMIN'>;
  token: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  invitedBy: string;
  expiresAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReportItem {
  id: string;
  reporterUid?: string;
  targetType: 'store' | 'user' | 'ad' | 'other';
  targetId: string;
  reason: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  resolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BusinessCommunityCategory =
  | 'Comércio e revenda'
  | 'Negócios digitais'
  | 'Agricultura'
  | 'Alimentação e restauração'
  | 'Moda e beleza'
  | 'Tecnologia'
  | 'Importação e exportação'
  | 'Marketing e publicidade'
  | 'Prestação de serviços'
  | 'Pequenos negócios'
  | 'Ideias inovadoras';

export interface BusinessIdea {
  id: string;
  authorId: string;
  authorName: string;
  authorBusinessName?: string;
  title: string;
  description: string;
  category: BusinessCommunityCategory;
  country: string;
  imageUrl?: string;
  personalExperience?: string;
  challenges?: string;
  improvementSuggestions?: string;
  howToStart?: string;
  resourcesNeeded?: string;
  firstCustomers?: string;
  isEditorial: boolean;
  featured: boolean;
  status: 'published' | 'hidden' | 'blocked';
  likesCount: number;
  commentsCount: number;
  bookmarksCount: number;
  reportsCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessIdeaComment {
  id: string;
  ideaId: string;
  parentCommentId?: string;
  authorId: string;
  authorName: string;
  authorBusinessName?: string;
  content: string;
  status: 'visible' | 'hidden';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessIdeaInteraction {
  id: string;
  ideaId: string;
  userId: string;
  createdAt?: unknown;
}

export interface BusinessIdeaReport {
  id: string;
  ideaId: string;
  ideaTitle?: string;
  reporterUid: string;
  reason: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  resolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppRoute =
  | 'landing'
  | 'auth'
  | 'onboarding'
  | 'dashboard'
  | 'products'
  | 'sales'
  | 'expenses'
  | 'customers'
  | 'ad-studio'
  | 'assistant'
  | 'store-builder'
  | 'community'
  | 'billing'
  | 'settings'
  | 'admin'
  | 'public-store'
  | 'privacy'
  | 'terms';

