import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = 'abdoulhamidmoussa268@gmail.com';
const SECRETS_FILE = path.resolve(__dirname, '.provider-secrets.json');
const MAKETOU_ORDERS_FILE = path.resolve(__dirname, '.maketou-orders.json');
const FIREBASE_CONFIG_FILE = path.resolve(__dirname, 'firebase-applet-config.json');
const MAKETOU_API_BASE = 'https://api.maketou.net';

interface ServerProviderConfig {
  activeModel: string;
  freemodelKey: string;
  freemodelBaseUrl: string;
  freemodelModel: string;
  speedDefaultMigrated?: boolean;
  openaiKey: string;
  claudeKey: string;
  mistralKey: string;
  maketouApiKey: string;
  maketouProductId: string;
  maketouUseFreePricing: boolean;
}

const DEFAULT_PROVIDER_CONFIG: ServerProviderConfig = {
  activeModel: 'gemini',
  freemodelKey: process.env.FREEMODEL_API_KEY || '',
  freemodelBaseUrl: 'https://freemodel.in/v1',
  freemodelModel: 'gpt-6-luna',
  speedDefaultMigrated: true,
  openaiKey: process.env.OPENAI_API_KEY || '',
  claudeKey: process.env.ANTHROPIC_API_KEY || '',
  mistralKey: process.env.MISTRAL_API_KEY || '',
  maketouApiKey: process.env.MAKETOU_API_KEY || '',
  maketouProductId: process.env.MAKETOU_DEFAULT_PRODUCT_ID || '',
  maketouUseFreePricing: true,
};

function loadProviderConfig(): ServerProviderConfig {
  try {
    if (fs.existsSync(SECRETS_FILE)) {
      const raw = fs.readFileSync(SECRETS_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      const merged: ServerProviderConfig = { ...DEFAULT_PROVIDER_CONFIG, ...parsed };
      if (!merged.maketouApiKey && process.env.MAKETOU_API_KEY) {
        merged.maketouApiKey = process.env.MAKETOU_API_KEY;
      }
      if (!merged.maketouProductId && process.env.MAKETOU_DEFAULT_PRODUCT_ID) {
        merged.maketouProductId = process.env.MAKETOU_DEFAULT_PRODUCT_ID;
      }
      if (
        merged.freemodelModel === 'gpt-4o-mini' ||
        merged.freemodelModel === 'deepseek-v4.1-flash-1017'
      ) {
        merged.freemodelModel = 'gpt-6-luna';
        merged.speedDefaultMigrated = true;
        saveProviderConfig(merged);
      }
      return merged;
    }
  } catch (err) {
    console.warn('Could not read .provider-secrets.json:', err);
  }
  return { ...DEFAULT_PROVIDER_CONFIG };
}

function saveProviderConfig(cfg: ServerProviderConfig): void {
  try {
    fs.writeFileSync(SECRETS_FILE, JSON.stringify(cfg, null, 2), 'utf8');
  } catch (err) {
    console.error('Could not write .provider-secrets.json:', err);
  }
}

let serverProviders: ServerProviderConfig = loadProviderConfig();

interface FirebaseRuntimeConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

function readFirebaseConfig(): FirebaseRuntimeConfig {
  try {
    if (fs.existsSync(FIREBASE_CONFIG_FILE)) {
      const cfg = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_FILE, 'utf8'));
      return {
        projectId: String(cfg.projectId || ''),
        apiKey: String(cfg.apiKey || ''),
        firestoreDatabaseId: String(cfg.firestoreDatabaseId || '(default)'),
      };
    }
  } catch {
    // ignore
  }
  return { projectId: '', apiKey: '', firestoreDatabaseId: '(default)' };
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  idToken: string;
}

async function verifyUserBearer(
  authHeader: string | undefined
): Promise<VerifiedFirebaseUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  const { apiKey } = readFirebaseConfig();
  if (!idToken || !apiKey) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const user = data?.users?.[0];
    if (!user || user.emailVerified !== true || !user.localId || !user.email) {
      return null;
    }
    return {
      uid: String(user.localId),
      email: String(user.email),
      displayName: String(user.displayName || String(user.email).split('@')[0] || 'Élève Exposé+'),
      emailVerified: true,
      idToken,
    };
  } catch {
    return null;
  }
}

