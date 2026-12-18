import React, { useEffect, useState, useCallback, useRef } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { CheckCircle2, AlertCircle, RefreshCw, X } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  ADMIN_EMAIL,
  AppSettingsDoc,
  ClassLevel,
  DEFAULT_PROMPT_TEMPLATE,
  DEFAULT_TICKET_PLANS,
  ExposeDocument,
  UserProfile,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthModal } from './components/AuthModal';
import { ActivationPaywallModal } from './components/ActivationPaywallModal';
import { StudentWorkspace } from './components/StudentWorkspace';
import { AdminDashboard } from './components/AdminDashboard';

const DEFAULT_SETTINGS: AppSettingsDoc = {
  activeModel: 'gemini',
  systemPromptTemplate: DEFAULT_PROMPT_TEMPLATE,
  requireModeration: false,
  waveEnabled: true,
  airtelEnabled: true,
  maketouEnabled: true,
  maketouProductId: '',
  maketouUseFreePricing: true,
  pricePerExposeFcfa: 500,
  unlimitedTicketPriceFcfa: 6000,
  ticketPlans: DEFAULT_TICKET_PLANS,
  paymentSlug: '500fcfa',
};

function AppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [exposes, setExposes] = useState<ExposeDocument[]>([]);
  const [appSettings, setAppSettings] = useState<AppSettingsDoc>(DEFAULT_SETTINGS);

  const [viewMode, setViewMode] = useState<'student' | 'admin'>('student');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authActionLabel, setAuthActionLabel] = useState<string | undefined>(undefined);

  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallTab, setPaywallTab] = useState<'code' | 'mobile-money'>('code');
  const [paywallCode, setPaywallCode] = useState('');
  const [paywallTopic, setPaywallTopic] = useState<string | undefined>(undefined);

  const [returnCartId, setReturnCartId] = useState<string | null>(null);
  const [maketouReturnBanner, setMaketouReturnBanner] = useState<{
    kind: 'verifying' | 'success' | 'waiting' | 'error';
    title: string;
    message: string;
    cartId?: string;
  } | null>(null);
  const checkedPendingOnLoginRef = useRef<string | null>(null);

  // Track ?ref=, ?code=, ?pay=, and /maketou-return?cartId= query params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refSlug = params.get('ref');
    const codeParam = params.get('code');
    const payParam = params.get('pay');
    const cartIdParam = params.get('cartId')?.trim();
    const isMaketouReturnPath = window.location.pathname.includes('/maketou-return');

    if (refSlug && /^[a-z0-9-]+$/i.test(refSlug)) {
      const normalizedSlug = refSlug.toLowerCase();
      localStorage.setItem('exposeplus_ref', normalizedSlug);
      const clickKey = `exposeplus_ref_clicked_${normalizedSlug}`;
      if (!sessionStorage.getItem(clickKey)) {
        sessionStorage.setItem(clickKey, '1');
        getDoc(doc(db, 'ambassadors', normalizedSlug))
          .then((snap) => {
            if (snap.exists()) {
              updateDoc(doc(db, 'ambassadors', normalizedSlug), {
                clicks: increment(1),
              }).catch(() => {});
            }
          })
          .catch(() => {});
      }
    }

    if (cartIdParam && /^[a-zA-Z0-9_-]{8,128}$/.test(cartIdParam)) {
      localStorage.setItem('exposeplus_pending_maketou_cart', cartIdParam);
      setReturnCartId(cartIdParam);
      setMaketouReturnBanner({
        kind: 'verifying',
        title: 'Vérification du paiement Maketou...',
        message: 'Activation de ton ticket en cours, merci de patienter un instant.',
        cartId: cartIdParam,
      });
      window.history.replaceState({}, '', '/');
    } else if (isMaketouReturnPath) {
      const storedCart = localStorage.getItem('exposeplus_pending_maketou_cart');
      if (storedCart && /^[a-zA-Z0-9_-]{8,128}$/.test(storedCart)) {
        setReturnCartId(storedCart);
        setMaketouReturnBanner({
          kind: 'verifying',
          title: 'Vérification du paiement Maketou...',
          message: 'Activation de ton ticket en cours, merci de patienter un instant.',
          cartId: storedCart,
        });
      }
      window.history.replaceState({}, '', '/');
    }

    if (codeParam) {
      setPaywallCode(codeParam.trim().toUpperCase());
      setPaywallTab('code');
      setPaywallOpen(true);
    } else if (payParam) {
      setPaywallTab('mobile-money');
      setPaywallOpen(true);
    }
  }, []);

  const syncUserProfile = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified) {
      setUserProfile(null);
      return;
    }

    const userRef = doc(db, 'users', firebaseUser.uid);
    let snap;
    try {
      snap = await getDoc(userRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
      return;
    }

    const isAdmin =
      (firebaseUser.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase() &&
      firebaseUser.emailVerified;

    if (!snap.exists()) {
      const savedClass =
        (localStorage.getItem('exposeplus_pending_class') as ClassLevel) || '3e';
      const refSlug = localStorage.getItem('exposeplus_ref');

      const newProfile: UserProfile = {
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        displayName:
          firebaseUser.displayName ||
          (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'Élève Exposé+'),
        classLevel: savedClass,
        role: isAdmin ? 'admin' : 'student',
        freeExposesRemaining: 1,
        paidCredits: 0,
        exposesCount: 0,
        subscriptionStatus: 'none',
        ...(refSlug ? { referredBy: refSlug } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(userRef, newProfile);
        if (refSlug) {
          const ambRef = doc(db, 'ambassadors', refSlug);
          const ambSnap = await getDoc(ambRef);
          if (ambSnap.exists()) {
            await updateDoc(ambRef, {
              signups: increment(1),
              commissionsFcfa: increment(500),
            });
          }
          localStorage.removeItem('exposeplus_ref');
        }
        const createdSnap = await getDoc(userRef);
        setUserProfile(createdSnap.data() as UserProfile);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}`);
      }
    } else {
      const data = snap.data() as UserProfile;
      setUserProfile(data);
    }

    if (isAdmin) {
      setViewMode('admin');
      // Ensure default settings & initial promos exist once for admin
      try {
        const settingsRef = doc(db, 'settings', 'app');
        const settingsSnap = await getDoc(settingsRef);
        if (!settingsSnap.exists()) {
          const batch = writeBatch(db);
          batch.set(settingsRef, {
            ...DEFAULT_SETTINGS,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'promotions', 'RENTREE50'), {
            code: 'RENTREE50',
            label: '-50% sur tous les exposés',
            badgeText: '-50%',
            discountPercent: 50,
            validUntil: '31 déc. 2026',
            usedCount: 0,
            active: true,
            createdAt: serverTimestamp(),
          });
          batch.set(doc(db, 'promotions', 'ECOLE100'), {
            code: 'ECOLE100',
            label: 'Exposé gratuit offert',
            badgeText: 'Offre spéciale',
            discountPercent: 100,
            validUntil: '31 déc. 2026',
            usedCount: 0,
            active: true,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        }
      } catch (err) {
        console.error('Failed to bootstrap admin settings:', err);
      }
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        await syncUserProfile(fbUser);
      } else {
        setUserProfile(null);
        setExposes([]);
        setViewMode('student');
      }
    });
    return unsub;
  }, [syncUserProfile]);

  // Load app settings when signed in & sync server-active AI provider if unconfigured in Firestore
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    (async () => {
      const [settingsSnap, healthRes] = await Promise.all([
        user ? getDoc(doc(db, 'settings', 'app')).catch(() => null) : Promise.resolve(null),
        fetch('/api/health').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (cancelled) return;
      const serverActive =
        healthRes?.activeModel === 'freemodel' && healthRes?.freemodelConfigured
          ? 'freemodel'
          : undefined;
      if (settingsSnap && settingsSnap.exists()) {
        const data = settingsSnap.data() as AppSettingsDoc;
        setAppSettings({
          ...DEFAULT_SETTINGS,
          ...data,
          activeModel:
            data.activeModel === 'gemini' && serverActive
              ? serverActive
              : data.activeModel || serverActive || DEFAULT_SETTINGS.activeModel,
          ticketPlans:
            Array.isArray(data.ticketPlans) && data.ticketPlans.length > 0
              ? data.ticketPlans
              : DEFAULT_TICKET_PLANS,
        });
      } else if (serverActive) {
        setAppSettings((prev) => ({ ...prev, activeModel: serverActive }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Live subscription to user's own exposés
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    const exposesQuery = query(
      collection(db, 'exposes'),
      where('ownerUid', '==', user.uid),
      limit(50)
    );
    const unsub = onSnapshot(
      exposesQuery,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as ExposeDocument);
        items.sort((a, b) => {
          const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return tb - ta;
        });
        setExposes(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'exposes');
      }
    );
    return unsub;
  }, [authReady, user]);

  const verifyReturningMaketouCart = useCallback(
    async (cartId: string, fbUser: User) => {
      setMaketouReturnBanner({
        kind: 'verifying',
        title: 'Vérification du paiement Maketou...',
        message: 'Nous confirmons ton paiement et activons ton ticket sur ton abonnement.',
        cartId,
      });
      try {
        const idToken = await fbUser.getIdToken();
        const res = await fetch('/api/payments/maketou/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ cartId }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setMaketouReturnBanner({
            kind: 'error',
            title: 'Vérification impossible',
            message: data?.error || 'Impossible de vérifier ce paiement Maketou.',
            cartId,
          });
          return;
        }
        if (data.status === 'completed' && data.activated) {
          localStorage.removeItem('exposeplus_pending_maketou_cart');
          setReturnCartId(null);
          await syncUserProfile(fbUser);
          setMaketouReturnBanner({
            kind: 'success',
            title: `${data.ticketName || 'Ticket'} activé sur ton abonnement !`,
            message: `${
              data.isUnlimited
                ? 'Exposés illimités débloqués'
                : `${data.nextRemaining ?? data.exposesQuota} exposé(s) disponible(s)`
            }${data.expiresAt ? ` · Valable jusqu’au ${data.expiresAt}` : ''}.`,
          });
          return;
        }
        if (data.status === 'payment_failed' || data.status === 'abandoned') {
          localStorage.removeItem('exposeplus_pending_maketou_cart');
          setReturnCartId(null);
          setMaketouReturnBanner({
            kind: 'error',
            title:
              data.status === 'payment_failed'
                ? 'Paiement Maketou non validé'
                : 'Paiement abandonné',
            message:
              data.status === 'payment_failed'
                ? 'Le paiement a échoué. Tu peux relancer l’achat de ton ticket.'
                : 'Le panier a expiré ou été annulé avant validation.',
          });
          return;
        }
        setMaketouReturnBanner({
          kind: 'waiting',
          title: 'Paiement en attente de confirmation',
          message:
            'Maketou n’a pas encore confirmé la transaction. Patiente quelques secondes puis clique sur « Revérifier ».',
          cartId,
        });
      } catch (err: any) {
        setMaketouReturnBanner({
          kind: 'error',
          title: 'Erreur de vérification',
          message: err?.message || 'Erreur réseau lors de la vérification du paiement.',
          cartId,
        });
      }
    },
    [syncUserProfile]
  );

  // Auto-verify returning Maketou checkout or silent webhook-completed pending orders
  useEffect(() => {
    if (!authReady) return;
    if (returnCartId && (!user || !user.emailVerified)) {
      setAuthActionLabel(
        'Connecte-toi avec ton compte email pour activer automatiquement le ticket acheté sur Maketou.'
      );
      setAuthModalOpen(true);
      return;
    }
    if (!user || !user.emailVerified || !userProfile) return;

    if (returnCartId) {
      const targetId = returnCartId;
      setReturnCartId(null);
      verifyReturningMaketouCart(targetId, user);
      return;
    }

    if (checkedPendingOnLoginRef.current === user.uid) return;
    checkedPendingOnLoginRef.current = user.uid;

    (async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/payments/maketou/pending', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.activated && data?.status === 'completed') {
          localStorage.removeItem('exposeplus_pending_maketou_cart');
          await syncUserProfile(user);
          setMaketouReturnBanner({
            kind: 'success',
            title: `${data.ticketName || 'Ticket'} activé automatiquement !`,
            message: `${
              data.isUnlimited
                ? 'Exposés illimités débloqués'
                : `${data.nextRemaining ?? data.exposesQuota} exposé(s) disponible(s)`
            }${data.expiresAt ? ` · Valable jusqu’au ${data.expiresAt}` : ''}.`,
          });
        }
      } catch {
        // ignore silent background check failure
      }
    })();
  }, [authReady, user, userProfile, returnCartId, verifyReturningMaketouCart, syncUserProfile]);


  // Auto-verify returning Maketou checkout or silent webhook-completed pending orders
  useEffect(() => {
    if (!authReady) return;
    if (returnCartId && (!user || !user.emailVerified)) {
      setAuthActionLabel(
        'Connecte-toi avec ton compte email pour activer automatiquement le ticket acheté sur Maketou.'
      );
      setAuthModalOpen(true);
      return;
    }
    if (!user || !user.emailVerified || !userProfile) return;

    if (returnCartId) {
      const targetId = returnCartId;
      setReturnCartId(null);
      verifyReturningMaketouCart(targetId, user);
      return;
    }

    if (checkedPendingOnLoginRef.current === user.uid) return;
    checkedPendingOnLoginRef.current = user.uid;

    (async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/payments/maketou/pending', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.activated && data?.status === 'completed') {
          localStorage.removeItem('exposeplus_pending_maketou_cart');
          await syncUserProfile(user);
          setMaketouReturnBanner({
            kind: 'success',
            title: `${data.ticketName || 'Ticket'} activé automatiquement !`,
            message: `${
              data.isUnlimited
                ? 'Exposés illimités débloqués'
                : `${data.nextRemaining ?? data.exposesQuota} exposé(s) disponible(s)`
            }${data.expiresAt ? ` · Valable jusqu’au ${data.expiresAt}` : ''}.`,
          });
        }
      } catch {
        // ignore silent background check failure
      }
    })();
  }, [authReady, user, userProfile, returnCartId, verifyReturningMaketouCart, syncUserProfile]);

  const handleOpenAuth = (label?: string) => {
    setAuthActionLabel(label);
    setAuthModalOpen(true);
  };

  const handleOpenPaywall = (tab: 'code' | 'mobile-money' = 'code', topic?: string) => {
    if (!user || !user.emailVerified) {
      handleOpenAuth('Connecte-toi avec ton adresse email pour activer ton code ou débloquer un exposé.');
      return;
    }
    setPaywallTab(tab);
    setPaywallTopic(topic);
    setPaywallOpen(true);
  };

  const isVerifiedAdmin =
    user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() && Boolean(user?.emailVerified);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F2F5FA] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-[#FF7A18] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-[#0B1E42]">Chargement d’Exposé+...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {maketouReturnBanner && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-lg w-[calc(100%-2rem)]">
          <div
            className={`rounded-2xl p-4 shadow-xl border flex items-start gap-3 ${
              maketouReturnBanner.kind === 'success'
                ? 'bg-emerald-950 text-white border-emerald-700'
                : maketouReturnBanner.kind === 'error'
                  ? 'bg-red-950 text-white border-red-700'
                  : 'bg-[#0B1E42] text-white border-orange-400/50'
            }`}
          >
            <div className="shrink-0 mt-0.5">
              {maketouReturnBanner.kind === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : maketouReturnBanner.kind === 'error' ? (
                <AlertCircle className="w-5 h-5 text-red-400" />
              ) : (
                <RefreshCw
                  className={`w-5 h-5 text-[#FF7A18] ${
                    maketouReturnBanner.kind === 'verifying' ? 'animate-spin' : ''
                  }`}
                />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-display font-bold text-sm">{maketouReturnBanner.title}</p>
              <p className="text-xs text-slate-200 mt-0.5">{maketouReturnBanner.message}</p>
              {maketouReturnBanner.kind === 'waiting' && maketouReturnBanner.cartId && user && (
                <button
                  type="button"
                  onClick={() => verifyReturningMaketouCart(maketouReturnBanner.cartId!, user)}
                  className="mt-2 px-3 py-1.5 rounded-lg bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-xs font-bold"
                >
                  Revérifier maintenant
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMaketouReturnBanner(null)}
              aria-label="Fermer la notification"
              className="p-1 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {viewMode === 'admin' && isVerifiedAdmin && userProfile ? (
        <AdminDashboard
          userProfile={userProfile}
          appSettings={appSettings}
          onUpdateAppSettings={setAppSettings}
          onSwitchToStudent={() => setViewMode('student')}
        />
      ) : (
        <StudentWorkspace
          user={user}
          userProfile={userProfile}
          exposes={exposes}
          appSettings={appSettings}
          onOpenAuth={handleOpenAuth}
          onOpenPaywall={handleOpenPaywall}
          onSwitchToAdmin={() => {
            if (isVerifiedAdmin) setViewMode('admin');
          }}
          onProfileRefresh={() => {
            if (user) syncUserProfile(user);
          }}
        />
      )}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        pendingActionLabel={authActionLabel}
        onAuthenticated={() => {
          if (auth.currentUser) {
            syncUserProfile(auth.currentUser);
          }
        }}
      />

      <ActivationPaywallModal
        isOpen={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        userProfile={userProfile}
        appSettings={appSettings}
        pendingExposeTopic={paywallTopic}
        initialTab={paywallTab}
        initialCode={paywallCode}
        onActivated={() => {
          if (user) syncUserProfile(user);
        }}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
