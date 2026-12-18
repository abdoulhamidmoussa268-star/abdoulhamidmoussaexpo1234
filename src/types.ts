export type ClassLevel = '6e' | '5e' | '4e' | '3e' | '2e' | '1re' | 'Terminale';

export type SubjectName =
  | 'SVT'
  | 'Histoire-Géo'
  | 'Français'
  | 'Maths'
  | 'Physique-Chimie'
  | 'Autre';

export type PlanStructureId =
  | 'thematique'
  | 'probleme-solution'
  | 'dialectique'
  | 'chronologique';

export interface PlanPart {
  roman: 'I' | 'II' | 'III';
  title: string;
  description: string;
}

export interface PlanStructureOption {
  label: string;
  tagline: string;
  parts: PlanPart[];
}

export interface GroundedSource {
  title: string;
  url: string;
  domain: string;
  verified: boolean;
}

export interface ResearchPlanResult {
  normalizedTitle: string;
  summary: string;
  keywords: string[];
  recommendedStructure: PlanStructureId;
  structures: Record<PlanStructureId, PlanStructureOption>;
  sources: GroundedSource[];
}

export interface ExposeSection {
  roman: 'I' | 'II' | 'III';
  title: string;
  subtitle: string;
  content: string;
  keyPoints: string[];
}

export type CoverTemplateId = 'classique' | 'officiel';

export interface ExposeCoverMetadata {
  templateId: CoverTemplateId;
  country: string;
  republicTitle: string;
  motto: string;
  ministry: string;
  schoolName: string;
  departmentOrClass: string;
  subjectLabel: string;
  themeTitle: string;
  participantCount: number;
  participants: string[];
  supervisorName: string;
  academicYear: string;
}

export interface ExposeDocument {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  title: string;
  subject: string;
  classLevel: string;
  structure: PlanStructureId;
  estimatedPages: number;
  estimatedMinutes: number;
  introduction: string;
  hook: string;
  problemStatement: string;
  sections: ExposeSection[];
  conclusion: string;
  openingQuestion: string;
  sources: GroundedSource[];
  keywords: string[];
  modelUsed: string;
  qualityScore: number;
  moderationStatus: 'pending' | 'approved';
  coverMetadata?: ExposeCoverMetadata;
  createdAt?: any;
  updatedAt?: any;
}

export interface TicketPlan {
  id: string;
  name: string;
  exposesQuota: number; // -1 means strictly Unlimited (only 1 ticket allowed)
  isUnlimited: boolean;
  priceFcfa: number;
  durationDays: number;
  durationLabel: string;
  maketouProductId?: string;
}

export const DEFAULT_TICKET_PLANS: TicketPlan[] = [
  {
    id: 'ticket-1',
    name: 'Ticket Essentiel',
    exposesQuota: 1,
    isUnlimited: false,
    priceFcfa: 500,
    durationDays: 30,
    durationLabel: '1 exposé',
  },
  {
    id: 'ticket-5',
    name: 'Pack Réussite',
    exposesQuota: 5,
    isUnlimited: false,
    priceFcfa: 2000,
    durationDays: 30,
    durationLabel: '5 exposés · 1 mois',
  },
  {
    id: 'ticket-15',
    name: 'Pack Trimestre',
    exposesQuota: 15,
    isUnlimited: false,
    priceFcfa: 4500,
    durationDays: 90,
    durationLabel: '15 exposés · 3 mois',
  },
  {
    id: 'ticket-unlimited',
    name: 'Pass Illimité',
    exposesQuota: -1,
    isUnlimited: true,
    priceFcfa: 6000,
    durationDays: 30,
    durationLabel: 'Illimité · 1 mois',
  },
];

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  classLevel: ClassLevel;
  role: 'student' | 'admin';
  freeExposesRemaining: number;
  paidCredits: number;
  exposesCount: number;
  subscriptionStatus: 'none' | 'active' | 'expired';
  subscriptionPlan?: string;
  subscriptionExpiresAt?: string;
  subscriptionExposesTotal?: number; // -1 = illimité, sinon quota du ticket
  subscriptionExposesRemaining?: number; // -1 = illimité, sinon exposés restants
  activeCode?: string;
  lastTransactionId?: string;
  referredBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface ActivationCodeDoc {
  code: string;
  durationLabel: string;
  durationDays: number;
  exposesQuota?: number; // -1 = illimité, sinon nombre d'exposés
  ticketName?: string;
  status: 'available' | 'used';
  assignedStudentUid?: string;
  assignedStudentEmail?: string;
  activatedAt?: any;
  expiresAt: string;
  createdAt?: any;
}

export interface AmbassadorDoc {
  id: string;
  name: string;
  email: string;
  referralSlug: string;
  clicks: number;
  signups: number;
  commissionsFcfa: number;
  isTop: boolean;
  createdAt?: any;
}

export interface PromotionDoc {
  code: string;
  label: string;
  badgeText: string;
  discountPercent: number;
  validUntil: string;
  usedCount: number;
  active: boolean;
  createdAt?: any;
}

export interface TransactionDoc {
  id: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  exposeTitle: string;
  ticketName?: string;
  exposesQuota?: number;
  amountFcfa: number;
  method: 'Wave' | 'Orange Money' | 'Airtel Money' | 'Code Promo' | 'Maketou';
  promoCode?: string;
  maketouCartId?: string;
  maketouPaymentId?: string;
  status: 'paid';
  createdAt?: any;
}

export type AiModelId =
  | 'gemini'
  | 'freemodel'
  | 'gpt-4o'
  | 'claude-3-5-sonnet'
  | 'mistral-large';

export interface AppSettingsDoc {
  activeModel: AiModelId;
  systemPromptTemplate: string;
  requireModeration: boolean;
  waveEnabled: boolean;
  airtelEnabled: boolean;
  maketouEnabled?: boolean;
  maketouProductId?: string;
  maketouUseFreePricing?: boolean;
  pricePerExposeFcfa: number;
  unlimitedTicketPriceFcfa?: number;
  ticketPlans?: TicketPlan[];
  paymentSlug: string;
  updatedAt?: any;
}

export interface AdminSecretDoc {
  freemodelKeyName?: string;
  freemodelKey?: string;
  freemodelBaseUrl?: string;
  freemodelModel?: string;
  openaiKeyName?: string;
  openaiKey?: string;
  claudeKeyName?: string;
  claudeKey?: string;
  mistralKeyName?: string;
  mistralKey?: string;
  updatedAt?: any;
}

export const ADMIN_EMAIL = 'abdoulhamidmoussa268@gmail.com';

export const DEFAULT_PROMPT_TEMPLATE =
  "Tu es un assistant académique expert. Rédige un exposé clair et structuré sur le sujet : {sujet}.\nNiveau : {niveau} | Nombre de pages : {pages} | Matière : {matière} | Langue : {langue}\nStructure attendue : Introduction, I. Définition et contexte, II. Développement (avec exemples), III. Avantages et limites, Conclusion. Utilise un ton pédagogique, des sources vérifiées et ajoute une bibliographie en fin de document.";
