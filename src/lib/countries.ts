import type { LanguageCode } from '../types';

export interface CountryConfig {
  code: string;
  namePt: string;
  nameEn: string;
  currency: string;
  currencySymbol: string;
  timezone: string;
  defaultLanguage: LanguageCode;
  dialPrefix: string;
  paymentMethods: string[];
  billingNoticePt: string;
  billingNoticeEn: string;
}

export const AFRICAN_COUNTRIES: CountryConfig[] = [
  {
    code: 'AO',
    namePt: 'Angola',
    nameEn: 'Angola',
    currency: 'AOA',
    currencySymbol: 'Kz',
    timezone: 'Africa/Luanda',
    defaultLanguage: 'pt',
    dialPrefix: '+244',
    paymentMethods: ['Dinheiro', 'Multicaixa Express', 'Transferência Bancária', 'Pagamento Móvel', 'Outros'],
    billingNoticePt: 'Pagamentos locais validados manualmente (Multicaixa Express / Transferência IBAN).',
    billingNoticeEn: 'Local payments verified manually (Multicaixa Express / IBAN Bank Transfer).',
  },
  {
    code: 'MZ',
    namePt: 'Moçambique',
    nameEn: 'Mozambique',
    currency: 'MZN',
    currencySymbol: 'MT',
    timezone: 'Africa/Maputo',
    defaultLanguage: 'pt',
    dialPrefix: '+258',
    paymentMethods: ['Dinheiro', 'M-Pesa', 'e-Mola', 'Transferência Bancária', 'Outros'],
    billingNoticePt: 'Pagamentos via M-Pesa, e-Mola ou transferência validados manualmente.',
    billingNoticeEn: 'M-Pesa, e-Mola or bank transfer payments verified manually.',
  },
  {
    code: 'NG',
    namePt: 'Nigéria',
    nameEn: 'Nigeria',
    currency: 'NGN',
    currencySymbol: '₦',
    timezone: 'Africa/Lagos',
    defaultLanguage: 'en',
    dialPrefix: '+234',
    paymentMethods: ['Cash', 'Bank Transfer', 'POS Card', 'Mobile Money', 'Other'],
    billingNoticePt: 'Transferências bancárias locais validadas manualmente antes da ativação.',
    billingNoticeEn: 'Local bank transfers are manually verified before plan activation.',
  },
  {
    code: 'ZA',
    namePt: 'África do Sul',
    nameEn: 'South Africa',
    currency: 'ZAR',
    currencySymbol: 'R',
    timezone: 'Africa/Johannesburg',
    defaultLanguage: 'en',
    dialPrefix: '+27',
    paymentMethods: ['Cash', 'EFT Bank Transfer', 'Card / POS', 'Mobile Payment', 'Other'],
    billingNoticePt: 'Pagamentos EFT locais validados manualmente pela equipa financeira.',
    billingNoticeEn: 'Local EFT payments are manually verified by the finance team.',
  },
  {
    code: 'KE',
    namePt: 'Quénia',
    nameEn: 'Kenya',
    currency: 'KES',
    currencySymbol: 'KSh',
    timezone: 'Africa/Nairobi',
    defaultLanguage: 'en',
    dialPrefix: '+254',
    paymentMethods: ['Cash', 'M-Pesa', 'Bank Transfer', 'Card', 'Other'],
    billingNoticePt: 'Comprovativos M-Pesa e transferências validados manualmente.',
    billingNoticeEn: 'M-Pesa receipts and bank transfers verified manually.',
  },
  {
    code: 'GH',
    namePt: 'Gana',
    nameEn: 'Ghana',
    currency: 'GHS',
    currencySymbol: '₵',
    timezone: 'Africa/Accra',
    defaultLanguage: 'en',
    dialPrefix: '+233',
    paymentMethods: ['Cash', 'MTN MoMo', 'Telecel Cash', 'Bank Transfer', 'Other'],
    billingNoticePt: 'Pagamentos Mobile Money validados manualmente.',
    billingNoticeEn: 'Mobile Money payments verified manually.',
  },
  {
    code: 'TZ',
    namePt: 'Tanzânia',
    nameEn: 'Tanzania',
    currency: 'TZS',
    currencySymbol: 'TSh',
    timezone: 'Africa/Dar_es_Salaam',
    defaultLanguage: 'en',
    dialPrefix: '+255',
    paymentMethods: ['Cash', 'Mobile Money', 'Bank Transfer', 'Other'],
    billingNoticePt: 'Pagamentos locais validados manualmente.',
    billingNoticeEn: 'Local payments verified manually.',
  },
  {
    code: 'INTL',
    namePt: 'Outro País / Internacional',
    nameEn: 'Other Country / International',
    currency: 'USD',
    currencySymbol: '$',
    timezone: 'UTC',
    defaultLanguage: 'en',
    dialPrefix: '+',
    paymentMethods: ['Cash', 'Bank Transfer', 'Card', 'Mobile Payment', 'Other'],
    billingNoticePt: 'Subscrições internacionais validadas manualmente mediante comprovativo.',
    billingNoticeEn: 'International payments manually verified via submitted receipt.',
  },
];