async function verifyAdminBearer(authHeader: string | undefined): Promise<boolean> {
  const user = await verifyUserBearer(authHeader);
  return Boolean(user && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
}

function decodeFirestoreValue(val: any): any {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return String(val.stringValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('arrayValue' in val) {
    const vals = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
    return vals.map(decodeFirestoreValue);
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDocument(docJson: any): Record<string, any> | null {
  const fields = docJson?.fields;
  if (!fields || typeof fields !== 'object') return null;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

async function firestoreGetDoc(
  collectionPath: string,
  docId: string,
  idToken: string
): Promise<Record<string, any> | null> {
  const { projectId, firestoreDatabaseId } = readFirebaseConfig();
  if (!projectId) return null;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(
    firestoreDatabaseId
  )}/documents/${collectionPath}/${encodeURIComponent(docId)}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore read error (${res.status}): ${errText}`);
  }
  const json = await res.json();
  return decodeFirestoreDocument(json);
}

async function firestoreCommitWrites(writes: any[], idToken: string): Promise<void> {
  const { projectId, firestoreDatabaseId } = readFirebaseConfig();
  if (!projectId) {
    throw new Error('Configuration Firebase manquante côté serveur.');
  }
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents:commit`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ writes }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore commit error (${res.status}): ${errText}`);
  }
}

interface MaketouOrderRecord {
  cartId: string;
  studentUid: string;
  studentEmail: string;
  studentName: string;
  ticketId: string;
  ticketName: string;
  exposesQuota: number;
  isUnlimited: boolean;
  durationDays: number;
  amountFcfa: number;
  promoCode?: string;
  status: 'waiting_payment' | 'completed' | 'abandoned' | 'payment_failed';
  paymentId?: string;
  activatedAt?: string;
  createdAt: string;
}

function loadMaketouOrders(): Record<string, MaketouOrderRecord> {
  try {
    if (fs.existsSync(MAKETOU_ORDERS_FILE)) {
      return JSON.parse(fs.readFileSync(MAKETOU_ORDERS_FILE, 'utf8'));
    }
  } catch {
    // ignore
  }
  return {};
}

function saveMaketouOrders(orders: Record<string, MaketouOrderRecord>): void {
  try {
    fs.writeFileSync(MAKETOU_ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf8');
  } catch (err) {
    console.error('Could not write .maketou-orders.json:', err);
  }
}

let maketouOrders: Record<string, MaketouOrderRecord> = loadMaketouOrders();
let cachedMaketouWebhookPubKey: string | null = null;

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entryValue]) => entryValue !== undefined)
    .sort(([left], [right]) => left.localeCompare(right));
  return `{${entries
    .map(([key, entryValue]) => `${JSON.stringify(key)}:${canonicalJson(entryValue)}`)
    .join(',')}}`;
}

async function getMaketouWebhookPublicKey(): Promise<string | null> {
  if (cachedMaketouWebhookPubKey) return cachedMaketouWebhookPubKey;
  try {
    const res = await fetch(`${MAKETOU_API_BASE}/api/v1/stores/cart/webhook-signing-key`);
    if (!res.ok) return null;
    const data = await res.json();
    if (typeof data?.publicKey === 'string' && data.publicKey.includes('BEGIN PUBLIC KEY')) {
      cachedMaketouWebhookPubKey = data.publicKey;
      return cachedMaketouWebhookPubKey;
    }
  } catch {
    // ignore
  }
  return null;
}

function verifyMaketouSignature(
  body: unknown,
  signatureHeader: string | undefined,
  publicKeyPem: string
): boolean {
  if (!signatureHeader) return false;
  const timestamp = signatureHeader.match(/t=(\d+)/)?.[1];
  const signature = signatureHeader.match(/v1=([^,]+)/)?.[1];
  if (!timestamp || !signature) return false;
  const ageInSeconds = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (ageInSeconds > 300) return false;
  try {
    return crypto.verify(
      null,
      Buffer.from(`${timestamp}.${canonicalJson(body)}`),
      crypto.createPublicKey(publicKeyPem),
      Buffer.from(signature, 'base64')
    );
  } catch {
    return false;
  }
}

const DEFAULT_FALLBACK_TICKETS = [
  { id: 'ticket-1', name: 'Ticket Essentiel', exposesQuota: 1, isUnlimited: false, priceFcfa: 500, durationDays: 30 },
  { id: 'ticket-5', name: 'Pack Réussite', exposesQuota: 5, isUnlimited: false, priceFcfa: 2000, durationDays: 30 },
  { id: 'ticket-15', name: 'Pack Trimestre', exposesQuota: 15, isUnlimited: false, priceFcfa: 4500, durationDays: 90 },
  { id: 'ticket-unlimited', name: 'Pass Illimité', exposesQuota: -1, isUnlimited: true, priceFcfa: 6000, durationDays: 30 },
];

function getEffectiveMaketouApiKey(): string {
  return (serverProviders.maketouApiKey || process.env.MAKETOU_API_KEY || '').trim();
}

function sanitizeOriginUrl(candidate: string | undefined): string {
  const candidates = [candidate, process.env.APP_URL].filter(Boolean) as string[];
  for (const raw of candidates) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        return parsed.origin;
      }
    } catch {
      // ignore
    }
  }
  return `http://localhost:${PORT}`;
}

async function activateCompletedMaketouCart(
  cart: any,
  user: VerifiedFirebaseUser
): Promise<{
  activated: boolean;
  alreadyActivated: boolean;
  ticketName: string;
  exposesQuota: number;
  isUnlimited: boolean;
  amountFcfa: number;
  expiresAt: string;
  nextRemaining: number;
}> {
  const cartId = String(cart.id || '');
  const existingOrder = maketouOrders[cartId];
  const meta = cart.meta && typeof cart.meta === 'object' ? cart.meta : {};

  const ticketName = String(
    existingOrder?.ticketName || meta.ticketName || 'Ticket Exposé+'
  ).slice(0, 60);
  const rawQuota =
    existingOrder?.exposesQuota !== undefined
      ? existingOrder.exposesQuota
      : meta.exposesQuota !== undefined
        ? Number(meta.exposesQuota)
        : 1;
  const isUnlimited =
    existingOrder?.isUnlimited === true || Number(rawQuota) === -1;
  const exposesQuota = isUnlimited ? -1 : Math.max(1, Math.round(Number(rawQuota) || 1));
  const durationDays = Math.max(
    1,
    Math.round(Number(existingOrder?.durationDays || meta.durationDays || 30))
  );
  const amountFcfa = Math.max(
    0,
    Math.round(Number(existingOrder?.amountFcfa ?? meta.amountFcfa ?? 500))
  );
  const promoCode = String(existingOrder?.promoCode || meta.promoCode || '')
    .trim()
    .toUpperCase();

  const safeCartSlug = cartId.replace(/[^a-zA-Z0-9_-]/g, '');
  const txId = `MKT-${safeCartSlug}`.slice(0, 64);

  const existingTx = await firestoreGetDoc('transactions', txId, user.idToken);
  const userDoc = await firestoreGetDoc('users', user.uid, user.idToken);

  if (existingTx) {
    if (maketouOrders[cartId]) {
      maketouOrders[cartId] = {
        ...maketouOrders[cartId],
        status: 'completed',
        paymentId: cart.paymentId ? String(cart.paymentId) : maketouOrders[cartId].paymentId,
        activatedAt: maketouOrders[cartId].activatedAt || new Date().toISOString(),
      };
      saveMaketouOrders(maketouOrders);
    }
    return {
      activated: true,
      alreadyActivated: true,
      ticketName,
      exposesQuota,
      isUnlimited,
      amountFcfa,
      expiresAt: String(userDoc?.subscriptionExpiresAt || ''),
      nextRemaining: Number(userDoc?.subscriptionExposesRemaining ?? exposesQuota),
    };
  }

  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + durationDays);
  const formattedExpiry = expiryDate.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const prevRemaining =
    userDoc?.subscriptionStatus === 'active' &&
    typeof userDoc?.subscriptionExposesRemaining === 'number' &&
    userDoc.subscriptionExposesRemaining > 0
      ? userDoc.subscriptionExposesRemaining
      : 0;
  const prevTotal =
    userDoc?.subscriptionStatus === 'active' &&
    typeof userDoc?.subscriptionExposesTotal === 'number' &&
    userDoc.subscriptionExposesTotal > 0
      ? userDoc.subscriptionExposesTotal
      : 0;

  const nextRemaining = isUnlimited ? -1 : prevRemaining + exposesQuota;
  const nextTotal = isUnlimited ? -1 : prevTotal + exposesQuota;

  const { projectId, firestoreDatabaseId } = readFirebaseConfig();
  const docPrefix = `projects/${projectId}/databases/${firestoreDatabaseId}/documents`;

  const txFields: Record<string, any> = {
    id: { stringValue: txId },
    studentUid: { stringValue: user.uid },
    studentName: { stringValue: user.displayName.slice(0, 100) },
    studentEmail: { stringValue: user.email.slice(0, 160) },
    exposeTitle: {
      stringValue: `${ticketName} (${isUnlimited ? 'Illimité' : `${exposesQuota} exposé(s)`})`.slice(0, 200),
    },
    ticketName: { stringValue: ticketName },
    exposesQuota: { integerValue: String(exposesQuota) },
    amountFcfa: { integerValue: String(amountFcfa) },
    method: { stringValue: 'Maketou' },
    maketouCartId: { stringValue: cartId.slice(0, 128) },
    status: { stringValue: 'paid' },
  };
  if (cart.paymentId) {
    txFields.maketouPaymentId = { stringValue: String(cart.paymentId).slice(0, 128) };
  }
  if (promoCode) {
    txFields.promoCode = { stringValue: promoCode.slice(0, 32) };
  }

  const writes: any[] = [
    {
      update: {
        name: `${docPrefix}/transactions/${txId}`,
        fields: txFields,
      },
      currentDocument: { exists: false },
      updateTransforms: [
        { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
      ],
    },
    {
      update: {
        name: `${docPrefix}/users/${user.uid}`,
        fields: {
          subscriptionStatus: { stringValue: 'active' },
          subscriptionPlan: { stringValue: ticketName },
          subscriptionExpiresAt: { stringValue: formattedExpiry },
          subscriptionExposesTotal: { integerValue: String(nextTotal) },
          subscriptionExposesRemaining: { integerValue: String(nextRemaining) },
          lastTransactionId: { stringValue: txId },
        },
      },
      updateMask: {
        fieldPaths: [
          'subscriptionStatus',
          'subscriptionPlan',
          'subscriptionExpiresAt',
          'subscriptionExposesTotal',
          'subscriptionExposesRemaining',
          'lastTransactionId',
        ],
      },
      currentDocument: { exists: true },
      updateTransforms: [
        { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
      ],
    },
  ];

  if (promoCode) {
    const promoDoc = await firestoreGetDoc('promotions', promoCode, user.idToken).catch(() => null);
    if (promoDoc && promoDoc.active === true) {
      writes.push({
        transform: {
          document: `${docPrefix}/promotions/${promoCode}`,
          fieldTransforms: [
            { fieldPath: 'usedCount', increment: { integerValue: '1' } },
          ],
        },
      });
    }
  }

  await firestoreCommitWrites(writes, user.idToken);

  maketouOrders[cartId] = {
    ...(existingOrder || {
      cartId,
      studentUid: user.uid,
      studentEmail: user.email,
      studentName: user.displayName,
      ticketId: String(meta.ticketId || 'maketou-ticket'),
      ticketName,
      exposesQuota,
      isUnlimited,
      durationDays,
      amountFcfa,
      createdAt: new Date().toISOString(),
    }),
    status: 'completed',
    paymentId: cart.paymentId ? String(cart.paymentId) : existingOrder?.paymentId,
    activatedAt: new Date().toISOString(),
  };
  saveMaketouOrders(maketouOrders);

  return {
    activated: true,
    alreadyActivated: false,
    ticketName,
    exposesQuota,
    isUnlimited,
    amountFcfa,
    expiresAt: formattedExpiry,
    nextRemaining,
  };
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface GroundedSource {
  title: string;
  url: string;
  domain: string;
  verified: boolean;
}

function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return 'source-web.org';
  }
}

function extractSourcesFromInteraction(interaction: any): GroundedSource[] {
  const byUrl = new Map<string, GroundedSource>();
  for (const step of interaction?.steps ?? []) {
    if (step?.type === 'model_output') {
      for (const block of step?.content ?? []) {
        if (block?.type === 'text') {
          for (const ann of block?.annotations ?? []) {
            if (ann?.type === 'url_citation' && ann?.url && !byUrl.has(ann.url)) {
              const domain = extractDomain(ann.url);
              byUrl.set(ann.url, {
                title: ann.title || domain,
                url: ann.url,
                domain,
                verified: true,
              });
            }
          }
        }
      }
    }
  }
  return Array.from(byUrl.values()).slice(0, 8);
}

function parseJsonPayload<T>(rawText: string | undefined): T {
  const cleaned = (rawText || '').trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : cleaned;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  const jsonSlice =
    firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;
  return JSON.parse(jsonSlice) as T;
}

async function fetchFreeModelCatalog(baseUrl: string, apiKey: string): Promise<string[]> {
  try {
    const cleanBase = baseUrl.replace(/\/+$/, '');
    const modelsUrl = cleanBase.endsWith('/chat/completions')
      ? cleanBase.replace(/\/chat\/completions$/, '/models')
      : `${cleanBase}/models`;
    const res = await fetch(modelsUrl, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const list: Array<{ id?: string; type?: string }> = Array.isArray(data?.data) ? data.data : [];
    return list
      .filter((m) => m?.id && (!m.type || m.type === 'chat'))
      .map((m) => String(m.id));
  } catch {
    return [];
  }
}

function isTransientError(status: number, bodyText: string): boolean {
  if ([408, 429, 500, 502, 503, 504].includes(status)) return true;
  const lower = bodyText.toLowerCase();
  return (
    lower.includes('stream_interrupted') ||
    lower.includes('please retry') ||
    lower.includes('timeout') ||
    lower.includes('bad gateway') ||
    lower.includes('temporarily') ||
    lower.includes('overloaded')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// FreeModel limits accounts to 3 concurrent requests; serialize to max 2 in-flight per server
let freeModelActiveCount = 0;
const freeModelWaitQueue: Array<() => void> = [];
const MAX_FREEMODEL_CONCURRENT = 2;

async function withFreeModelSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (freeModelActiveCount >= MAX_FREEMODEL_CONCURRENT) {
    await new Promise<void>((resolve) => freeModelWaitQueue.push(resolve));
  }
  freeModelActiveCount += 1;
  try {
    return await fn();
  } finally {
    freeModelActiveCount = Math.max(0, freeModelActiveCount - 1);
    const next = freeModelWaitQueue.shift();
    if (next) next();
  }
}

const PREFERRED_FREEMODEL_ORDER = [
  'gpt-6-luna',
  'deepseek-v4.1-flash-1017',
  'claude-haiku-5.5',
  'grok-4.7',
];

function orderFreeModelCatalog(models: string[], excludeModel: string): string[] {
  const unique = Array.from(new Set(models)).filter((m) => m && m !== excludeModel);
  return unique.sort((a, b) => {
    const ia = PREFERRED_FREEMODEL_ORDER.indexOf(a);
    const ib = PREFERRED_FREEMODEL_ORDER.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });
}

async function callFreeModelChat(
  systemInstruction: string,
  userPrompt: string,
  expectJson = false,
  maxTokens = 2800
): Promise<{ text: string; modelUsed: string }> {
  const key = serverProviders.freemodelKey.trim();
  if (!key) {
    throw new Error(
      "La clé API FreeModel (freemodel.in) n'est pas encore configurée dans le panneau Admin > IA & Clés API."
    );
  }
  const baseUrl = (serverProviders.freemodelBaseUrl || 'https://freemodel.in/v1').replace(/\/+$/, '');
  const endpoint = baseUrl.endsWith('/chat/completions')
    ? baseUrl
    : `${baseUrl}/chat/completions`;
  const primaryModel = (serverProviders.freemodelModel || 'gpt-6-luna').trim();

  const sendRequest = async (modelId: string) =>
    withFreeModelSlot(() =>
      fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: modelId,
          stream: false,
          max_tokens: maxTokens,
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.35,
        }),
        signal: AbortSignal.timeout(45000),
      })
    );

  const trySingleModel = async (
    modelId: string,
    maxAttempts: number
  ): Promise<{ ok: true; text: string } | { ok: false; status: number; errText: string }> => {
    let lastStatus = 502;
    let lastErr = '';
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const attemptStarted = Date.now();
      try {
        const res = await sendRequest(modelId);
        const rawBody = await res.text();
        if (res.ok) {
          // Strip any leading SSE keepalive comments (e.g. ": .\n") injected on slow proxy responses
          const firstBrace = rawBody.indexOf('{');
          const cleanBody = firstBrace >= 0 ? rawBody.slice(firstBrace) : rawBody;
          const data = JSON.parse(cleanBody);
          if (data?.error) {
            lastStatus = 502;
            lastErr = JSON.stringify(data.error);
          } else {
            const content = data?.choices?.[0]?.message?.content;
            if (!content || typeof content !== 'string' || !content.trim()) {
              lastStatus = 502;
              lastErr = 'Réponse vide renvoyée par FreeModel.';
            } else {
              if (expectJson) {
                parseJsonPayload<any>(content);
              }
              return { ok: true, text: content };
            }
          }
        } else {
          lastStatus = res.status;
          lastErr = rawBody;
        }
      } catch (err: any) {
        lastStatus = err?.name === 'TimeoutError' || err?.name === 'AbortError' ? 504 : 502;
        lastErr = String(err?.message || 'Erreur réseau FreeModel');
      }

      const elapsed = Date.now() - attemptStarted;
      if (attempt < maxAttempts && elapsed < 12000 && isTransientError(lastStatus, lastErr)) {
        const isConcurrencyLimit =
          lastStatus === 429 && lastErr.toLowerCase().includes('too_many_concurrent');
        const delayMs = isConcurrencyLimit ? 1500 * attempt : 500 * attempt;
        await sleep(delayMs);
        continue;
      }
      break;
    }
    return { ok: false, status: lastStatus, errText: lastErr };
  };

  // 1. Try primary configured model (retries quickly only if error occurred fast)
  const firstAttempt = await trySingleModel(primaryModel, 2);
  if (firstAttempt.ok) {
    return { text: firstAttempt.text, modelUsed: primaryModel };
  }

  // Stop immediately on auth errors or persistent account-wide concurrency limit
  if (
    firstAttempt.status === 401 ||
    firstAttempt.status === 403 ||
    (firstAttempt.status === 429 &&
      firstAttempt.errText.toLowerCase().includes('too_many_concurrent'))
  ) {
    throw new Error(`Erreur FreeModel (${firstAttempt.status}): ${firstAttempt.errText}`);
  }

  // 2. Fallback to other available chat models in the FreeModel catalog
  const liveCatalog = await fetchFreeModelCatalog(baseUrl, key);
  const fallbackPool =
    liveCatalog.length > 0 ? liveCatalog : PREFERRED_FREEMODEL_ORDER;

  if (firstAttempt.status === 404 && liveCatalog.length > 0 && !liveCatalog.includes(primaryModel)) {
    const replacement = liveCatalog.includes('gpt-6-luna')
      ? 'gpt-6-luna'
      : liveCatalog[0];
    serverProviders.freemodelModel = replacement;
    saveProviderConfig(serverProviders);
  }

  const alternateModels = orderFreeModelCatalog(fallbackPool, primaryModel);
  let finalStatus = firstAttempt.status;
  let finalErr = firstAttempt.errText;

  for (const altModel of alternateModels) {
    console.warn(`FreeModel (${primaryModel}) failed (${finalStatus}), trying fallback model: ${altModel}`);
    const altAttempt = await trySingleModel(altModel, 1);
    if (altAttempt.ok) {
      return { text: altAttempt.text, modelUsed: altModel };
    }
    finalStatus = altAttempt.status;
    finalErr = altAttempt.errText;
    if (
      finalStatus === 429 &&
      finalErr.toLowerCase().includes('too_many_concurrent')
    ) {
      break;
    }
  }

  throw new Error(`Erreur FreeModel (${finalStatus}): ${finalErr}`);
}

