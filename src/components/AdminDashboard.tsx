import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Infinity as InfinityIcon,
  KeyRound,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Tag,
  Ticket,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, signOut } from '../firebase';
import {
  ActivationCodeDoc,
  AdminSecretDoc,
  AiModelId,
  AmbassadorDoc,
  AppSettingsDoc,
  DEFAULT_PROMPT_TEMPLATE,
  DEFAULT_TICKET_PLANS,
  ExposeDocument,
  PromotionDoc,
  TicketPlan,
  TransactionDoc,
  UserProfile,
} from '../types';
import { Logo } from './Logo';

type AdminTab = 'dashboard' | 'codes' | 'payments' | 'users' | 'ai' | 'exposes';

interface AdminDashboardProps {
  userProfile: UserProfile;
  appSettings: AppSettingsDoc;
  onUpdateAppSettings: (next: AppSettingsDoc) => void;
  onSwitchToStudent: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  userProfile,
  appSettings,
  onUpdateAppSettings,
  onSwitchToStudent,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [exposesList, setExposesList] = useState<ExposeDocument[]>([]);
  const [codesList, setCodesList] = useState<ActivationCodeDoc[]>([]);
  const [ambassadorsList, setAmbassadorsList] = useState<AmbassadorDoc[]>([]);
  const [promotionsList, setPromotionsList] = useState<PromotionDoc[]>([]);
  const [transactionsList, setTransactionsList] = useState<TransactionDoc[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Code Generator State
  const [ticketPlans, setTicketPlans] = useState<TicketPlan[]>(
    appSettings.ticketPlans && appSettings.ticketPlans.length > 0
      ? appSettings.ticketPlans
      : DEFAULT_TICKET_PLANS
  );
  const [selectedCodeTicketId, setSelectedCodeTicketId] = useState<string>(
    (appSettings.ticketPlans?.[appSettings.ticketPlans.length - 1]?.id) || 'ticket-unlimited'
  );
  const [codeQuantity, setCodeQuantity] = useState(10);
  const [generatingCodes, setGeneratingCodes] = useState(false);
  const [codeSearch, setCodeSearch] = useState('');
  const [codeStatusFilter, setCodeStatusFilter] = useState<'all' | 'available' | 'used'>('all');

  // Users & Ambassadors State
  const [userSearch, setUserSearch] = useState('');
  const [userClassFilter, setUserClassFilter] = useState<string>('Tous');
  const [newAmbName, setNewAmbName] = useState('');
  const [newAmbEmail, setNewAmbEmail] = useState('');
  const [newAmbSlug, setNewAmbSlug] = useState('');

  // Payments & Promotions State
  const [priceInput, setPriceInput] = useState(appSettings.pricePerExposeFcfa || 500);
  const [waveEnabled, setWaveEnabled] = useState(appSettings.waveEnabled);
  const [airtelEnabled, setAirtelEnabled] = useState(appSettings.airtelEnabled);
  const [maketouEnabled, setMaketouEnabled] = useState(appSettings.maketouEnabled ?? true);
  const [maketouProductId, setMaketouProductId] = useState(appSettings.maketouProductId || '');
  const [maketouUseFreePricing, setMaketouUseFreePricing] = useState(
    appSettings.maketouUseFreePricing ?? true
  );
  const [maketouApiKeyInput, setMaketouApiKeyInput] = useState('');
  const [showMaketouKey, setShowMaketouKey] = useState(false);
  const [maketouStatus, setMaketouStatus] = useState<{
    configured: boolean;
    keyHint: string;
    productId: string;
  }>({ configured: false, keyHint: '', productId: '' });
  const [savingPayments, setSavingPayments] = useState(false);
  const [testingMaketou, setTestingMaketou] = useState(false);
  const [maketouTestMsg, setMaketouTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoLabel, setNewPromoLabel] = useState('');
  const [newPromoDiscount, setNewPromoDiscount] = useState(50);

  // AI Technician State
  const [activeModel, setActiveModel] = useState<AiModelId>(appSettings.activeModel || 'gemini');
  const [promptTemplate, setPromptTemplate] = useState(
    appSettings.systemPromptTemplate || DEFAULT_PROMPT_TEMPLATE
  );
  const [requireModeration, setRequireModeration] = useState(appSettings.requireModeration);
  const [adminSecrets, setAdminSecrets] = useState<AdminSecretDoc>({
    freemodelKeyName: 'Clé FreeModel',
    freemodelKey: '',
    freemodelBaseUrl: 'https://freemodel.in/v1',
    freemodelModel: 'gpt-6-luna',
    openaiKeyName: 'Clé OpenAI',
    openaiKey: '',
    claudeKeyName: 'Clé Claude',
    claudeKey: '',
    mistralKeyName: 'Clé Mistral',
    mistralKey: '',
  });
  const [showFreeModelKey, setShowFreeModelKey] = useState(false);
  const [showExternalKeys, setShowExternalKeys] = useState(false);
  const [serverProviderStatus, setServerProviderStatus] = useState<{
    freemodelConfigured: boolean;
    freemodelKeyHint: string;
    freemodelAvailableModels: string[];
  }>({ freemodelConfigured: false, freemodelKeyHint: '', freemodelAvailableModels: [] });
  const [savingAi, setSavingAi] = useState(false);
  const [promptTestPreview, setPromptTestPreview] = useState<string | null>(null);
  const [testingPrompt, setTestingPrompt] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3200);
  };

  const loadAllAdminData = async () => {
    setLoadingData(true);
    try {
      const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
      const [
        usersSnap,
        exposesSnap,
        codesSnap,
        ambSnap,
        promoSnap,
        txSnap,
        secretsSnap,
        statusRes,
      ] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'exposes'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'activationCodes'), orderBy('createdAt', 'desc'), limit(200))),
        getDocs(query(collection(db, 'ambassadors'), limit(50))),
        getDocs(query(collection(db, 'promotions'), limit(50))),
        getDocs(query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(100))),
        getDoc(doc(db, 'adminSecrets', 'providers')),
        idToken
          ? fetch('/api/admin/providers/status', {
              headers: { Authorization: `Bearer ${idToken}` },
            }).catch(() => null)
          : Promise.resolve(null),
      ]);

      setUsersList(usersSnap.docs.map((d) => d.data() as UserProfile));
      setExposesList(exposesSnap.docs.map((d) => d.data() as ExposeDocument));
      setCodesList(codesSnap.docs.map((d) => d.data() as ActivationCodeDoc));
      setAmbassadorsList(ambSnap.docs.map((d) => d.data() as AmbassadorDoc));
      setPromotionsList(promoSnap.docs.map((d) => d.data() as PromotionDoc));
      setTransactionsList(txSnap.docs.map((d) => d.data() as TransactionDoc));
      if (secretsSnap.exists()) {
        const loaded = secretsSnap.data() as AdminSecretDoc;
        setAdminSecrets((prev) => ({
          ...prev,
          ...loaded,
          freemodelModel:
            !loaded.freemodelModel ||
            loaded.freemodelModel === 'gpt-4o-mini' ||
            loaded.freemodelModel === 'deepseek-v4.1-flash-1017'
              ? 'gpt-6-luna'
              : loaded.freemodelModel,
        }));
      }
      if (statusRes && statusRes.ok) {
        const st = await statusRes.json();
        setServerProviderStatus({
          freemodelConfigured: Boolean(st.freemodelConfigured),
          freemodelKeyHint: st.freemodelKeyHint || '',
          freemodelAvailableModels: Array.isArray(st.freemodelAvailableModels)
            ? st.freemodelAvailableModels
            : [],
        });
        setMaketouStatus({
          configured: Boolean(st.maketouConfigured),
          keyHint: st.maketouKeyHint || '',
          productId: st.maketouProductId || '',
        });
        if (st.maketouProductId && !appSettings.maketouProductId) {
          setMaketouProductId(st.maketouProductId);
        }
        if (
          typeof st.maketouUseFreePricing === 'boolean' &&
          appSettings.maketouUseFreePricing === undefined
        ) {
          setMaketouUseFreePricing(st.maketouUseFreePricing);
        }
      }
    } catch (err) {
      console.error('Error loading admin data:', err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    loadAllAdminData();
  }, []);

  const totalRevenueFcfa = useMemo(
    () => transactionsList.reduce((acc, tx) => acc + (tx.amountFcfa || 0), 0),
    [transactionsList]
  );

  const availableCodesCount = useMemo(
    () => codesList.filter((c) => c.status === 'available').length,
    [codesList]
  );
  const usedCodesCount = useMemo(
    () => codesList.filter((c) => c.status === 'used').length,
    [codesList]
  );

  const copyText = async (val: string, label = 'Copié dans le presse-papiers') => {
    await navigator.clipboard.writeText(val);
    showToast(label);
  };

  const generateRandomCodeString = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let part = '';
    for (let i = 0; i < 4; i++) {
      part += chars[Math.floor(Math.random() * chars.length)];
    }
    return `EXPO-${part}-2026`;
  };

  const handleGenerateCodes = async () => {
    const qty = Math.min(500, Math.max(1, codeQuantity));
    setGeneratingCodes(true);
    try {
      const chosenTicket =
        ticketPlans.find((t) => t.id === selectedCodeTicketId) ||
        ticketPlans[ticketPlans.length - 1] ||
        DEFAULT_TICKET_PLANS[3];

      const durationDays = chosenTicket.durationDays || 30;
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + durationDays);
      const formattedExpiry = expiryDate.toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

      const batch = writeBatch(db);
      const generated: ActivationCodeDoc[] = [];

      for (let i = 0; i < qty; i++) {
        const codeStr = generateRandomCodeString();
        const docData: ActivationCodeDoc = {
          code: codeStr,
          durationLabel: chosenTicket.durationLabel,
          durationDays,
          exposesQuota: chosenTicket.isUnlimited ? -1 : Math.max(1, chosenTicket.exposesQuota),
          ticketName: chosenTicket.name,
          status: 'available',
          expiresAt: formattedExpiry,
          createdAt: serverTimestamp(),
        };
        batch.set(doc(db, 'activationCodes', codeStr), docData);
        generated.push(docData);
      }

      await batch.commit();
      setCodesList((prev) => [...generated, ...prev]);
      showToast(`${qty} code(s) « ${chosenTicket.name} » généré(s) avec succès.`);
    } catch (err: any) {
      showToast(err?.message || 'Erreur lors de la génération des codes.');
    } finally {
      setGeneratingCodes(false);
    }
  };

  const handleDeleteCode = async (code: string) => {
    await deleteDoc(doc(db, 'activationCodes', code));
    setCodesList((prev) => prev.filter((c) => c.code !== code));
    showToast(`Code ${code} supprimé.`);
  };

  const handleAddAmbassador = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = newAmbSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-');
    if (!newAmbName.trim() || !newAmbEmail.trim() || slug.length < 2) return;

    const ambDoc: AmbassadorDoc = {
      id: slug,
      name: newAmbName.trim(),
      email: newAmbEmail.trim(),
      referralSlug: slug,
      clicks: 0,
      signups: 0,
      commissionsFcfa: 0,
      isTop: ambassadorsList.length === 0,
      createdAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'ambassadors', slug), ambDoc);
    setAmbassadorsList((prev) => [ambDoc, ...prev]);
    setNewAmbName('');
    setNewAmbEmail('');
    setNewAmbSlug('');
    showToast(`Lien ambassadeur créé : ?ref=${slug}`);
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = newPromoCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 3 || !newPromoLabel.trim()) return;

    const promoDoc: PromotionDoc = {
      code: cleanCode,
      label: newPromoLabel.trim(),
      badgeText: newPromoDiscount === 100 ? 'Offre spéciale' : `-${newPromoDiscount}%`,
      discountPercent: Number(newPromoDiscount),
      validUntil: '31 déc. 2026',
      usedCount: 0,
      active: true,
      createdAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'promotions', cleanCode), promoDoc);
    setPromotionsList((prev) => [promoDoc, ...prev]);
    setNewPromoCode('');
    setNewPromoLabel('');
    showToast(`Code promo ${cleanCode} créé.`);
  };

  const handleTogglePromo = async (promo: PromotionDoc) => {
    await updateDoc(doc(db, 'promotions', promo.code), { active: !promo.active });
    setPromotionsList((prev) =>
      prev.map((p) => (p.code === promo.code ? { ...p, active: !p.active } : p))
    );
  };

  const sanitizeTicketPlans = (plans: TicketPlan[]): TicketPlan[] => {
    let unlimitedSeen = false;
    return plans.slice(0, 6).map((p) => {
      const cleanMaketouId = p.maketouProductId?.trim() || '';
      if (p.isUnlimited && !unlimitedSeen) {
        unlimitedSeen = true;
        return {
          ...p,
          isUnlimited: true,
          exposesQuota: -1,
          priceFcfa: Math.max(0, Math.round(Number(p.priceFcfa) || 0)),
          durationDays: Math.max(1, Math.round(Number(p.durationDays) || 30)),
          ...(cleanMaketouId ? { maketouProductId: cleanMaketouId } : { maketouProductId: '' }),
        };
      }
      const quota = Math.max(1, Math.round(Number(p.exposesQuota) || 1));
      return {
        ...p,
        isUnlimited: false,
        exposesQuota: quota,
        priceFcfa: Math.max(0, Math.round(Number(p.priceFcfa) || 0)),
        durationDays: Math.max(1, Math.round(Number(p.durationDays) || 30)),
        durationLabel:
          quota === 1
            ? '1 exposé'
            : `${quota} exposés · ${Math.max(1, Math.round((p.durationDays || 30) / 30))} mois`,
        ...(cleanMaketouId ? { maketouProductId: cleanMaketouId } : { maketouProductId: '' }),
      };
    });
  };

  const handleSavePaymentSettings = async () => {
    setSavingPayments(true);
    try {
      const cleanTickets = sanitizeTicketPlans(ticketPlans).map((t) => {
        if (!t.maketouProductId) {
          const { maketouProductId: _omit, ...rest } = t;
          return rest;
        }
        return t;
      });
      setTicketPlans(cleanTickets);
      const unlimitedTicket = cleanTickets.find((t) => t.isUnlimited);
      const cleanProductId = maketouProductId.trim();
      const next: AppSettingsDoc = {
        ...appSettings,
        pricePerExposeFcfa: Number(priceInput) || 500,
        unlimitedTicketPriceFcfa: unlimitedTicket ? unlimitedTicket.priceFcfa : 6000,
        ticketPlans: cleanTickets,
        waveEnabled,
        airtelEnabled,
        maketouEnabled,
        maketouProductId: cleanProductId,
        maketouUseFreePricing,
        paymentSlug: `${Number(priceInput) || 500}fcfa`,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'settings', 'app'), next);
      onUpdateAppSettings(next);

      const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
      if (idToken) {
        const res = await fetch('/api/admin/providers', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            ...(maketouApiKeyInput.trim() ? { maketouApiKey: maketouApiKeyInput.trim() } : {}),
            maketouProductId: cleanProductId,
            maketouUseFreePricing,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setMaketouStatus({
            configured: Boolean(data.maketouConfigured),
            keyHint: data.maketouKeyHint || '',
            productId: data.maketouProductId || cleanProductId,
          });
          if (maketouApiKeyInput.trim()) {
            setMaketouApiKeyInput('');
          }
        }
      }

      showToast('Configuration Maketou, tickets et paiements enregistrée.');
    } catch (err: any) {
      showToast(err?.message || 'Erreur lors de la sauvegarde des paiements.');
    } finally {
      setSavingPayments(false);
    }
  };

  const handleTestMaketou = async () => {
    setTestingMaketou(true);
    setMaketouTestMsg(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) throw new Error('Session administrateur requise.');
      const res = await fetch('/api/admin/maketou/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          ...(maketouApiKeyInput.trim() ? { maketouApiKey: maketouApiKeyInput.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setMaketouTestMsg({ ok: false, text: data?.error || 'Échec du test Maketou.' });
      } else {
        setMaketouTestMsg({
          ok: true,
          text: data.message || 'Connexion Maketou valide !',
        });
      }
    } catch (err: any) {
      setMaketouTestMsg({ ok: false, text: err?.message || 'Erreur réseau Maketou.' });
    } finally {
      setTestingMaketou(false);
    }
  };

  const syncProvidersToServer = async (overrideModel?: AiModelId): Promise<void> => {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) return;
    const modelToSync = overrideModel || activeModel;
    const res = await fetch('/api/admin/providers', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        activeModel: modelToSync,
        freemodelKey: adminSecrets.freemodelKey || '',
        freemodelBaseUrl: adminSecrets.freemodelBaseUrl || 'https://freemodel.in/v1',
        freemodelModel: adminSecrets.freemodelModel || 'gpt-6-luna',
        openaiKey: adminSecrets.openaiKey || '',
        claudeKey: adminSecrets.claudeKey || '',
        mistralKey: adminSecrets.mistralKey || '',
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setServerProviderStatus((prev) => ({
        ...prev,
        freemodelConfigured: Boolean(data.freemodelConfigured),
        freemodelKeyHint: data.freemodelKeyHint || '',
      }));
    }
  };

  const handleSaveAiSettings = async (overrideModel?: AiModelId) => {
    setSavingAi(true);
    const modelToSave = overrideModel || activeModel;
    try {
      const nextSettings: AppSettingsDoc = {
        ...appSettings,
        activeModel: modelToSave,
        systemPromptTemplate: promptTemplate,
        requireModeration,
        updatedAt: serverTimestamp(),
      };
      await Promise.all([
        setDoc(doc(db, 'settings', 'app'), nextSettings),
        setDoc(doc(db, 'adminSecrets', 'providers'), {
          ...adminSecrets,
          updatedAt: serverTimestamp(),
        }),
        syncProvidersToServer(modelToSave),
      ]);
      onUpdateAppSettings(nextSettings);
      showToast('Configuration IA, clé FreeModel et modèle enregistrés.');
    } catch (err: any) {
      showToast(err?.message || 'Erreur lors de la sauvegarde IA.');
    } finally {
      setSavingAi(false);
    }
  };

  const handleTestPrompt = async () => {
    setTestingPrompt(true);
    setPromptTestPreview(null);
    try {
      await syncProvidersToServer();
      const res = await fetch('/api/ai/test-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ promptTemplate, activeModel }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Erreur test IA');
      setPromptTestPreview(
        `[${data.modelUsed || activeModel}]\n${data.preview}\n\n(Latence : ${data.latencyMs} ms)`
      );
    } catch (err: any) {
      setPromptTestPreview(err?.message || 'Échec du test');
    } finally {
      setTestingPrompt(false);
    }
  };

  const handleApproveExpose = async (exposeId: string) => {
    await updateDoc(doc(db, 'exposes', exposeId), {
      moderationStatus: 'approved',
      updatedAt: serverTimestamp(),
    });
    setExposesList((prev) =>
      prev.map((e) => (e.id === exposeId ? { ...e, moderationStatus: 'approved' } : e))
    );
    showToast('Exposé approuvé.');
  };

  const handleGrantStudentSubscription = async (student: UserProfile) => {
    const unlimitedTicket =
      ticketPlans.find((t) => t.isUnlimited) || DEFAULT_TICKET_PLANS[3];
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + (unlimitedTicket.durationDays || 30));
    const formatted = expiryDate.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    await updateDoc(doc(db, 'users', student.uid), {
      subscriptionStatus: 'active',
      subscriptionPlan: `${unlimitedTicket.name} (Admin)`,
      subscriptionExpiresAt: formatted,
      subscriptionExposesTotal: -1,
      subscriptionExposesRemaining: -1,
      updatedAt: serverTimestamp(),
    });
    setUsersList((prev) =>
      prev.map((u) =>
        u.uid === student.uid
          ? {
              ...u,
              subscriptionStatus: 'active',
              subscriptionPlan: `${unlimitedTicket.name} (Admin)`,
              subscriptionExposesTotal: -1,
              subscriptionExposesRemaining: -1,
            }
          : u
      )
    );
    showToast(`${unlimitedTicket.name} activé pour ${student.displayName}.`);
  };

  const handleExportCodesCsv = () => {
    const rows = [
      ['Code', 'Statut', 'Duree', 'Eleve', 'Expiration'].join(','),
      ...codesList.map((c) =>
        [
          c.code,
          c.status === 'available' ? 'Disponible' : 'Utilise',
          c.durationLabel,
          c.assignedStudentEmail || '',
          c.expiresAt,
        ].join(',')
      ),
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'exposeplus-codes-activation.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const filteredCodes = codesList.filter((c) => {
    const matchesQuery =
      c.code.toLowerCase().includes(codeSearch.toLowerCase()) ||
      (c.assignedStudentEmail || '').toLowerCase().includes(codeSearch.toLowerCase());
    const matchesStatus = codeStatusFilter === 'all' || c.status === codeStatusFilter;
    return matchesQuery && matchesStatus;
  });

  const filteredUsers = usersList.filter((u) => {
    const matchesSearch =
      u.displayName.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase());
    const matchesClass =
      userClassFilter === 'Tous' ||
      (userClassFilter === 'Actifs'
        ? u.subscriptionStatus === 'active'
        : u.classLevel === userClassFilter);
    return matchesSearch && matchesClass;
  });

  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://exposeplus.app';

  const navItems: Array<{ id: AdminTab; label: string; icon: any; badge?: number }> = [
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
    { id: 'codes', label: "Codes d'activation", icon: KeyRound, badge: availableCodesCount },
    { id: 'payments', label: 'Paiements & Promos', icon: CreditCard },
    { id: 'users', label: 'Utilisateurs & Ambassadeurs', icon: Users },
    { id: 'ai', label: 'IA & Clés API', icon: Sparkles },
    {
      id: 'exposes',
      label: 'Exposés & Modération',
      icon: FileText,
      badge: exposesList.filter((e) => e.moderationStatus === 'pending').length,
    },
  ];

  // Daily bar data from real exposesList
  const dayLabels = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
  const barCounts = [0, 0, 0, 0, 0, 0, 0];
  exposesList.forEach((exp) => {
    const dt = exp.createdAt?.toDate ? exp.createdAt.toDate() : new Date();
    barCounts[dt.getDay()] += 1;
  });
  const maxBar = Math.max(1, ...barCounts);

  return (
    <div className="min-h-screen bg-[#F2F5FA] flex">
      {/* Sidebar Desktop */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0B1E42] text-white flex flex-col justify-between transition-transform lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5 space-y-6">
          <div className="flex items-center justify-between">
            <Logo variant="light" compact showTagline />
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-1">
            <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Menu principal
            </p>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors ${
                    active
                      ? 'bg-[#FF7A18] text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 space-y-3 border-t border-white/10">
          <button
            onClick={onSwitchToStudent}
            className="w-full h-10 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <BookOpen className="w-4 h-4 text-[#FF7A18]" />
            Voir l’espace Élève
          </button>

          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{userProfile.displayName}</p>
              <p className="text-[11px] text-slate-400 truncate">{userProfile.email}</p>
            </div>
            <button
              onClick={() => signOut(auth)}
              title="Déconnexion"
              className="p-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Admin Header */}
        <header className="h-16 bg-white border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-[#0B1E42]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#0B1E42] truncate">
                {navItems.find((i) => i.id === activeTab)?.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={loadAllAdminData}
              className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0B1E42] flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              Actualiser
            </button>
            <button
              onClick={onSwitchToStudent}
              className="px-4 py-2 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Nouvel exposé
            </button>
          </div>
        </header>

        {toastMsg && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#0B1E42] text-white px-4 py-3 rounded-xl shadow-lg text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#FF7A18]" />
            <span>{toastMsg}</span>
          </div>
        )}

        <main className="p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Utilisateurs</span>
                    <Users className="w-4 h-4 text-[#0B1E42]" />
                  </div>
                  <p className="font-display text-3xl font-extrabold text-[#0B1E42] mt-2 tabular-nums">
                    {usersList.length}
                  </p>
                  <p className="text-xs text-emerald-700 font-medium mt-1">
                    Inscrits par email
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Exposés générés</span>
                    <FileText className="w-4 h-4 text-[#FF7A18]" />
                  </div>
                  <p className="font-display text-3xl font-extrabold text-[#0B1E42] mt-2 tabular-nums">
                    {exposesList.length}
                  </p>
                  <p className="text-xs text-slate-500 font-medium mt-1">
                    Avec sources vérifiées IA
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Revenus</span>
                    <CreditCard className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="font-display text-3xl font-extrabold text-[#0B1E42] mt-2 tabular-nums">
                    {totalRevenueFcfa.toLocaleString('fr-FR')} <span className="text-sm font-bold">FCFA</span>
                  </p>
                  <p className="text-xs text-emerald-700 font-medium mt-1 tabular-nums">
                    {transactionsList.length} transaction(s)
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Ambassadeurs</span>
                    <Award className="w-4 h-4 text-violet-600" />
                  </div>
                  <p className="font-display text-3xl font-extrabold text-[#0B1E42] mt-2 tabular-nums">
                    {ambassadorsList.length}
                  </p>
                  <p className="text-xs text-slate-500 font-medium mt-1 tabular-nums">
                    {availableCodesCount} codes dispos
                  </p>
                </div>
              </div>

              {/* Quick API Key & AI Engine Shortcut */}
              <div className="bg-white rounded-2xl border border-orange-200/80 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center shrink-0">
                    <KeyRound className="w-5 h-5 text-[#FF7A18]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-sm sm:text-base font-bold text-[#0B1E42]">
                        Clés API & Moteur IA actif
                      </h2>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                          serverProviderStatus.freemodelConfigured
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {serverProviderStatus.freemodelConfigured
                          ? `FreeModel actif (${serverProviderStatus.freemodelKeyHint})`
                          : 'Clé FreeModel à configurer'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Modèle actif :{' '}
                      <span className="font-mono font-semibold text-[#0B1E42]">
                        {activeModel === 'freemodel'
                          ? `FreeModel (${adminSecrets.freemodelModel || 'gpt-6-luna'})`
                          : activeModel}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('ai')}
                  className="px-4 h-10 rounded-xl bg-[#0B1E42] hover:bg-[#152D5B] text-white text-xs font-semibold inline-flex items-center gap-2 shrink-0"
                >
                  <KeyRound className="w-4 h-4 text-[#FF7A18]" />
                  Ajouter / Gérer ma clé API
                </button>
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-display text-base font-bold text-[#0B1E42]">
                        Revenus & Abonnements
                      </h2>
                      <p className="text-xs text-slate-500">
                        Évolution des encaissements (FCFA) et codes d’activation
                      </p>
                    </div>
                    <span className="font-mono text-sm font-extrabold text-[#FF7A18] tabular-nums">
                      {totalRevenueFcfa.toLocaleString('fr-FR')} FCFA
                    </span>
                  </div>

                  {/* Smooth Area Curve */}
                  <div className="w-full h-28 pt-2">
                    <svg viewBox="0 0 400 90" className="w-full h-full overflow-visible" aria-hidden="true">
                      <defs>
                        <linearGradient id="revArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#FF7A18" stopOpacity="0.32" />
                          <stop offset="100%" stopColor="#FF7A18" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M 0 72 Q 65 55, 130 60 T 260 40 T 400 18 L 400 90 L 0 90 Z"
                        fill="url(#revArea)"
                      />
                      <path
                        d="M 0 72 Q 65 55, 130 60 T 260 40 T 400 18"
                        fill="none"
                        stroke="#FF7A18"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                      />
                      <circle cx="260" cy="40" r="4.5" fill="#FF7A18" stroke="#FFFFFF" strokeWidth="2" />
                      <circle cx="400" cy="18" r="4.5" fill="#FF7A18" stroke="#FFFFFF" strokeWidth="2" />
                    </svg>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-[#F2F5FA]">
                      <p className="text-xs text-slate-500">Codes utilisés</p>
                      <p className="font-display text-lg font-extrabold text-[#0B1E42] tabular-nums mt-0.5">
                        {usedCodesCount}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F2F5FA]">
                      <p className="text-xs text-slate-500">Codes disponibles</p>
                      <p className="font-display text-lg font-extrabold text-[#FF7A18] tabular-nums mt-0.5">
                        {availableCodesCount}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F2F5FA]">
                      <p className="text-xs text-slate-500">Promos actives</p>
                      <p className="font-display text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
                        {promotionsList.filter((p) => p.active).length}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-display text-base font-bold text-[#0B1E42]">
                        Exposés par jour
                      </h2>
                      <p className="text-xs text-slate-500">Répartition hebdomadaire</p>
                    </div>
                    <BarChart3 className="w-5 h-5 text-[#0B1E42]" />
                  </div>
                  <div className="h-36 flex items-end justify-between gap-2 pt-4">
                    {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((lbl, idx) => {
                      const dayIdx = (idx + 1) % 7;
                      const count = barCounts[dayIdx];
                      const heightPct = Math.max(12, Math.round((count / maxBar) * 100));
                      return (
                        <div key={lbl} className="flex-1 flex flex-col items-center gap-1.5">
                          <div className="w-full h-24 flex items-end justify-center">
                            <div
                              className={`w-full max-w-[28px] rounded-t-lg transition-all ${
                                idx % 2 === 1 ? 'bg-[#FF7A18]' : 'bg-[#0B1E42]'
                              }`}
                              style={{ height: `${heightPct}%` }}
                              title={`${lbl}: ${count}`}
                            />
                          </div>
                          <span className="text-[11px] font-semibold text-slate-500">{lbl}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Recent Activity & Popular Topics */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
                  <h2 className="font-display text-base font-bold text-[#0B1E42]">
                    Activité récente
                  </h2>
                  {exposesList.length === 0 && transactionsList.length === 0 ? (
                    <p className="text-sm text-slate-500 py-4">
                      Aucune activité enregistrée pour le moment.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {exposesList.slice(0, 5).map((exp) => (
                        <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#0B1E42] truncate">
                              {exp.ownerEmail} a généré un exposé
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              « {exp.title} » · {exp.subject} · {exp.classLevel}
                            </p>
                          </div>
                          <span className="text-xs font-mono font-semibold text-emerald-700 shrink-0 tabular-nums">
                            {exp.qualityScore}%
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-[#0B1E42]">
                      Top exposés populaires
                    </h2>
                    <button
                      onClick={() => setActiveTab('exposes')}
                      className="text-xs font-bold text-[#FF7A18] hover:underline"
                    >
                      Voir tout
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {(exposesList.length > 0
                      ? exposesList.slice(0, 4).map((e, i) => ({
                          rank: i + 1,
                          title: e.title,
                          meta: `${e.subject} · ${e.classLevel}`,
                        }))
                      : [
                          { rank: 1, title: "L'eau, une ressource à protéger", meta: 'Histoire-Géo · 3e' },
                          { rank: 2, title: 'Les énergies renouvelables', meta: 'SVT · 2e' },
                          { rank: 3, title: 'La Révolution française', meta: 'Histoire-Géo · 4e' },
                          { rank: 4, title: 'La photosynthèse', meta: 'SVT · 3e' },
                        ]
                    ).map((item) => (
                      <div key={item.rank} className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F2F5FA]/70">
                        <span
                          className={`w-7 h-7 rounded-lg font-mono font-bold text-xs flex items-center justify-center shrink-0 ${
                            item.rank === 1
                              ? 'bg-[#FF7A18] text-white'
                              : item.rank === 2
                                ? 'bg-[#0B1E42] text-white'
                                : 'bg-slate-200 text-[#0B1E42]'
                          }`}
                        >
                          {item.rank}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0B1E42] truncate">{item.title}</p>
                          <p className="text-[11px] text-slate-500">{item.meta}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0B1E42]">Objectif mensuel d’exposés</span>
                      <span className="font-mono font-bold text-[#FF7A18] tabular-nums">
                        {Math.min(100, Math.round((Math.max(1, exposesList.length) / 50) * 100))}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-[#FF7A18]"
                        style={{
                          width: `${Math.min(100, Math.max(8, Math.round((exposesList.length / 50) * 100)))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      onClick={() => setActiveTab('codes')}
                      className="p-2.5 rounded-xl bg-[#F2F5FA] hover:bg-orange-50 text-center text-[11px] font-bold text-[#0B1E42] transition-colors"
                    >
                      + Codes
                    </button>
                    <button
                      onClick={() => setActiveTab('users')}
                      className="p-2.5 rounded-xl bg-[#F2F5FA] hover:bg-orange-50 text-center text-[11px] font-bold text-[#0B1E42] transition-colors"
                    >
                      Ambassadeurs
                    </button>
                    <button
                      onClick={() => setActiveTab('ai')}
                      className="p-2.5 rounded-xl bg-[#F2F5FA] hover:bg-orange-50 text-center text-[11px] font-bold text-[#0B1E42] transition-colors"
                    >
                      IA intégrée
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ACTIVATION CODES */}
          {activeTab === 'codes' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
                  <p className="text-xs font-semibold text-slate-500">Codes disponibles</p>
                  <p className="font-display text-3xl font-extrabold text-emerald-700 mt-1 tabular-nums">
                    {availableCodesCount}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
                  <p className="text-xs font-semibold text-slate-500">Codes utilisés</p>
                  <p className="font-display text-3xl font-extrabold text-[#FF7A18] mt-1 tabular-nums">
                    {usedCodesCount}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
                  <p className="text-xs font-semibold text-slate-500">Abonnements actifs</p>
                  <p className="font-display text-3xl font-extrabold text-[#0B1E42] mt-1 tabular-nums">
                    {usersList.filter((u) => u.subscriptionStatus === 'active').length}
                  </p>
                </div>
              </div>

              {/* Generator Card */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B1E42]">
                      Générer de nouveaux codes
                    </h2>
                    <p className="text-xs text-slate-500">
                      Choisissez la durée et la quantité, puis cliquez sur Générer les codes.
                    </p>
                  </div>
                  <button
                    onClick={handleExportCodesCsv}
                    className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0B1E42] flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Exporter CSV
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1E42] mb-2">
                      Ticket / Formule attribué(e) par ces codes
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {ticketPlans.map((ticket) => {
                        const selected = selectedCodeTicketId === ticket.id;
                        return (
                          <button
                            key={ticket.id}
                            type="button"
                            onClick={() => setSelectedCodeTicketId(ticket.id)}
                            className={`p-3 rounded-xl border-2 text-left transition-colors ${
                              selected
                                ? 'border-[#FF7A18] bg-orange-50/70'
                                : 'border-slate-200 bg-[#F2F5FA]/50 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#0B1E42] truncate">
                                {ticket.name}
                              </span>
                              <span
                                className={`text-[11px] font-mono font-bold tabular-nums ${
                                  ticket.isUnlimited ? 'text-[#FF7A18]' : 'text-emerald-700'
                                }`}
                              >
                                {ticket.isUnlimited ? 'Illimité' : `${ticket.exposesQuota} exp.`}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                              {ticket.priceFcfa.toLocaleString('fr-FR')} FCFA · {ticket.durationLabel}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
                    <div>
                      <label className="block text-xs font-bold text-[#0B1E42] mb-2">
                        Quantité de codes (max 500)
                      </label>
                      <div className="inline-flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setCodeQuantity((q) => Math.max(1, q - 5))}
                          className="w-10 h-10 flex items-center justify-center hover:bg-slate-50 text-[#0B1E42]"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={codeQuantity}
                          onChange={(e) => setCodeQuantity(Number(e.target.value) || 1)}
                          className="w-16 h-10 text-center font-mono font-bold text-sm text-[#0B1E42] focus:outline-none tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => setCodeQuantity((q) => Math.min(500, q + 5))}
                          className="w-10 h-10 flex items-center justify-center hover:bg-slate-50 text-[#0B1E42]"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleGenerateCodes}
                      disabled={generatingCodes}
                      className="h-11 px-6 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white font-semibold text-sm flex items-center gap-2 transition-colors disabled:opacity-60"
                    >
                      <Sparkles className="w-4 h-4" />
                      {generatingCodes ? 'Génération...' : 'Générer les codes'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Codes Table */}
              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-display font-bold text-[#0B1E42]">
                    Codes générés ({filteredCodes.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={codeSearch}
                        onChange={(e) => setCodeSearch(e.target.value)}
                        placeholder="Rechercher un code..."
                        className="h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-[#FF7A18]"
                      />
                    </div>
                    <select
                      value={codeStatusFilter}
                      onChange={(e) => setCodeStatusFilter(e.target.value as any)}
                      className="h-9 px-3 rounded-lg border border-slate-200 text-xs bg-white font-semibold text-[#0B1E42]"
                    >
                      <option value="all">Tous les statuts</option>
                      <option value="available">Disponible</option>
                      <option value="used">Utilisé</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F2F5FA] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Code d’activation</th>
                        <th className="py-3 px-4">Ticket & Exposés</th>
                        <th className="py-3 px-4">Statut</th>
                        <th className="py-3 px-4">Élève</th>
                        <th className="py-3 px-4">Expiration</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredCodes.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-500 text-sm">
                            Aucun code généré pour le moment. Cliquez sur « Générer les codes ».
                          </td>
                        </tr>
                      ) : (
                        filteredCodes.slice(0, 50).map((c) => {
                          const shareUrl = `${originUrl}/?code=${c.code}`;
                          const quotaLabel =
                            c.exposesQuota === undefined || c.exposesQuota === -1
                              ? 'Illimité'
                              : `${c.exposesQuota} exposé(s)`;
                          const waHref = `https://wa.me/?text=${encodeURIComponent(
                            `Voici ton code d'abonnement Exposé+ (${c.ticketName || c.durationLabel} · ${quotaLabel}) : ${c.code}\nActive-le directement ici : ${shareUrl}`
                          )}`;
                          return (
                            <tr key={c.code} className="hover:bg-slate-50/80">
                              <td className="py-3 px-4 font-mono font-bold text-[#0B1E42]">
                                {c.code}
                              </td>
                              <td className="py-3 px-4 text-xs">
                                <p className="font-bold text-[#0B1E42]">
                                  {c.ticketName || c.durationLabel}
                                </p>
                                <p className="text-slate-500 tabular-nums">{quotaLabel}</p>
                              </td>
                              <td className="py-3 px-4 text-xs font-semibold">
                                {c.status === 'available' ? (
                                  <span className="text-emerald-700">Disponible</span>
                                ) : (
                                  <span className="text-slate-500">Utilisé</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600">
                                {c.assignedStudentEmail || '—'}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                                {c.expiresAt}
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    onClick={() => copyText(c.code, `Code ${c.code} copié`)}
                                    title="Copier le code"
                                    className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-[#0B1E42]"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() =>
                                      copyText(shareUrl, `Lien d'activation copié (${c.code})`)
                                    }
                                    title="Copier le lien d'abonnement"
                                    className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-[#FF7A18]"
                                  >
                                    <Link2 className="w-3.5 h-3.5" />
                                  </button>
                                  <a
                                    href={waHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Partager par WhatsApp"
                                    className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                  </a>
                                  {c.status === 'available' && (
                                    <button
                                      onClick={() => handleDeleteCode(c.code)}
                                      title="Supprimer"
                                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PAYMENTS & PROMOTIONS */}
          {activeTab === 'payments' && (
            <div className="space-y-6">
              {/* Maketou Payment Gateway Card */}
              <div className="bg-white rounded-2xl border border-orange-200/90 p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center shrink-0">
                      <Globe className="w-5 h-5 text-[#FF7A18]" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-lg font-bold text-[#0B1E42]">
                          Passerelle Maketou (Bénin, Afrique & International)
                        </h2>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md ${
                            maketouStatus.configured
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {maketouStatus.configured
                            ? `Clé connectée (${maketouStatus.keyHint})`
                            : 'Clé API à ajouter'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Accepte les paiements par Mobile Money (MTN, Moov, Wave, Orange, Airtel...) et cartes bancaires internationales Visa/Mastercard avec activation automatique du ticket après paiement.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMaketouEnabled((v) => !v)}
                      className={`px-3.5 h-9 rounded-xl text-xs font-bold transition-colors ${
                        maketouEnabled
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {maketouEnabled ? 'Maketou Activé' : 'Maketou Désactivé'}
                    </button>
                    <a
                      href="https://app.maketou.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 h-9 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0B1E42] inline-flex items-center gap-1.5"
                    >
                      Ouvrir Maketou
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                {/* Guide steps */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-[#F2F5FA] p-4 rounded-2xl border border-slate-200/80">
                  <div className="space-y-1">
                    <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-[#FF7A18]">
                      Étape 1 · Clé API
                    </span>
                    <p className="text-xs font-bold text-[#0B1E42]">Autres &gt; Clés API</p>
                    <p className="text-[11px] text-slate-600">
                      Dans votre boutique Maketou, créez une clé API secrète et collez-la ci-dessous.
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-[#FF7A18]">
                      Étape 2 · Produit
                    </span>
                    <p className="text-xs font-bold text-[#0B1E42]">Activez le « Prix libre »</p>
                    <p className="text-[11px] text-slate-600">
                      Créez 1 produit publié en mode Prix libre (min. 100 ou 500 FCFA) pour tous vos tickets.
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-[#FF7A18]">
                      Étape 3 · ID Produit
                    </span>
                    <p className="text-xs font-bold text-[#0B1E42]">Partager &gt; ID public</p>
                    <p className="text-[11px] text-slate-600">
                      Copiez l’identifiant public du produit (`productDocumentId`) dans le champ ci-dessous.
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-[#FF7A18]">
                      Étape 4 · Activation
                    </span>
                    <p className="text-xs font-bold text-[#0B1E42]">Testez & Enregistrez</p>
                    <p className="text-[11px] text-slate-600">
                      Après paiement, l’élève revient sur le site et son ticket s’active automatiquement.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1E42] mb-1.5">
                      Clé API Maketou (stockée uniquement sur le serveur)
                    </label>
                    <div className="relative">
                      <input
                        type={showMaketouKey ? 'text' : 'password'}
                        value={maketouApiKeyInput}
                        onChange={(e) => setMaketouApiKeyInput(e.target.value)}
                        placeholder={
                          maketouStatus.keyHint
                            ? `Actuelle : ${maketouStatus.keyHint} (coller pour remplacer)`
                            : 'Collez votre clé API Maketou ici...'
                        }
                        className="w-full h-11 pl-3.5 pr-10 rounded-xl bg-[#F2F5FA] border border-slate-200 font-mono text-xs text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMaketouKey((v) => !v)}
                        title={showMaketouKey ? 'Masquer la clé' : 'Afficher la clé'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B1E42]"
                      >
                        {showMaketouKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1E42] mb-1.5">
                      Identifiant public du produit Maketou (productDocumentId)
                    </label>
                    <input
                      type="text"
                      value={maketouProductId}
                      onChange={(e) => setMaketouProductId(e.target.value)}
                      placeholder="Ex : clx9abc123... (depuis Partager > Identifiant public)"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F2F5FA] border border-slate-200 font-mono text-xs text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F2F5FA] border border-slate-200">
                    <div>
                      <p className="text-xs font-bold text-[#0B1E42]">
                        Mode Prix libre (1 seul produit pour tous les tickets)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Envoie automatiquement le prix exact du ticket choisi par l’élève.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMaketouUseFreePricing((v) => !v)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 ${
                        maketouUseFreePricing
                          ? 'bg-[#0B1E42] text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {maketouUseFreePricing ? 'Activé' : 'Prix fixe par ticket'}
                    </button>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                      URL Webhook Maketou (copiez dans Maketou si souhaité)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        readOnly
                        value={`${originUrl}/api/webhooks/maketou-cart`}
                        className="flex-1 h-10 px-3 rounded-xl bg-[#F2F5FA] border border-slate-200 font-mono text-[11px] text-[#0B1E42]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          copyText(`${originUrl}/api/webhooks/maketou-cart`, 'URL Webhook copiée !')
                        }
                        className="h-10 px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0B1E42] inline-flex items-center gap-1.5"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copier
                      </button>
                    </div>
                  </div>
                </div>

                {maketouTestMsg && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                      maketouTestMsg.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>{maketouTestMsg.text}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleTestMaketou}
                    disabled={testingMaketou}
                    className="px-4 h-10 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0B1E42] disabled:opacity-60"
                  >
                    {testingMaketou ? 'Test en cours...' : 'Tester la connexion Maketou'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSavePaymentSettings}
                    disabled={savingPayments}
                    className="px-5 h-10 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-xs font-semibold disabled:opacity-60"
                  >
                    {savingPayments ? 'Enregistrement...' : 'Enregistrer Maketou & Tarifs'}
                  </button>
                </div>
              </div>

              {/* Tickets & Tarif Ticket Illimité Unique */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B1E42]">
                      Tickets d’abonnement & Tarif du Ticket Illimité
                    </h2>
                    <p className="text-xs text-slate-500">
                      Définissez le nombre d’exposés et le prix de chaque ticket. Un seul ticket illimité est autorisé sur la plateforme.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSavePaymentSettings}
                    disabled={savingPayments}
                    className="px-4 h-10 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-xs font-semibold disabled:opacity-60"
                  >
                    {savingPayments ? 'Enregistrement...' : 'Enregistrer les tickets & tarifs'}
                  </button>
                </div>

                {/* Single Unlimited Ticket Highlight */}
                {ticketPlans
                  .filter((t) => t.isUnlimited)
                  .slice(0, 1)
                  .map((unlim) => (
                    <div
                      key={unlim.id}
                      className="p-4 sm:p-5 rounded-2xl bg-[#0B1E42] text-white space-y-3"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                        <div className="md:col-span-5 flex items-center gap-3">
                          <div className="w-11 h-11 rounded-xl bg-[#FF7A18] text-white flex items-center justify-center shrink-0">
                            <InfinityIcon className="w-6 h-6" />
                          </div>
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
                              Ticket Illimité unique
                            </p>
                            <p className="font-display font-bold text-base">{unlim.name}</p>
                          </div>
                        </div>
                        <div className="md:col-span-3">
                          <label className="block text-[11px] text-slate-300 mb-1">
                            Durée (jours)
                          </label>
                          <select
                            value={unlim.durationDays}
                            onChange={(e) => {
                              const days = Number(e.target.value) || 30;
                              const label =
                                days >= 280
                                  ? 'Illimité · Année'
                                  : days >= 80
                                    ? 'Illimité · 3 mois'
                                    : 'Illimité · 1 mois';
                              setTicketPlans((prev) =>
                                prev.map((t) =>
                                  t.id === unlim.id
                                    ? { ...t, durationDays: days, durationLabel: label }
                                    : t
                                )
                              );
                            }}
                            className="w-full h-9 px-2.5 rounded-lg bg-white/10 border border-white/20 text-xs font-semibold text-white"
                          >
                            <option value={30} className="text-[#0B1E42]">30 jours (1 mois)</option>
                            <option value={90} className="text-[#0B1E42]">90 jours (3 mois)</option>
                            <option value={300} className="text-[#0B1E42]">300 jours (Année)</option>
                          </select>
                        </div>
                        <div className="md:col-span-4">
                          <label className="block text-[11px] text-slate-300 mb-1">
                            Prix du Ticket Illimité (FCFA)
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              step={500}
                              value={unlim.priceFcfa}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                setTicketPlans((prev) =>
                                  prev.map((t) =>
                                    t.id === unlim.id ? { ...t, priceFcfa: val } : t
                                  )
                                );
                              }}
                              className="w-full h-9 px-3 rounded-lg bg-white text-[#0B1E42] font-mono font-bold text-sm tabular-nums"
                            />
                            <span className="text-xs font-bold text-orange-300 shrink-0">FCFA</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-3">
                        <label className="text-[11px] text-slate-300 shrink-0">
                          ID produit Maketou dédié (optionnel) :
                        </label>
                        <input
                          type="text"
                          value={unlim.maketouProductId || ''}
                          onChange={(e) =>
                            setTicketPlans((prev) =>
                              prev.map((t) =>
                                t.id === unlim.id
                                  ? { ...t, maketouProductId: e.target.value }
                                  : t
                              )
                            )
                          }
                          placeholder="Laisser vide pour utiliser le produit global en Prix libre"
                          className="flex-1 min-w-[220px] h-8 px-2.5 rounded-lg bg-white/10 border border-white/20 font-mono text-[11px] text-white placeholder:text-slate-400"
                        />
                      </div>
                    </div>
                  ))}

                {/* Finite Quota Tickets */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {ticketPlans
                    .filter((t) => !t.isUnlimited)
                    .map((ticket) => (
                      <div
                        key={ticket.id}
                        className="p-4 rounded-2xl border border-slate-200 bg-[#F2F5FA]/60 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Ticket className="w-4 h-4 text-[#FF7A18]" />
                            <input
                              type="text"
                              value={ticket.name}
                              onChange={(e) =>
                                setTicketPlans((prev) =>
                                  prev.map((t) =>
                                    t.id === ticket.id ? { ...t, name: e.target.value } : t
                                  )
                                )
                              }
                              className="font-display font-bold text-sm text-[#0B1E42] bg-transparent border-b border-transparent focus:border-[#FF7A18] focus:outline-none w-36"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                              Nb d’exposés
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={500}
                              value={ticket.exposesQuota}
                              onChange={(e) => {
                                const q = Math.max(1, Number(e.target.value) || 1);
                                setTicketPlans((prev) =>
                                  prev.map((t) =>
                                    t.id === ticket.id ? { ...t, exposesQuota: q } : t
                                  )
                                );
                              }}
                              className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 font-mono text-xs font-bold text-[#0B1E42] tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                              Prix (FCFA)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={100}
                              value={ticket.priceFcfa}
                              onChange={(e) => {
                                const p = Math.max(0, Number(e.target.value) || 0);
                                setTicketPlans((prev) =>
                                  prev.map((t) =>
                                    t.id === ticket.id ? { ...t, priceFcfa: p } : t
                                  )
                                );
                              }}
                              className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 font-mono text-xs font-bold text-[#0B1E42] tabular-nums"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                            ID produit Maketou (optionnel)
                          </label>
                          <input
                            type="text"
                            value={ticket.maketouProductId || ''}
                            onChange={(e) =>
                              setTicketPlans((prev) =>
                                prev.map((t) =>
                                  t.id === ticket.id
                                    ? { ...t, maketouProductId: e.target.value }
                                    : t
                                )
                              )
                            }
                            placeholder="Vide = produit global"
                            className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-200 font-mono text-[11px] text-[#0B1E42]"
                          />
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* Payment Link + Mobile Money Toggles */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Lien de paiement actif
                  </p>
                  <h2 className="font-display text-2xl font-extrabold text-[#0B1E42]">
                    {priceInput} FCFA par exposé
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      readOnly
                      value={`${originUrl}/?pay=${priceInput}fcfa`}
                      className="flex-1 min-w-[220px] h-11 px-3.5 rounded-xl bg-[#F2F5FA] border border-slate-200 font-mono text-xs text-[#0B1E42]"
                    />
                    <button
                      onClick={() =>
                        copyText(
                          `${originUrl}/?pay=${priceInput}fcfa`,
                          'Lien de paiement copié !'
                        )
                      }
                      className="h-11 px-5 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copier
                    </button>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <label className="text-xs font-bold text-[#0B1E42]">
                      Tarif unitaire (FCFA) :
                    </label>
                    <input
                      type="number"
                      value={priceInput}
                      onChange={(e) => setPriceInput(Number(e.target.value) || 0)}
                      className="w-28 h-9 px-3 rounded-lg border border-slate-200 font-mono text-sm font-bold text-[#0B1E42] tabular-nums"
                    />
                    <button
                      onClick={handleSavePaymentSettings}
                      className="px-4 h-9 rounded-lg bg-[#0B1E42] text-white text-xs font-semibold"
                    >
                      Enregistrer
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
                  <h2 className="font-display text-base font-bold text-[#0B1E42]">
                    Moyens de paiement acceptés
                  </h2>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F2F5FA]">
                      <div>
                        <p className="text-sm font-bold text-[#0B1E42]">Wave / Orange Money</p>
                        <p className="text-xs text-slate-500">Paiement mobile instantané</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setWaveEnabled((v) => !v)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                          waveEnabled
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {waveEnabled ? 'Activé' : 'Désactivé'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F2F5FA]">
                      <div>
                        <p className="text-sm font-bold text-[#0B1E42]">Airtel Money</p>
                        <p className="text-xs text-slate-500">Mobile Money</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAirtelEnabled((v) => !v)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                          airtelEnabled
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {airtelEnabled ? 'Activé' : 'Désactivé'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Transactions */}
              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="p-5 border-b border-slate-100">
                  <h3 className="font-display font-bold text-[#0B1E42]">
                    Transactions récentes ({transactionsList.length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F2F5FA] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Étudiant</th>
                        <th className="py-3 px-4">Exposé choisi</th>
                        <th className="py-3 px-4">Montant</th>
                        <th className="py-3 px-4">Méthode</th>
                        <th className="py-3 px-4">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {transactionsList.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-slate-500 text-sm">
                            Aucune transaction enregistrée pour le moment.
                          </td>
                        </tr>
                      ) : (
                        transactionsList.map((tx) => (
                          <tr key={tx.id}>
                            <td className="py-3 px-4">
                              <p className="font-bold text-[#0B1E42] text-xs">{tx.studentName}</p>
                              <p className="text-xs text-slate-500">{tx.studentEmail}</p>
                            </td>
                            <td className="py-3 px-4 text-xs text-[#0B1E42]">{tx.exposeTitle}</td>
                            <td className="py-3 px-4 font-mono font-bold text-xs text-[#0B1E42] tabular-nums">
                              {tx.amountFcfa} FCFA
                            </td>
                            <td className="py-3 px-4 text-xs font-semibold text-slate-600">
                              {tx.method}
                            </td>
                            <td className="py-3 px-4 text-xs font-semibold text-emerald-700">
                              Payé
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Promotions */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5">
                <h3 className="font-display text-lg font-bold text-[#0B1E42]">
                  Promotions & Codes de réduction
                </h3>

                <form onSubmit={handleCreatePromo} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    value={newPromoCode}
                    onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                    placeholder="Code (ex : RENTREE50)"
                    className="h-10 px-3 rounded-xl border border-slate-200 font-mono text-xs uppercase"
                  />
                  <input
                    type="text"
                    required
                    value={newPromoLabel}
                    onChange={(e) => setNewPromoLabel(e.target.value)}
                    placeholder="Description (ex : -50% sur tous les exposés)"
                    className="h-10 px-3 rounded-xl border border-slate-200 text-xs sm:col-span-2"
                  />
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={newPromoDiscount}
                      onChange={(e) => setNewPromoDiscount(Number(e.target.value) || 10)}
                      className="w-20 h-10 px-2 rounded-xl border border-slate-200 font-mono text-xs text-center"
                    />
                    <button
                      type="submit"
                      className="flex-1 h-10 rounded-xl bg-[#FF7A18] text-white text-xs font-semibold"
                    >
                      + Créer
                    </button>
                  </div>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {promotionsList.map((promo) => (
                    <div
                      key={promo.code}
                      className="p-4 rounded-2xl border border-slate-200 bg-[#F2F5FA]/50 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#FF7A18]">{promo.badgeText}</span>
                        <span
                          className={`text-xs font-semibold ${
                            promo.active ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {promo.active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="font-mono text-xl font-extrabold text-[#0B1E42]">
                        {promo.code}
                      </p>
                      <p className="text-xs text-slate-600">{promo.label}</p>
                      <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
                        <span className="tabular-nums">Utilisé {promo.usedCount} fois</span>
                        <button
                          onClick={() => handleTogglePromo(promo)}
                          className="font-semibold text-[#0B1E42] hover:underline"
                        >
                          {promo.active ? 'Désactiver' : 'Activer'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: USERS & AMBASSADORS */}
          {activeTab === 'users' && (
            <div className="space-y-6">
              {/* Students List */}
              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B1E42]">
                      Utilisateurs ({filteredUsers.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Liste des élèves inscrits et gestion de leurs abonnements
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Rechercher un élève..."
                        className="h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F2F5FA]">
                      {['Tous', '2e', '3e', 'Terminale', 'Actifs'].map((flt) => (
                        <button
                          key={flt}
                          onClick={() => setUserClassFilter(flt)}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                            userClassFilter === flt
                              ? 'bg-[#0B1E42] text-white'
                              : 'text-slate-600 hover:text-[#0B1E42]'
                          }`}
                        >
                          {flt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F2F5FA] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Utilisateur</th>
                        <th className="py-3 px-4">Classe</th>
                        <th className="py-3 px-4">Exposés</th>
                        <th className="py-3 px-4">Abonnement</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredUsers.map((u) => (
                        <tr key={u.uid}>
                          <td className="py-3 px-4">
                            <p className="font-bold text-[#0B1E42] text-xs">{u.displayName}</p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold text-[#0B1E42]">
                            {u.classLevel}
                          </td>
                          <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#0B1E42]">
                            {u.exposesCount} exposé(s)
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold">
                            {u.subscriptionStatus === 'active' ? (
                              <span className="text-emerald-700 tabular-nums">
                                Actif · {u.subscriptionPlan || 'Code'} (
                                {u.subscriptionExposesRemaining === undefined ||
                                u.subscriptionExposesRemaining === -1
                                  ? 'Illimité'
                                  : `${u.subscriptionExposesRemaining}/${u.subscriptionExposesTotal ?? u.subscriptionExposesRemaining} restants`}
                                )
                              </span>
                            ) : (
                              <span className="text-slate-500">
                                {u.freeExposesRemaining > 0
                                  ? '1 gratuit dispo'
                                  : u.paidCredits > 0
                                    ? `${u.paidCredits} crédit(s)`
                                    : 'Standard'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {u.subscriptionStatus !== 'active' && (
                              <button
                                onClick={() => handleGrantStudentSubscription(u)}
                                className="px-3 py-1.5 rounded-lg bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-xs font-semibold"
                              >
                                Offrir 1 mois
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Ambassadors & Referral Links */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1E42]">
                    Liens d’ambassadeurs
                  </h2>
                  <p className="text-xs text-slate-500">
                    Créez et suivez les liens de parrainage (500 FCFA par inscription).
                  </p>
                </div>

                <form onSubmit={handleAddAmbassador} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    value={newAmbName}
                    onChange={(e) => setNewAmbName(e.target.value)}
                    placeholder="Nom (ex : Hamid Diarra)"
                    className="h-10 px-3 rounded-xl border border-slate-200 text-xs"
                  />
                  <input
                    type="email"
                    required
                    value={newAmbEmail}
                    onChange={(e) => setNewAmbEmail(e.target.value)}
                    placeholder="Email ambassadeur"
                    className="h-10 px-3 rounded-xl border border-slate-200 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={newAmbSlug}
                    onChange={(e) => setNewAmbSlug(e.target.value.toLowerCase())}
                    placeholder="Slug (ex : hamid)"
                    className="h-10 px-3 rounded-xl border border-slate-200 font-mono text-xs"
                  />
                  <button
                    type="submit"
                    className="h-10 rounded-xl bg-[#0B1E42] hover:bg-[#152D5B] text-white text-xs font-semibold"
                  >
                    + Nouveau lien
                  </button>
                </form>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F2F5FA] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Ambassadeur</th>
                        <th className="py-3 px-4">Lien de parrainage</th>
                        <th className="py-3 px-4">Clics</th>
                        <th className="py-3 px-4">Inscriptions</th>
                        <th className="py-3 px-4">Commissions</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {ambassadorsList.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-slate-500 text-sm">
                            Aucun ambassadeur ajouté pour le moment.
                          </td>
                        </tr>
                      ) : (
                        ambassadorsList.map((amb) => {
                          const refLink = `${originUrl}/?ref=${amb.referralSlug}`;
                          return (
                            <tr key={amb.id}>
                              <td className="py-3 px-4">
                                <p className="font-bold text-[#0B1E42] text-xs">{amb.name}</p>
                                <p className="text-xs text-slate-500">{amb.email}</p>
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-[#0B1E42]">
                                ?ref={amb.referralSlug}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs tabular-nums">
                                {amb.clicks}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs tabular-nums">
                                {amb.signups}
                              </td>
                              <td className="py-3 px-4 font-mono font-bold text-xs text-[#0B1E42] tabular-nums">
                                {amb.commissionsFcfa.toLocaleString('fr-FR')} FCFA
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  onClick={() => copyText(refLink, 'Lien ambassadeur copié !')}
                                  className="px-3 py-1.5 rounded-lg bg-orange-50 text-[#FF7A18] hover:bg-orange-100 text-xs font-bold inline-flex items-center gap-1"
                                >
                                  <Copy className="w-3 h-3" />
                                  Copier
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: INTEGRATED AI & TECHNICIAN PANEL */}
          {activeTab === 'ai' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1E42]">
                    Modèle d’IA actif
                  </h2>
                  <p className="text-xs text-slate-500">
                    Choisissez le modèle utilisé pour la recherche web et la rédaction des exposés.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
                  {[
                    {
                      id: 'freemodel' as AiModelId,
                      name: 'FreeModel',
                      vendor: 'freemodel.in',
                      badge: 'Clé API Payante / Pro',
                      desc: 'Passerelle multi-modèles via votre clé freemodel.in.',
                      quality: '97%',
                    },
                    {
                      id: 'gemini' as AiModelId,
                      name: 'Gemini 2.5 Flash',
                      vendor: 'Google',
                      badge: 'Serveur intégré',
                      desc: 'Recherche web Google intégrée et rédaction académique rapide.',
                      quality: '95%',
                    },
                    {
                      id: 'gpt-4o' as AiModelId,
                      name: 'GPT-4o',
                      vendor: 'OpenAI',
                      badge: 'Clé externe',
                      desc: 'Excellent pour la rédaction structurée et la synthèse.',
                      quality: '98%',
                    },
                    {
                      id: 'claude-3-5-sonnet' as AiModelId,
                      name: 'Claude 3.5 Sonnet',
                      vendor: 'Anthropic',
                      badge: 'Clé externe',
                      desc: 'Très bon pour les textes littéraires et argumentés.',
                      quality: '96%',
                    },
                    {
                      id: 'mistral-large' as AiModelId,
                      name: 'Mistral Large',
                      vendor: 'Mistral AI',
                      badge: 'Clé externe',
                      desc: 'Rapide et performant en français scolaire.',
                      quality: '94%',
                    },
                  ].map((m) => {
                    const selected = activeModel === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setActiveModel(m.id)}
                        className={`p-4 rounded-2xl border-2 text-left transition-all ${
                          selected
                            ? 'border-[#FF7A18] bg-orange-50/50'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-bold text-[#FF7A18] uppercase">
                            {m.badge}
                          </span>
                          <span
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                              selected
                                ? 'bg-[#FF7A18] border-[#FF7A18] text-white'
                                : 'border-slate-300'
                            }`}
                          >
                            {selected && <Check className="w-3 h-3" />}
                          </span>
                        </div>
                        <p className="font-display font-bold text-base text-[#0B1E42]">
                          {m.name}
                        </p>
                        <p className="text-xs text-slate-500">{m.vendor}</p>
                        <p className="text-xs text-slate-600 mt-2">{m.desc}</p>
                        <p className="text-xs font-mono font-bold text-[#0B1E42] mt-3 tabular-nums">
                          Qualité : {m.quality}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Provider Status & FreeModel + External Keys */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B1E42]">
                      Connexions des fournisseurs IA (FreeModel & Externes)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Ajoutez votre clé FreeModel (freemodel.in) pour alimenter les recherches et rédactions des élèves côté serveur.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSaveAiSettings()}
                    disabled={savingAi}
                    className="px-4 h-10 rounded-xl bg-[#0B1E42] hover:bg-[#152D5B] text-white text-xs font-semibold disabled:opacity-60"
                  >
                    {savingAi ? 'Synchronisation...' : 'Activer & Enregistrer les clés'}
                  </button>
                </div>

                {/* FreeModel Dedicated Card */}
                <div className="p-4 sm:p-5 rounded-2xl bg-orange-50/70 border border-orange-200 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-extrabold text-[#0B1E42]">
                          FreeModel API (freemodel.in)
                        </p>
                        {serverProviderStatus.freemodelConfigured && (
                          <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Active côté serveur ({serverProviderStatus.freemodelKeyHint})
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Collez votre clé payante FreeModel pour router automatiquement la génération des exposés.
                      </p>
                    </div>
                    <a
                      href="https://freemodel.in/dashboard/api-keys#new"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-white border border-orange-200 text-xs font-bold text-[#FF7A18] hover:bg-orange-100 inline-flex items-center gap-1.5"
                    >
                      Ouvrir freemodel.in
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#0B1E42] mb-1">
                        Clé API FreeModel
                      </label>
                      <div className="relative">
                        <input
                          type={showFreeModelKey ? 'text' : 'password'}
                          value={adminSecrets.freemodelKey || ''}
                          onChange={(e) =>
                            setAdminSecrets((s) => ({ ...s, freemodelKey: e.target.value }))
                          }
                          placeholder={
                            serverProviderStatus.freemodelKeyHint
                              ? `Actuelle : ${serverProviderStatus.freemodelKeyHint} (coller pour remplacer)`
                              : 'fm-... ou sk-...'
                          }
                          className="w-full h-10 pl-3 pr-9 rounded-xl bg-white border border-slate-200 font-mono text-xs focus:outline-none focus:border-[#FF7A18]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowFreeModelKey((v) => !v)}
                          title={showFreeModelKey ? 'Masquer la clé' : 'Afficher la clé'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B1E42]"
                        >
                          {showFreeModelKey ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#0B1E42] mb-1">
                        ID du modèle FreeModel
                      </label>
                      <input
                        type="text"
                        value={adminSecrets.freemodelModel || 'gpt-6-luna'}
                        onChange={(e) =>
                          setAdminSecrets((s) => ({ ...s, freemodelModel: e.target.value }))
                        }
                        placeholder="gpt-6-luna, claude-haiku-5.5..."
                        className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 font-mono text-xs focus:outline-none focus:border-[#FF7A18]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#0B1E42] mb-1">
                        URL de base API
                      </label>
                      <input
                        type="text"
                        value={adminSecrets.freemodelBaseUrl || 'https://freemodel.in/v1'}
                        onChange={(e) =>
                          setAdminSecrets((s) => ({ ...s, freemodelBaseUrl: e.target.value }))
                        }
                        placeholder="https://freemodel.in/v1"
                        className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 font-mono text-xs focus:outline-none focus:border-[#FF7A18]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-slate-600">
                        Modèles disponibles :
                      </span>
                      {(serverProviderStatus.freemodelAvailableModels.length > 0
                        ? serverProviderStatus.freemodelAvailableModels
                        : ['gpt-6-luna', 'deepseek-v4.1-flash-1017', 'claude-haiku-5.5', 'grok-4.7']
                      ).map((mId) => (
                        <button
                          key={mId}
                          type="button"
                          onClick={() => setAdminSecrets((s) => ({ ...s, freemodelModel: mId }))}
                          className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold transition-colors ${
                            (adminSecrets.freemodelModel || 'gpt-6-luna') === mId
                              ? 'bg-[#0B1E42] text-white'
                              : 'bg-white border border-orange-200 text-[#0B1E42] hover:bg-orange-100'
                          }`}
                        >
                          {mId}
                          {mId === 'gpt-6-luna' ? ' (Rapide)' : ''}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTestPrompt}
                        disabled={testingPrompt}
                        className="px-3 h-9 rounded-xl bg-white border border-orange-200 text-[#FF7A18] hover:bg-orange-100 text-xs font-bold disabled:opacity-60"
                      >
                        {testingPrompt ? 'Test...' : 'Tester la rapidité'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveModel('freemodel');
                          handleSaveAiSettings('freemodel');
                        }}
                        disabled={savingAi}
                        className="px-3.5 h-9 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-xs font-bold disabled:opacity-60"
                      >
                        {savingAi ? 'Enregistrement...' : 'Enregistrer la clé FreeModel'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-[#0B1E42]">
                        Gemini (Moteur principal + Google Search)
                      </p>
                      <p className="text-xs text-slate-600">
                        Géré automatiquement par le serveur sécurisé Exposé+
                      </p>
                    </div>
                    <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      Connectée
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-bold text-slate-500">
                      Autres clés API externes (optionnel)
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowExternalKeys((v) => !v)}
                      className="text-xs font-semibold text-[#0B1E42] hover:text-[#FF7A18] inline-flex items-center gap-1"
                    >
                      {showExternalKeys ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {showExternalKeys ? 'Masquer les clés' : 'Afficher les clés'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-[#F2F5FA] space-y-2">
                      <label className="block text-xs font-bold text-[#0B1E42]">
                        OpenAI GPT-4o (optionnel)
                      </label>
                      <input
                        type={showExternalKeys ? 'text' : 'password'}
                        value={adminSecrets.openaiKey || ''}
                        onChange={(e) =>
                          setAdminSecrets((s) => ({ ...s, openaiKey: e.target.value }))
                        }
                        placeholder="sk-..."
                        className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 font-mono text-xs"
                      />
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#F2F5FA] space-y-2">
                      <label className="block text-xs font-bold text-[#0B1E42]">
                        Anthropic Claude (optionnel)
                      </label>
                      <input
                        type={showExternalKeys ? 'text' : 'password'}
                        value={adminSecrets.claudeKey || ''}
                        onChange={(e) =>
                          setAdminSecrets((s) => ({ ...s, claudeKey: e.target.value }))
                        }
                        placeholder="sk-ant-..."
                        className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 font-mono text-xs"
                      />
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#F2F5FA] space-y-2">
                      <label className="block text-xs font-bold text-[#0B1E42]">
                        Mistral AI (optionnel)
                      </label>
                      <input
                        type={showExternalKeys ? 'text' : 'password'}
                        value={adminSecrets.mistralKey || ''}
                        onChange={(e) =>
                          setAdminSecrets((s) => ({ ...s, mistralKey: e.target.value }))
                        }
                        placeholder="Clé Mistral..."
                        className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* System Prompt Studio */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B1E42]">
                      Modèle d’instruction (Prompt)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Personnalisez la structure et le ton pédagogique des exposés générés.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPromptTemplate(DEFAULT_PROMPT_TEMPLATE)}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#0B1E42] flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Réinitialiser
                    </button>
                    <button
                      type="button"
                      onClick={handleTestPrompt}
                      disabled={testingPrompt}
                      className="px-3.5 py-2 rounded-xl bg-orange-50 text-[#FF7A18] text-xs font-bold hover:bg-orange-100"
                    >
                      {testingPrompt ? 'Test en cours...' : 'Tester le modèle'}
                    </button>
                  </div>
                </div>

                <textarea
                  rows={4}
                  value={promptTemplate}
                  onChange={(e) => setPromptTemplate(e.target.value)}
                  className="w-full p-4 rounded-xl border border-slate-200 bg-[#F2F5FA]/60 font-mono text-xs leading-relaxed text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-500 font-semibold">Variables :</span>
                    {['{sujet}', '{niveau}', '{pages}', '{matière}', '{langue}'].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setPromptTemplate((p) => `${p} ${v}`)}
                        className="px-2.5 py-1 rounded-lg bg-[#F2F5FA] hover:bg-slate-200 font-mono text-xs font-bold text-[#0B1E42]"
                      >
                        {v}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSaveAiSettings()}
                    className="px-5 py-2.5 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-xs font-semibold"
                  >
                    Enregistrer le modèle
                  </button>
                </div>

                {promptTestPreview && (
                  <div className="p-4 rounded-xl bg-[#0B1E42] text-slate-100 text-xs whitespace-pre-line font-mono">
                    {promptTestPreview}
                  </div>
                )}
              </div>

              {/* Inline Generation Quality & Validation Table (WA0204) */}
              <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0B1E42]">
                      Paramètres de génération & Contrôle qualité
                    </h2>
                    <p className="text-xs text-slate-500">
                      Supervisez les exposés produits par vos modèles d’IA
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRequireModeration((v) => !v)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      requireModeration
                        ? 'bg-[#0B1E42] text-white'
                        : 'bg-[#F2F5FA] text-slate-700'
                    }`}
                  >
                    {requireModeration ? 'Validation manuelle activée' : 'Validation automatique'}
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F2F5FA] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-4">Exposé</th>
                        <th className="py-2.5 px-4">Modèle</th>
                        <th className="py-2.5 px-4">Score qualité</th>
                        <th className="py-2.5 px-4">Statut</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {exposesList.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-slate-500">
                            Aucun exposé généré pour le moment.
                          </td>
                        </tr>
                      ) : (
                        exposesList.slice(0, 6).map((exp) => (
                          <tr key={exp.id}>
                            <td className="py-3 px-4">
                              <p className="font-bold text-[#0B1E42]">{exp.title}</p>
                              <p className="text-slate-500">
                                {exp.subject} · {exp.classLevel}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-semibold text-[#0B1E42]">
                              {exp.modelUsed}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-emerald-700 tabular-nums">
                              {exp.qualityScore}%
                            </td>
                            <td className="py-3 px-4 font-semibold">
                              {exp.moderationStatus === 'approved' ? (
                                <span className="text-emerald-700">Approuvé</span>
                              ) : (
                                <span className="text-amber-600">À valider</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              {exp.moderationStatus !== 'approved' ? (
                                <button
                                  onClick={() => handleApproveExpose(exp.id)}
                                  className="px-3 py-1.5 rounded-lg bg-[#0B1E42] text-white font-semibold hover:bg-[#152D5B]"
                                >
                                  Approuver
                                </button>
                              ) : (
                                <span className="text-slate-400">Validé</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: EXPOSES & MODERATION */}
          {activeTab === 'exposes' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1E42]">
                    Contrôle qualité & Exposés générés
                  </h2>
                  <p className="text-xs text-slate-500">
                    Vérifiez le score qualité, le modèle IA utilisé et approuvez les exposés.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F2F5FA] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Exposé</th>
                      <th className="py-3 px-4">Élève</th>
                      <th className="py-3 px-4">Modèle</th>
                      <th className="py-3 px-4">Score qualité</th>
                      <th className="py-3 px-4">Statut</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {exposesList.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500">
                          Aucun exposé généré pour le moment.
                        </td>
                      </tr>
                    ) : (
                      exposesList.map((exp) => (
                        <tr key={exp.id}>
                          <td className="py-3 px-4">
                            <p className="font-bold text-[#0B1E42] text-xs">{exp.title}</p>
                            <p className="text-xs text-slate-500">
                              {exp.subject} · {exp.classLevel} · {exp.sources.length} sources
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">{exp.ownerEmail}</td>
                          <td className="py-3 px-4 text-xs font-semibold text-[#0B1E42]">
                            {exp.modelUsed}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs font-bold text-emerald-700 tabular-nums">
                            {exp.qualityScore}%
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold">
                            {exp.moderationStatus === 'approved' ? (
                              <span className="text-emerald-700">Approuvé</span>
                            ) : (
                              <span className="text-amber-600">À valider</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {exp.moderationStatus !== 'approved' && (
                              <button
                                onClick={() => handleApproveExpose(exp.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#0B1E42] text-white text-xs font-semibold hover:bg-[#152D5B]"
                              >
                                Approuver
                              </button>
                            )}
                          </td>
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
    </div>
  );
};