export const BUSINESS_CATEGORIES = [
  { id: 'retail', pt: 'Loja Física / Retalho', en: 'Physical Retail Store' },
  { id: 'whatsapp', pt: 'Vendedor WhatsApp / Redes Sociais', en: 'WhatsApp & Social Seller' },
  { id: 'ecommerce', pt: 'Loja Online', en: 'Online Store' },
  { id: 'restaurant', pt: 'Restaurante / Pastelaria / Café', en: 'Restaurant / Bakery / Cafe' },
  { id: 'beauty', pt: 'Salão de Beleza / Barbearia', en: 'Beauty Salon / Barbershop' },
  { id: 'services', pt: 'Prestação de Serviços', en: 'Service Provider' },
  { id: 'grocery', pt: 'Mercearia / Minimercado', en: 'Grocery / Mini-market' },
  { id: 'fashion', pt: 'Moda, Calçado & Acessórios', en: 'Fashion & Accessories' },
  { id: 'electronics', pt: 'Eletrónica & Telecomunicações', en: 'Electronics & Telecom' },
  { id: 'other', pt: 'Outro Ramo Comercial', en: 'Other Commercial Sector' },
];

export const EXPENSE_CATEGORIES = [
  { id: 'stock', pt: 'Compra de Stock', en: 'Stock Purchase' },
  { id: 'rent', pt: 'Renda / Espaço', en: 'Rent & Space' },
  { id: 'utilities', pt: 'Energia, Água & Internet', en: 'Utilities & Internet' },
  { id: 'marketing', pt: 'Publicidade & Marketing', en: 'Marketing & Ads' },
  { id: 'salaries', pt: 'Salários & Comissões', en: 'Salaries & Commissions' },
  { id: 'transport', pt: 'Transporte & Entregas', en: 'Transport & Delivery' },
  { id: 'maintenance', pt: 'Equipamento & Manutenção', en: 'Equipment & Maintenance' },
  { id: 'other', pt: 'Outras Despesas', en: 'Other Expenses' },
];

export function getCountryByCode(code?: string): CountryConfig {
  return AFRICAN_COUNTRIES.find((c) => c.code === code) ?? AFRICAN_COUNTRIES[0];
}

export function formatMoney(amount: number, currencyCode = 'AOA'): string {
  const safeVal = Number.isFinite(amount) ? amount : 0;
  const country = AFRICAN_COUNTRIES.find((c) => c.currency === currencyCode || c.currencySymbol === currencyCode);
  const symbol = country?.currencySymbol ?? currencyCode;
  const formatted = new Intl.NumberFormat('pt-PT', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(safeVal);
  if (symbol === '$' || symbol === '₦' || symbol === 'R' || symbol === '₵') {
    return `${symbol} ${formatted}`;
  }
  return `${formatted} ${symbol}`;
}

export function normalizePhoneForWhatsApp(phone: string, dialPrefix = '+244'): string {
  const digits = phone.replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) return digits.slice(1);
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.length === 9 && dialPrefix === '+244') return `244${digits}`;
  return `${dialPrefix.replace('+', '')}${digits}`;
}

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalYearMonth(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function parseLocaleNumber(raw: string | number): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const cleaned = raw.replace(/\s+/g, '').trim();
  if (!cleaned) return 0;

  let normalized = cleaned;
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    normalized = /^\d{1,3}(,\d{3})+$/.test(cleaned)
      ? cleaned.replace(/,/g, '')
      : cleaned.replace(',', '.');
  } else if (hasDot && /^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, '');
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function isValidHttpsUrl(raw?: string): boolean {
  if (!raw || !raw.trim()) return true;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}