async function callExternalProvider(
  provider: string,
  systemInstruction: string,
  userPrompt: string,
  expectJson = false,
  maxTokens = 1800
): Promise<{ text: string; modelLabel: string } | null> {
  if (provider === 'freemodel') {
    const result = await callFreeModelChat(systemInstruction, userPrompt, expectJson, maxTokens);
    return {
      text: result.text,
      modelLabel: `FreeModel (${result.modelUsed})`,
    };
  }

  if (provider === 'gpt-4o') {
    const key = serverProviders.openaiKey.trim();
    if (!key) {
      throw new Error("La clé OpenAI n'est pas configurée dans le panneau Admin > IA intégrée.");
    }
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Erreur OpenAI (${res.status}): ${errText}`);
    }
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error('Réponse OpenAI vide.');
    return { text, modelLabel: 'GPT-4o' };
  }

  if (provider === 'claude-3-5-sonnet') {
    const key = serverProviders.claudeKey.trim();
    if (!key) {
      throw new Error("La clé Claude n'est pas configurée dans le panneau Admin > IA intégrée.");
    }
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 4096,
        system: systemInstruction,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Erreur Anthropic (${res.status}): ${errText}`);
    }
    const data = await res.json();
    const text = data?.content?.[0]?.text;
    if (!text) throw new Error('Réponse Anthropic vide.');
    return { text, modelLabel: 'Claude 3.5 Sonnet' };
  }

  if (provider === 'mistral-large') {
    const key = serverProviders.mistralKey.trim();
    if (!key) {
      throw new Error("La clé Mistral n'est pas configurée dans le panneau Admin > IA intégrée.");
    }
    const res = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: 'mistral-large-latest',
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Erreur Mistral (${res.status}): ${errText}`);
    }
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error('Réponse Mistral vide.');
    return { text, modelLabel: 'Mistral Large' };
  }

  return null;
}

function maskKeyHint(val: string): string {
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '••••';
  return `${trimmed.slice(0, 5)}••••${trimmed.slice(-4)}`;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      freemodelConfigured: Boolean(serverProviders.freemodelKey),
      activeModel: serverProviders.activeModel,
    });
  });

  app.get('/api/admin/providers/status', async (req, res) => {
    const ok = await verifyAdminBearer(req.headers.authorization);
    if (!ok) {
      res.status(403).json({ error: 'Accès réservé à l’administrateur.' });
      return;
    }
    const availableModels = serverProviders.freemodelKey
      ? await fetchFreeModelCatalog(
          serverProviders.freemodelBaseUrl,
          serverProviders.freemodelKey
        )
      : [];
    const maketouKey = getEffectiveMaketouApiKey();
    res.json({
      activeModel: serverProviders.activeModel,
      freemodelConfigured: Boolean(serverProviders.freemodelKey),
      freemodelKeyHint: maskKeyHint(serverProviders.freemodelKey),
      freemodelBaseUrl: serverProviders.freemodelBaseUrl,
      freemodelModel: serverProviders.freemodelModel,
      freemodelAvailableModels: availableModels,
      openaiConfigured: Boolean(serverProviders.openaiKey),
      claudeConfigured: Boolean(serverProviders.claudeKey),
      mistralConfigured: Boolean(serverProviders.mistralKey),
      maketouConfigured: Boolean(maketouKey),
      maketouKeyHint: maskKeyHint(maketouKey),
      maketouProductId: serverProviders.maketouProductId || '',
      maketouUseFreePricing: serverProviders.maketouUseFreePricing !== false,
    });
  });

  app.post('/api/admin/providers', async (req, res) => {
    const ok = await verifyAdminBearer(req.headers.authorization);
    if (!ok) {
      res.status(403).json({ error: 'Accès réservé à l’administrateur.' });
      return;
    }
    const {
      activeModel,
      freemodelKey,
      freemodelBaseUrl,
      freemodelModel,
      openaiKey,
      claudeKey,
      mistralKey,
      maketouApiKey,
      maketouProductId,
      maketouUseFreePricing,
    } = req.body ?? {};

    serverProviders = {
      activeModel:
        typeof activeModel === 'string' && activeModel
          ? activeModel
          : serverProviders.activeModel,
      freemodelKey:
        typeof freemodelKey === 'string' && freemodelKey.trim()
          ? freemodelKey.trim()
          : serverProviders.freemodelKey,
      freemodelBaseUrl:
        typeof freemodelBaseUrl === 'string' && freemodelBaseUrl.trim()
          ? freemodelBaseUrl.trim()
          : serverProviders.freemodelBaseUrl,
      freemodelModel:
        typeof freemodelModel === 'string' && freemodelModel.trim()
          ? freemodelModel.trim()
          : serverProviders.freemodelModel,
      speedDefaultMigrated: true,
      openaiKey:
        typeof openaiKey === 'string' && openaiKey.trim()
          ? openaiKey.trim()
          : serverProviders.openaiKey,
      claudeKey:
        typeof claudeKey === 'string' && claudeKey.trim()
          ? claudeKey.trim()
          : serverProviders.claudeKey,
      mistralKey:
        typeof mistralKey === 'string' && mistralKey.trim()
          ? mistralKey.trim()
          : serverProviders.mistralKey,
      maketouApiKey:
        typeof maketouApiKey === 'string' && maketouApiKey.trim()
          ? maketouApiKey.trim()
          : serverProviders.maketouApiKey,
      maketouProductId:
        typeof maketouProductId === 'string'
          ? maketouProductId.trim()
          : serverProviders.maketouProductId,
      maketouUseFreePricing:
        typeof maketouUseFreePricing === 'boolean'
          ? maketouUseFreePricing
          : serverProviders.maketouUseFreePricing,
    };

    saveProviderConfig(serverProviders);

    const maketouKey = getEffectiveMaketouApiKey();
    res.json({
      ok: true,
      activeModel: serverProviders.activeModel,
      freemodelConfigured: Boolean(serverProviders.freemodelKey),
      freemodelKeyHint: maskKeyHint(serverProviders.freemodelKey),
      freemodelBaseUrl: serverProviders.freemodelBaseUrl,
      freemodelModel: serverProviders.freemodelModel,
      maketouConfigured: Boolean(maketouKey),
      maketouKeyHint: maskKeyHint(maketouKey),
      maketouProductId: serverProviders.maketouProductId || '',
      maketouUseFreePricing: serverProviders.maketouUseFreePricing !== false,
    });
  });

  app.post('/api/admin/maketou/test', async (req, res) => {
    const ok = await verifyAdminBearer(req.headers.authorization);
    if (!ok) {
      res.status(403).json({ error: 'Accès réservé à l’administrateur.' });
      return;
    }
    const submittedKey =
      typeof req.body?.maketouApiKey === 'string' ? req.body.maketouApiKey.trim() : '';
    const keyToTest = submittedKey || getEffectiveMaketouApiKey();
    if (!keyToTest) {
      res.status(400).json({ error: 'Aucune clé API Maketou saisie ou enregistrée.' });
      return;
    }
    try {
      const testRes = await fetch(
        `${MAKETOU_API_BASE}/api/v1/stores/cart/00000000-0000-0000-0000-000000000000`,
        {
          headers: { Authorization: `Bearer ${keyToTest}` },
          signal: AbortSignal.timeout(12000),
        }
      );
      if (testRes.status === 401 || testRes.status === 403) {
        res.status(401).json({
          ok: false,
          error: 'Clé API Maketou refusée (401). Vérifiez la clé dans votre boutique Maketou > Autres > Clés API.',
        });
        return;
      }
      if (testRes.status === 404 || testRes.ok) {
        res.json({
          ok: true,
          message: 'Connexion Maketou valide ! La clé API est acceptée par api.maketou.net.',
        });
        return;
      }
      const errTxt = await testRes.text().catch(() => '');
      res.status(testRes.status).json({
        ok: false,
        error: `Réponse Maketou (${testRes.status}): ${errTxt || 'Erreur inattendue'}`,
      });
    } catch (err: any) {
      res.status(502).json({
        ok: false,
        error: err?.message || 'Impossible de joindre api.maketou.net.',
      });
    }
  });

  app.get('/api/payments/maketou/config', (_req, res) => {
    const hasKey = Boolean(getEffectiveMaketouApiKey());
    const hasProduct = Boolean(serverProviders.maketouProductId);
    res.json({
      configured: hasKey,
      hasDefaultProduct: hasProduct,
      useFreePricing: serverProviders.maketouUseFreePricing !== false,
    });
  });

  app.post('/api/payments/maketou/checkout', async (req, res) => {
    try {
      const user = await verifyUserBearer(req.headers.authorization);
      if (!user) {
        res.status(401).json({ error: 'Connecte-toi avec ton compte email vérifié pour payer.' });
        return;
      }

      const maketouKey = getEffectiveMaketouApiKey();
      if (!maketouKey) {
        res.status(503).json({
          error:
            "Le paiement Maketou n'est pas encore configuré par l'administrateur (clé API manquante).",
        });
        return;
      }

      const { ticketId, promoCode, phone, firstName, lastName, returnOrigin } = req.body ?? {};
      if (!ticketId || typeof ticketId !== 'string') {
        res.status(400).json({ error: 'Ticket invalide.' });
        return;
      }

      const settingsDoc = await firestoreGetDoc('settings', 'app', user.idToken).catch(() => null);
      const plans: any[] =
        Array.isArray(settingsDoc?.ticketPlans) && settingsDoc.ticketPlans.length > 0
          ? settingsDoc.ticketPlans
          : DEFAULT_FALLBACK_TICKETS;

      const selectedTicket = plans.find((t) => t?.id === ticketId) || plans[0];
      if (!selectedTicket) {
        res.status(400).json({ error: 'Ticket introuvable.' });
        return;
      }

      let finalPrice = Math.max(0, Math.round(Number(selectedTicket.priceFcfa) || 0));
      let cleanPromo = '';
      if (typeof promoCode === 'string' && promoCode.trim()) {
        cleanPromo = promoCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        if (cleanPromo) {
          const promoDoc = await firestoreGetDoc('promotions', cleanPromo, user.idToken).catch(
            () => null
          );
          if (promoDoc && promoDoc.active === true) {
            const disc = Math.min(100, Math.max(0, Number(promoDoc.discountPercent) || 0));
            finalPrice = Math.max(0, Math.round(finalPrice * (1 - disc / 100)));
          } else {
            cleanPromo = '';
          }
        }
      }

      if (finalPrice <= 0) {
        res.json({ freeBypass: true, amountFcfa: 0 });
        return;
      }

      const ticketProductId = String(selectedTicket.maketouProductId || '').trim();
      const globalProductId = String(
        settingsDoc?.maketouProductId || serverProviders.maketouProductId || ''
      ).trim();
      const productDocumentId = ticketProductId || globalProductId;

      if (!productDocumentId) {
        res.status(503).json({
          error:
            "Aucun identifiant produit Maketou (productDocumentId) n'est encore configuré dans l'Admin > Paiements & Promos.",
        });
        return;
      }

      const useFreePricing =
        !ticketProductId &&
        (settingsDoc?.maketouUseFreePricing !== undefined
          ? Boolean(settingsDoc.maketouUseFreePricing)
          : serverProviders.maketouUseFreePricing !== false);

      const nameParts = String(user.displayName || '').trim().split(/\s+/).filter(Boolean);
      const safeFirstName =
        (typeof firstName === 'string' && firstName.trim()) || nameParts[0] || 'Etudiant';
      const safeLastName =
        (typeof lastName === 'string' && lastName.trim()) ||
        nameParts.slice(1).join(' ') ||
        'ExposePlus';
      const cleanPhone = typeof phone === 'string' ? phone.trim() : '';

      const validOrigin = sanitizeOriginUrl(
        typeof returnOrigin === 'string' ? returnOrigin : req.headers.origin
      );
      const redirectURL = `${validOrigin}/maketou-return`;

      const publicWebhookBase = sanitizeOriginUrl(process.env.APP_URL || validOrigin);
      const webhookUrl = publicWebhookBase.startsWith('https://')
        ? `${publicWebhookBase}/api/webhooks/maketou-cart`
        : undefined;

      const isUnlimited =
        Boolean(selectedTicket.isUnlimited) || Number(selectedTicket.exposesQuota) === -1;
      const exposesQuota = isUnlimited
        ? -1
        : Math.max(1, Math.round(Number(selectedTicket.exposesQuota) || 1));
      const durationDays = Math.max(1, Math.round(Number(selectedTicket.durationDays) || 30));

      const payload: Record<string, any> = {
        productDocumentId,
        email: user.email,
        firstName: safeFirstName,
        lastName: safeLastName,
        redirectURL,
        meta: {
          studentUid: user.uid,
          studentEmail: user.email,
          ticketId: String(selectedTicket.id),
          ticketName: String(selectedTicket.name),
          exposesQuota: String(exposesQuota),
          durationDays: String(durationDays),
          amountFcfa: String(finalPrice),
          ...(cleanPromo ? { promoCode: cleanPromo } : {}),
        },
      };

      if (cleanPhone.length >= 6) {
        payload.phone = cleanPhone;
      }
      if (webhookUrl) {
        payload.webhookUrl = webhookUrl;
      }
      if (useFreePricing) {
        payload.customerPrice = finalPrice;
      }

      const maketouRes = await fetch(`${MAKETOU_API_BASE}/api/v1/stores/cart/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${maketouKey}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(20000),
      });

      const maketouData = await maketouRes.json().catch(() => ({}));
      if (!maketouRes.ok || !maketouData?.cart?.id || !maketouData?.redirectUrl) {
        const msg =
          maketouData?.message ||
          maketouData?.error ||
          `Erreur Maketou (${maketouRes.status})`;
        res.status(maketouRes.status >= 400 ? maketouRes.status : 502).json({
          error:
            maketouData?.code === 'CUSTOMER_PRICE_BELOW_MINIMUM'
              ? `Le prix du ticket (${finalPrice} FCFA) est inférieur au prix minimum configuré sur votre produit Maketou.`
              : maketouData?.code === 'INVALID_PRODUCT'
                ? "L'identifiant public du produit Maketou (productDocumentId) est invalide ou n'est pas publié."
                : msg,
        });
        return;
      }

      const cartId = String(maketouData.cart.id);
      maketouOrders[cartId] = {
        cartId,
        studentUid: user.uid,
        studentEmail: user.email,
        studentName: user.displayName,
        ticketId: String(selectedTicket.id),
        ticketName: String(selectedTicket.name),
        exposesQuota,
        isUnlimited,
        durationDays,
        amountFcfa: finalPrice,
        ...(cleanPromo ? { promoCode: cleanPromo } : {}),
        status: 'waiting_payment',
        createdAt: new Date().toISOString(),
      };
      saveMaketouOrders(maketouOrders);

      res.json({
        cartId,
        redirectUrl: String(maketouData.redirectUrl),
        ticketName: String(selectedTicket.name),
        exposesQuota,
        isUnlimited,
        amountFcfa: finalPrice,
      });
    } catch (err: any) {
      console.error('Maketou checkout error:', err);
      res.status(500).json({ error: err?.message || 'Erreur lors de la création du panier Maketou.' });
    }
  });

  app.post('/api/payments/maketou/verify', async (req, res) => {
    try {
      const user = await verifyUserBearer(req.headers.authorization);
      if (!user) {
        res.status(401).json({ error: 'Connecte-toi avec ton compte email pour vérifier ton paiement.' });
        return;
      }

      const maketouKey = getEffectiveMaketouApiKey();
      if (!maketouKey) {
        res.status(503).json({ error: 'Clé API Maketou non configurée côté serveur.' });
        return;
      }

      const rawCartId = String(req.body?.cartId || '').trim();
      if (!rawCartId || !/^[a-zA-Z0-9_-]{8,128}$/.test(rawCartId)) {
        res.status(400).json({ error: 'Identifiant de panier Maketou invalide.' });
        return;
      }

      const cartRes = await fetch(
        `${MAKETOU_API_BASE}/api/v1/stores/cart/${encodeURIComponent(rawCartId)}`,
        {
          headers: { Authorization: `Bearer ${maketouKey}` },
          signal: AbortSignal.timeout(15000),
        }
      );

      if (cartRes.status === 429) {
        res.status(429).json({
          error: 'Vérification momentanément limitée. Patiente quelques secondes et réessaie.',
        });
        return;
      }

      const cartData = await cartRes.json().catch(() => ({}));
      if (!cartRes.ok || !cartData?.id) {
        res.status(cartRes.status >= 400 ? cartRes.status : 404).json({
          error: cartData?.message || 'Panier Maketou introuvable.',
        });
        return;
      }

      const existingOrder = maketouOrders[rawCartId];
      const metaUid = cartData?.meta?.studentUid ? String(cartData.meta.studentUid) : '';
      const metaEmail = cartData?.customerInfo?.email
        ? String(cartData.customerInfo.email).toLowerCase()
        : '';

      const ownsCart =
        (existingOrder && existingOrder.studentUid === user.uid) ||
        (metaUid && metaUid === user.uid) ||
        (!existingOrder && !metaUid && metaEmail && metaEmail === user.email.toLowerCase());

      if (!ownsCart) {
        res.status(403).json({
          error: 'Ce paiement est associé à un autre compte étudiant. Connecte-toi avec le même email.',
        });
        return;
      }

      const status = String(cartData.status || 'waiting_payment') as MaketouOrderRecord['status'];
      if (existingOrder) {
        maketouOrders[rawCartId] = {
          ...existingOrder,
          status,
          paymentId: cartData.paymentId ? String(cartData.paymentId) : existingOrder.paymentId,
        };
        saveMaketouOrders(maketouOrders);
      }

      if (status !== 'completed') {
        res.json({
          ok: true,
          status,
          activated: false,
          ticketName: existingOrder?.ticketName || cartData?.meta?.ticketName || 'Ticket Exposé+',
          amountFcfa: existingOrder?.amountFcfa ?? Number(cartData?.meta?.amountFcfa || 0),
        });
        return;
      }

      const activation = await activateCompletedMaketouCart(cartData, user);
      res.json({
        ok: true,
        status: 'completed',
        ...activation,
      });
    } catch (err: any) {
      console.error('Maketou verify error:', err);
      res.status(500).json({ error: err?.message || 'Erreur lors de la vérification du paiement Maketou.' });
    }
  });

  app.get('/api/payments/maketou/pending', async (req, res) => {
    try {
      const user = await verifyUserBearer(req.headers.authorization);
      if (!user) {
        res.json({ activated: false });
        return;
      }
      const maketouKey = getEffectiveMaketouApiKey();
      if (!maketouKey) {
        res.json({ activated: false });
        return;
      }

      const candidates = Object.values(maketouOrders)
        .filter((o) => o.studentUid === user.uid && !o.activatedAt && o.status === 'completed')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      if (candidates.length === 0) {
        res.json({ activated: false });
        return;
      }

      const latest = candidates[0];
      const cartRes = await fetch(
        `${MAKETOU_API_BASE}/api/v1/stores/cart/${encodeURIComponent(latest.cartId)}`,
        {
          headers: { Authorization: `Bearer ${maketouKey}` },
          signal: AbortSignal.timeout(12000),
        }
      );
      if (!cartRes.ok) {
        res.json({ activated: false });
        return;
      }
      const cartData = await cartRes.json();
      if (cartData?.status !== 'completed') {
        res.json({ activated: false });
        return;
      }
      const activation = await activateCompletedMaketouCart(cartData, user);
      res.json({
        ok: true,
        status: 'completed',
        ...activation,
      });
    } catch {
      res.json({ activated: false });
    }
  });

  app.post('/api/webhooks/maketou-cart', async (req, res) => {
    try {
      const signatureHeader = req.headers['x-cart-signature'] as string | undefined;
      const publicKey = await getMaketouWebhookPublicKey();
      if (!publicKey || !verifyMaketouSignature(req.body, signatureHeader, publicKey)) {
        res.status(401).json({ error: 'Signature webhook Maketou invalide.' });
        return;
      }

      const cart = req.body ?? {};
      const cartId = String(cart.id || '');
      const status = String(cart.status || '') as MaketouOrderRecord['status'];
      if (cartId) {
        const prev = maketouOrders[cartId];
        const meta = cart.meta && typeof cart.meta === 'object' ? cart.meta : {};
        maketouOrders[cartId] = {
          cartId,
          studentUid: String(prev?.studentUid || meta.studentUid || ''),
          studentEmail: String(prev?.studentEmail || meta.studentEmail || cart.customerInfo?.email || ''),
          studentName: String(prev?.studentName || cart.customerInfo?.firstName || 'Élève'),
          ticketId: String(prev?.ticketId || meta.ticketId || 'maketou-ticket'),
          ticketName: String(prev?.ticketName || meta.ticketName || 'Ticket Exposé+'),
          exposesQuota: prev?.exposesQuota ?? Number(meta.exposesQuota ?? 1),
          isUnlimited: prev?.isUnlimited ?? Number(meta.exposesQuota) === -1,
          durationDays: prev?.durationDays ?? Number(meta.durationDays || 30),
          amountFcfa: prev?.amountFcfa ?? Number(meta.amountFcfa || 500),
          promoCode: prev?.promoCode || (meta.promoCode ? String(meta.promoCode) : undefined),
          status: status || prev?.status || 'waiting_payment',
          paymentId: cart.paymentId ? String(cart.paymentId) : prev?.paymentId,
          activatedAt: prev?.activatedAt,
          createdAt: prev?.createdAt || new Date().toISOString(),
        };
        saveMaketouOrders(maketouOrders);
      }

      res.json({ received: true });
    } catch (err) {
      console.error('Webhook Maketou error:', err);
      res.status(500).json({ error: 'Webhook processing error' });
    }
  });

  app.post('/api/ai/research-plan', async (req, res) => {
    try {
      const { topic, classLevel, subject, activeModel } = req.body ?? {};
      if (!topic || typeof topic !== 'string' || topic.trim().length < 3) {
        res.status(400).json({ error: 'Veuillez saisir un sujet d’exposé valide.' });
        return;
      }

      const requestedModel =
        typeof activeModel === 'string' && activeModel
          ? activeModel
          : serverProviders.activeModel || 'gemini';
      const chosenModel =
        requestedModel === 'gemini' &&
        serverProviders.activeModel === 'freemodel' &&
        Boolean(serverProviders.freemodelKey.trim())
          ? 'freemodel'
          : requestedModel;

      const cleanTopic = topic.trim();
      const level = (classLevel || '3e').trim();
      const matiere = (subject || 'Culture générale').trim();

      const systemInstruction =
        "Tu es un assistant de recherche pédagogique francophone pour Exposé+. Sois rapide, concis et rigoureux.";

      const prompt = `Sujet : "${cleanTopic}" | Niveau : ${level} | Matière : ${matiere}.
Propose 4 plans concis (descriptions courtes de 8 à 12 mots max par partie) et 4 références éducatives réelles (UNESCO, Wikipédia francophone, ministères, revues).
Réponds UNIQUEMENT en JSON valide :
{
  "normalizedTitle": "Titre clair et académique",
  "summary": "Résumé en 1 phrase courte",
  "keywords": ["mot 1", "mot 2", "mot 3", "mot 4"],
  "recommendedStructure": "probleme-solution",
  "structures": {
    "thematique": {
      "label": "Thématique",
      "tagline": "Un thème, plusieurs sous-thèmes",
      "parts": [
        { "roman": "I", "title": "...", "description": "..." },
        { "roman": "II", "title": "...", "description": "..." },
        { "roman": "III", "title": "...", "description": "..." }
      ]
    },
    "probleme-solution": {
      "label": "Problème-solution",
      "tagline": "Un problème, puis des solutions",
      "parts": [
        { "roman": "I", "title": "Importance", "description": "..." },
        { "roman": "II", "title": "Problèmes", "description": "..." },
        { "roman": "III", "title": "Solutions", "description": "..." }
      ]
    },
    "dialectique": {
      "label": "Dialectique",
      "tagline": "Thèse, antithèse, synthèse",
      "parts": [
        { "roman": "I", "title": "...", "description": "..." },
        { "roman": "II", "title": "...", "description": "..." },
        { "roman": "III", "title": "...", "description": "..." }
      ]
    },
    "chronologique": {
      "label": "Chronologique",
      "tagline": "Du passé au présent",
      "parts": [
        { "roman": "I", "title": "...", "description": "..." },
        { "roman": "II", "title": "...", "description": "..." },
        { "roman": "III", "title": "...", "description": "..." }
      ]
    }
  },
  "suggestedSources": [
    { "title": "Nom de la source", "url": "https://...", "domain": "domaine.org" }
  ]
}`;

      let rawOutputText: string | undefined;
      let groundedSources: GroundedSource[] = [];

      const runGeminiResearch = async () => {
        if (!process.env.GEMINI_API_KEY) {
          throw new Error(
            "Aucune clé IA disponible côté serveur. Configurez GEMINI_API_KEY ou sélectionnez FreeModel dans l'Admin."
          );
        }
        const interaction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: prompt,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'low' },
          tools: [{ type: 'google_search' }],
          store: false,
        });
        return {
          text: interaction.output_text,
          sources: extractSourcesFromInteraction(interaction),
        };
      };

      if (chosenModel !== 'gemini') {
        try {
          const ext = await callExternalProvider(chosenModel, systemInstruction, prompt, true, 2400);
          if (ext) {
            rawOutputText = ext.text;
          }
        } catch (extErr: any) {
          console.warn(
            `External provider (${chosenModel}) failed on research-plan:`,
            extErr?.message || extErr
          );
          if (chosenModel !== 'freemodel' && process.env.GEMINI_API_KEY) {
            try {
              const gRes = await runGeminiResearch();
              rawOutputText = gRes.text;
              groundedSources = gRes.sources;
            } catch {
              throw extErr;
            }
          } else {
            throw extErr;
          }
        }
      }

      if (!rawOutputText) {
        try {
          const gRes = await runGeminiResearch();
          rawOutputText = gRes.text;
          groundedSources = gRes.sources;
        } catch (gemErr: any) {
          console.warn(
            'Gemini failed on research-plan, checking FreeModel fallback:',
            gemErr?.message || gemErr
          );
          if (serverProviders.freemodelKey.trim()) {
            const ext = await callExternalProvider('freemodel', systemInstruction, prompt, true, 2400);
            if (ext) {
              rawOutputText = ext.text;
            } else {
              throw gemErr;
            }
          } else {
            throw gemErr;
          }
        }
      }

      const parsed = parseJsonPayload<any>(rawOutputText);

      const fallbackParsedSources: GroundedSource[] = Array.isArray(parsed?.suggestedSources)
        ? parsed.suggestedSources
            .filter((s: any) => s?.url && typeof s.url === 'string' && s.url.startsWith('http'))
            .map((s: any) => ({
              title: s.title || extractDomain(s.url),
              url: s.url,
              domain: s.domain || extractDomain(s.url),
              verified: true,
            }))
        : [];

      const sources =
        groundedSources.length > 0 ? groundedSources : fallbackParsedSources.slice(0, 6);

      res.json({
        normalizedTitle: parsed.normalizedTitle || cleanTopic,
        summary: parsed.summary || `Recherche documentaire pour ${cleanTopic}`,
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords.slice(0, 6) : [],
        recommendedStructure: parsed.recommendedStructure || 'probleme-solution',
        structures: parsed.structures,
        sources,
      });
    } catch (error: any) {
      const rawMsg = String(error?.message || '');
      console.error('Error in /api/ai/research-plan:', rawMsg || error);
      const status =
        rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')
          ? 429
          : rawMsg.includes('403') || rawMsg.includes('401') || rawMsg.includes('PERMISSION_DENIED')
            ? 403
            : rawMsg.includes('502') || rawMsg.includes('503') || rawMsg.includes('504') || rawMsg.includes('stream_interrupted')
              ? 502
              : 500;
      const isFreeModelBusy = rawMsg.toLowerCase().includes('too_many_concurrent');
      const friendlyError =
        status === 429
          ? isFreeModelBusy
            ? 'Le serveur IA FreeModel traite déjà plusieurs demandes simultanées. Patiente quelques secondes et réessaie.'
            : 'Quota API temporairement atteint (429). Vérifiez votre quota ou activez votre clé FreeModel dans le Dashboard Administrateur.'
          : status === 403
            ? 'Clé API refusée (401/403). Vérifiez la clé dans le panneau Admin > IA intégrée ou Settings > Secrets.'
            : status === 502
              ? 'Le fournisseur IA a subi une interruption temporaire de connexion. Réessaie dans quelques instants.'
              : rawMsg || 'Erreur lors de la recherche documentaire par IA.';
      res.status(status).json({ error: friendlyError });
    }
  });

  app.post('/api/ai/generate-expose', async (req, res) => {
    try {
      const {
        topic,
        classLevel,
        subject,
        structure,
        planParts,
        sources,
        activeModel,
        promptTemplate,
      } = req.body ?? {};

      if (!topic || !structure) {
        res.status(400).json({ error: 'Sujet et structure de plan requis.' });
        return;
      }

      const requestedModel =
        typeof activeModel === 'string' && activeModel
          ? activeModel
          : serverProviders.activeModel || 'gemini';
      const chosenModel =
        requestedModel === 'gemini' &&
        serverProviders.activeModel === 'freemodel' &&
        Boolean(serverProviders.freemodelKey.trim())
          ? 'freemodel'
          : requestedModel;

      const cleanTopic = String(topic).trim();
      const level = String(classLevel || '3e').trim();
      const matiere = String(subject || 'Culture générale').trim();
      const pagesTarget = level === 'Terminale' || level === '1re' ? '4 à 5' : '3 à 4';

      const defaultTemplate =
        'Tu es un assistant académique expert. Rédige un exposé clair et structuré sur le sujet : {sujet}. Niveau : {niveau} | Matière : {matière} | Longueur : {pages} pages | Langue : {langue}. Utilise un ton pédagogique, des exemples concrets et des sources vérifiées.';

      const hydratedInstruction = String(promptTemplate || defaultTemplate)
        .replace(/\{sujet\}/g, cleanTopic)
        .replace(/\{niveau\}/g, level)
        .replace(/\{pages\}/g, pagesTarget)
        .replace(/\{matière\}/g, matiere)
        .replace(/\{langue\}/g, 'Français');

      const planOutlineText = Array.isArray(planParts)
        ? planParts.map((p: any) => `${p.roman}. ${p.title} — ${p.description}`).join('\n')
        : '';

      const knownSourcesText =
        Array.isArray(sources) && sources.length > 0
          ? sources.map((s: any) => `- ${s.title} (${s.url})`).join('\n')
          : 'Aucune source pré-listée : cite des références vérifiables.';

      const userPrompt = `Rédige un exposé scolaire clair, structuré et rapide à lire en français.
Sujet : "${cleanTopic}" | Classe : ${level} | Matière : ${matiere} | Plan : ${structure}
${planOutlineText}

Sources disponibles :
${knownSourcesText}

Exigences :
- Introduction (3-4 phrases) + accroche courte + problématique claire.
- 3 parties (I, II, III) avec chacune 2 paragraphes précis (chiffres ou exemples concrets, ~90-120 mots/partie) + 3 points clés concis pour l'oral.
- Conclusion synthétique + 1 question d'ouverture.

Réponds UNIQUEMENT en JSON valide :
{
  "title": "Titre définitif",
  "estimatedPages": 3,
  "estimatedMinutes": 5,
  "introduction": "...",
  "hook": "...",
  "problemStatement": "...",
  "sections": [
    {
      "roman": "I",
      "title": "...",
      "subtitle": "...",
      "content": "...",
      "keyPoints": ["...", "...", "..."]
    },
    {
      "roman": "II",
      "title": "...",
      "subtitle": "...",
      "content": "...",
      "keyPoints": ["...", "...", "..."]
    },
    {
      "roman": "III",
      "title": "...",
      "subtitle": "...",
      "content": "...",
      "keyPoints": ["...", "...", "..."]
    }
  ],
  "conclusion": "...",
  "openingQuestion": "...",
  "keywords": ["...", "...", "..."]
}`;

      let rawResponseText: string | undefined;
      let groundedSources: GroundedSource[] = Array.isArray(sources) ? sources : [];
      let usedModelLabel = 'Gemini 4 Hydrogen';

      const runGeminiGenerate = async () => {
        if (!process.env.GEMINI_API_KEY) {
          throw new Error("La clé GEMINI_API_KEY n'est pas configurée côté serveur.");
        }
        const interaction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: userPrompt,
          system_instruction: hydratedInstruction,
          generation_config: { thinking_level: 'low' },
          tools: [{ type: 'google_search' }],
          store: false,
        });
        return {
          text: interaction.output_text,
          freshSources: extractSourcesFromInteraction(interaction),
        };
      };

      if (chosenModel !== 'gemini') {
        try {
          const ext = await callExternalProvider(
            chosenModel,
            hydratedInstruction,
            userPrompt,
            true,
            2800
          );
          if (ext) {
            rawResponseText = ext.text;
            usedModelLabel = ext.modelLabel;
          }
        } catch (extErr: any) {
          console.warn(
            `External provider (${chosenModel}) failed on generate-expose:`,
            extErr?.message || extErr
          );
          if (chosenModel !== 'freemodel' && process.env.GEMINI_API_KEY) {
            try {
              const gRes = await runGeminiGenerate();
              rawResponseText = gRes.text;
              if (gRes.freshSources.length > 0) {
                const merged = new Map<string, GroundedSource>();
                for (const s of [...groundedSources, ...gRes.freshSources]) {
                  if (s?.url && !merged.has(s.url)) merged.set(s.url, s);
                }
                groundedSources = Array.from(merged.values()).slice(0, 8);
              }
            } catch {
              throw extErr;
            }
          } else {
            throw extErr;
          }
        }
      }

      if (!rawResponseText) {
        try {
          const gRes = await runGeminiGenerate();
          rawResponseText = gRes.text;
          if (gRes.freshSources.length > 0) {
            const merged = new Map<string, GroundedSource>();
            for (const s of [...groundedSources, ...gRes.freshSources]) {
              if (s?.url && !merged.has(s.url)) {
                merged.set(s.url, s);
              }
            }
            groundedSources = Array.from(merged.values()).slice(0, 8);
          }
        } catch (gemErr: any) {
          console.warn(
            'Gemini failed on generate-expose, checking FreeModel fallback:',
            gemErr?.message || gemErr
          );
          if (serverProviders.freemodelKey.trim()) {
            const ext = await callExternalProvider(
              'freemodel',
              hydratedInstruction,
              userPrompt,
              true,
              2800
            );
            if (ext) {
              rawResponseText = ext.text;
              usedModelLabel = ext.modelLabel;
            } else {
              throw gemErr;
            }
          } else {
            throw gemErr;
          }
        }
      }

      const parsed = parseJsonPayload<any>(rawResponseText);
      const sectionCount = Array.isArray(parsed.sections) ? parsed.sections.length : 0;
      const sourceBonus = Math.min(groundedSources.length, 5);
      const qualityScore = Math.min(99, 86 + sectionCount * 2 + sourceBonus);

      res.json({
        title: parsed.title || cleanTopic,
        estimatedPages: Number(parsed.estimatedPages) || 3,
        estimatedMinutes: Number(parsed.estimatedMinutes) || 5,
        introduction: parsed.introduction || '',
        hook: parsed.hook || '',
        problemStatement: parsed.problemStatement || '',
        sections: Array.isArray(parsed.sections) ? parsed.sections : [],
        conclusion: parsed.conclusion || '',
        openingQuestion: parsed.openingQuestion || '',
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
        sources: groundedSources,
        modelUsed: usedModelLabel,
        qualityScore,
      });
    } catch (error: any) {
      const rawMsg = String(error?.message || '');
      console.error('Error in /api/ai/generate-expose:', rawMsg || error);
      const status =
        rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')
          ? 429
          : rawMsg.includes('403') || rawMsg.includes('401') || rawMsg.includes('PERMISSION_DENIED')
            ? 403
            : rawMsg.includes('502') || rawMsg.includes('503') || rawMsg.includes('504') || rawMsg.includes('stream_interrupted')
              ? 502
              : 500;
      const isFreeModelBusy = rawMsg.toLowerCase().includes('too_many_concurrent');
      const friendlyError =
        status === 429
          ? isFreeModelBusy
            ? 'Le serveur IA FreeModel traite déjà plusieurs demandes simultanées. Patiente quelques secondes et réessaie.'
            : 'Quota API temporairement atteint (429). Vérifiez votre quota ou activez FreeModel dans le panneau Admin > IA intégrée.'
          : status === 403
            ? 'Clé API refusée (401/403). Vérifiez votre clé dans le panneau Admin > IA intégrée.'
            : status === 502
              ? 'Le fournisseur IA a subi une interruption temporaire de connexion. Réessaie dans quelques instants.'
              : rawMsg || "Erreur lors de la génération de l'exposé.";
      res.status(status).json({ error: friendlyError });
    }
  });

  app.post('/api/ai/test-prompt', async (req, res) => {
    try {
      const { promptTemplate, sampleTopic, sampleLevel, sampleSubject, activeModel } =
        req.body ?? {};

      const chosenModel =
        typeof activeModel === 'string' && activeModel
          ? activeModel
          : serverProviders.activeModel || 'gemini';

      const topic = sampleTopic || 'Les énergies renouvelables en Afrique de l’Ouest';
      const level = sampleLevel || '3e';
      const matiere = sampleSubject || 'SVT';
      const hydrated = String(promptTemplate || '')
        .replace(/\{sujet\}/g, topic)
        .replace(/\{niveau\}/g, level)
        .replace(/\{pages\}/g, '3')
        .replace(/\{matière\}/g, matiere)
        .replace(/\{langue\}/g, 'Français');

      const started = Date.now();
      const testPrompt = `Génère un bref aperçu d'introduction (accroche + problématique + 3 titres de parties) en texte simple pour tester ce modèle sur le sujet : "${topic}".`;

      if (chosenModel !== 'gemini') {
        const ext = await callExternalProvider(
          chosenModel,
          hydrated || 'Tu es un assistant académique expert.',
          testPrompt,
          false
        );
        if (ext) {
          res.json({
            preview: ext.text,
            latencyMs: Date.now() - started,
            modelUsed: ext.modelLabel,
          });
          return;
        }
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'GEMINI_API_KEY manquante côté serveur.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: testPrompt,
        system_instruction: hydrated || 'Tu es un assistant académique expert.',
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      res.json({
        preview: interaction.output_text || '',
        latencyMs: Date.now() - started,
        modelUsed: 'Gemini 4 Hydrogen',
      });
    } catch (error: any) {
      const rawMsg = String(error?.message || '');
      const status =
        rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')
          ? 429
          : rawMsg.includes('502') || rawMsg.includes('503') || rawMsg.includes('504') || rawMsg.includes('stream_interrupted')
            ? 502
            : 500;
      res.status(status).json({
        error:
          status === 429
            ? 'Quota API temporairement atteint (429).'
            : status === 502
              ? 'Interruption temporaire du modèle FreeModel (502). Réessayez dans un instant.'
              : rawMsg || 'Erreur lors du test du modèle.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Exposé+ server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
