import type { PlanConfig, PlanId } from '../types';

export const DEFAULT_PLAN_CONFIGS: Record<PlanId, PlanConfig> = {
  FREE: {
    id: 'FREE',
    name: 'FREE',
    monthlyPriceKz: 0,
    maxProducts: 25,
    maxBusinesses: 1,
    monthlyAiCredits: 10,
    hideSponsoredAds: false,
  },
  PRO: {
    id: 'PRO',
    name: 'PRO',
    monthlyPriceKz: 2000,
    maxProducts: 300,
    maxBusinesses: 2,
    monthlyAiCredits: 120,
    hideSponsoredAds: true,
  },
  BUSINESS: {
    id: 'BUSINESS',
    name: 'BUSINESS',
    monthlyPriceKz: 5000,
    maxProducts: 5000,
    maxBusinesses: 10,
    monthlyAiCredits: 500,
    hideSponsoredAds: true,
  },
};

export const AI_CREDIT_PACKS = [
  { id: 'pack_50', credits: 50, priceKz: 1000, labelPt: '50 Créditos AI', labelEn: '50 AI Credits' },
  { id: 'pack_200', credits: 200, priceKz: 3000, labelPt: '200 Créditos AI', labelEn: '200 AI Credits' },
  { id: 'pack_600', credits: 600, priceKz: 7500, labelPt: '600 Créditos AI', labelEn: '600 AI Credits' },
];
