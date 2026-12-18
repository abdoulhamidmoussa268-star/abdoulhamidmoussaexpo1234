import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  CheckCircle2,
  ArrowRight,
  Clipboard,
  ShieldCheck,
  Infinity as InfinityIcon,
  Printer,
  Calendar,
  Tag,
  Smartphone,
  AlertCircle,
  Ticket,
  Globe,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
  increment,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  ActivationCodeDoc,
  AppSettingsDoc,
  DEFAULT_TICKET_PLANS,
  PromotionDoc,
  TicketPlan,
  UserProfile,
} from '../types';
import { Logo } from './Logo';

interface ActivationPaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  userProfile: UserProfile | null;
  appSettings: AppSettingsDoc;
  pendingExposeTopic?: string;
  initialTab?: 'code' | 'mobile-money';
  initialCode?: string;
  onActivated: () => void;
}

export const ActivationPaywallModal: React.FC<ActivationPaywallModalProps> = ({
  isOpen,
  onClose,
  userProfile,
  appSettings,
  pendingExposeTopic,
  initialTab = 'code',
  initialCode = '',
  onActivated,
}) => {
  const ticketPlans: TicketPlan[] =
    appSettings.ticketPlans && appSettings.ticketPlans.length > 0
      ? appSettings.ticketPlans
      : DEFAULT_TICKET_PLANS;

  const [tab, setTab] = useState<'code' | 'mobile-money'>(initialTab);
  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    ticketPlans[0]?.id || 'ticket-1'
  );
  const [codeInput, setCodeInput] = useState(initialCode);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromotionDoc | null>(null);
  const [gatewayMode, setGatewayMode] = useState<'maketou' | 'local'>(
    appSettings.maketouEnabled === false ? 'local' : 'maketou'
  );
  const [maketouConfig, setMaketouConfig] = useState<{
    configured: boolean;
    hasDefaultProduct: boolean;
    useFreePricing: boolean;
  }>({ configured: false, hasDefaultProduct: false, useFreePricing: true });
  const [maketouCheckout, setMaketouCheckout] = useState<{
    cartId: string;
    redirectUrl: string;
    ticketName: string;
    exposesQuota: number;
    isUnlimited: boolean;
    amountFcfa: number;
    status: 'waiting_payment' | 'completed' | 'abandoned' | 'payment_failed';
  } | null>(null);
  const [verifyingMaketou, setVerifyingMaketou] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'Wave' | 'Orange Money' | 'Airtel Money'>('Wave');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activatedSuccess, setActivatedSuccess] = useState<{
    title: string;
    subtitle: string;
    quotaBadge: string;
    expiresLabel: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    if (initialCode) setCodeInput(initialCode);
    setErrorMsg(null);
    fetch('/api/payments/maketou/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setMaketouConfig({
            configured: Boolean(data.configured),
            hasDefaultProduct: Boolean(data.hasDefaultProduct),
            useFreePricing: data.useFreePricing !== false,
          });
          if (appSettings.maketouEnabled !== false && data.configured) {
            setGatewayMode('maketou');
          }
        }
      })
      .catch(() => {});
  }, [isOpen, initialTab, initialCode, appSettings.maketouEnabled]);

  const verifyMaketouCart = useCallback(async (cartId: string, silent = false) => {
    if (!cartId) return;
    if (!silent) {
      setVerifyingMaketou(true);
      setErrorMsg(null);
    }
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        if (!silent) setErrorMsg('Connecte-toi avec ton email pour vérifier le paiement.');
        return;
      }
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
        if (!silent) setErrorMsg(data?.error || 'Impossible de vérifier ce paiement Maketou.');
        return;
      }
      if (data.status === 'completed' && data.activated) {
        localStorage.removeItem('exposeplus_pending_maketou_cart');
        setMaketouCheckout(null);
        setActivatedSuccess({
          title: `${data.ticketName || 'Ticket'} activé`,
          subtitle: `Paiement Maketou confirmé (${Number(data.amountFcfa || 0).toLocaleString('fr-FR')} FCFA).`,
          quotaBadge: data.isUnlimited
            ? 'Exposés illimités'
            : `${data.nextRemaining ?? data.exposesQuota} exposé(s) disponible(s)`,
          expiresLabel: data.expiresAt ? `Valable jusqu’au ${data.expiresAt}` : 'Abonnement actif',
        });
        return;
      }
      setMaketouCheckout((prev) =>
        prev ? { ...prev, status: data.status || 'waiting_payment' } : prev
      );
      if (data.status === 'payment_failed' || data.status === 'abandoned') {
        localStorage.removeItem('exposeplus_pending_maketou_cart');
        if (!silent) {
          setErrorMsg(
            data.status === 'payment_failed'
              ? 'Le paiement Maketou a échoué. Tu peux réessayer avec un autre moyen de paiement.'
              : 'Ce panier Maketou a été abandonné ou expiré. Lance un nouveau paiement.'
          );
        }
      } else if (!silent) {
        setErrorMsg(
          "Paiement encore en attente de confirmation sur Maketou. Finalise l'opération puis clique à nouveau sur Vérifier."
        );
      }
    } catch (err: any) {
      if (!silent) setErrorMsg(err?.message || 'Erreur lors de la vérification Maketou.');
    } finally {
      if (!silent) setVerifyingMaketou(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || !maketouCheckout || maketouCheckout.status !== 'waiting_payment') return;
    const interval = window.setInterval(() => {
      verifyMaketouCart(maketouCheckout.cartId, true);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [isOpen, maketouCheckout, verifyMaketouCart]);

  if (!isOpen) return null;

  const selectedTicket =
    ticketPlans.find((t) => t.id === selectedTicketId) || ticketPlans[0] || DEFAULT_TICKET_PLANS[0];

  const normalizedCode = codeInput.trim().toUpperCase();
  const basePrice = selectedTicket.priceFcfa;
  const finalPrice = appliedPromo
    ? Math.max(0, Math.round(basePrice * (1 - appliedPromo.discountPercent / 100)))
    : basePrice;

  const handlePasteCode = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setCodeInput(text.trim().toUpperCase());
    } catch {
      setErrorMsg('Colle manuellement ton code dans le champ ci-dessous.');
    }
  };

  const handleActivateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;
    if (!normalizedCode || normalizedCode.length < 6) {
      setErrorMsg('Entre un code valide (ex : EXPO-7K2P-2026).');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const codeRef = doc(db, 'activationCodes', normalizedCode);
      const codeSnap = await getDoc(codeRef);
      if (!codeSnap.exists()) {
        setErrorMsg("Ce code d'activation n'existe pas. Vérifie les caractères.");
        setLoading(false);
        return;
      }

      const codeData = codeSnap.data() as ActivationCodeDoc;
      if (codeData.status !== 'available') {
        setErrorMsg('Ce code a déjà été utilisé sur un autre compte.');
        setLoading(false);
        return;
      }

      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + (codeData.durationDays || 30));
      const formattedExpiry = expiryDate.toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

      const codeQuota =
        codeData.exposesQuota === undefined ? -1 : Number(codeData.exposesQuota);
      const ticketLabel = codeData.ticketName || codeData.durationLabel;

      const batch = writeBatch(db);
      batch.update(codeRef, {
        status: 'used',
        assignedStudentUid: userProfile.uid,
        assignedStudentEmail: userProfile.email,
        activatedAt: serverTimestamp(),
        expiresAt: formattedExpiry,
      });

      const userRef = doc(db, 'users', userProfile.uid);
      batch.update(userRef, {
        subscriptionStatus: 'active',
        subscriptionPlan: ticketLabel,
        subscriptionExpiresAt: formattedExpiry,
        subscriptionExposesTotal: codeQuota,
        subscriptionExposesRemaining: codeQuota,
        activeCode: normalizedCode,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setActivatedSuccess({
        title: `${ticketLabel} activé`,
        subtitle:
          codeQuota === -1
            ? `Exposés illimités jusqu’au ${formattedExpiry}`
            : `${codeQuota} exposé(s) disponible(s) jusqu’au ${formattedExpiry}`,
        quotaBadge: codeQuota === -1 ? 'Exposés illimités' : `${codeQuota} exposé(s) inclus`,
        expiresLabel: `Valable jusqu’au ${formattedExpiry}`,
      });
    } catch (err: any) {
      if (String(err?.message || '').includes('permission')) {
        handleFirestoreError(err, OperationType.UPDATE, `activationCodes/${normalizedCode}`);
      }
      setErrorMsg(err?.message || "Impossible d'activer ce code.");
    } finally {
      setLoading(false);
    }
  };

  const handleApplyPromo = async () => {
    const cleanPromo = promoInput.trim().toUpperCase();
    if (!cleanPromo) return;
    setErrorMsg(null);
    try {
      const promoRef = doc(db, 'promotions', cleanPromo);
      const snap = await getDoc(promoRef);
      if (!snap.exists()) {
        setErrorMsg('Code promo introuvable.');
        return;
      }
      const data = snap.data() as PromotionDoc;
      if (!data.active) {
        setErrorMsg("Ce code promotionnel n'est plus actif.");
        return;
      }
      setAppliedPromo(data);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de la vérification du code promo.');
    }
  };

  const completeLocalOrFreePayment = async () => {
    if (!userProfile) return;
    const txId = `TX-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + (selectedTicket.durationDays || 30));
    const formattedExpiry = expiryDate.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const isUnlimited = selectedTicket.isUnlimited || selectedTicket.exposesQuota === -1;
    const ticketQuota = isUnlimited ? -1 : Math.max(1, selectedTicket.exposesQuota);
    const prevRemaining =
      userProfile.subscriptionStatus === 'active' &&
      typeof userProfile.subscriptionExposesRemaining === 'number' &&
      userProfile.subscriptionExposesRemaining > 0
        ? userProfile.subscriptionExposesRemaining
        : 0;
    const prevTotal =
      userProfile.subscriptionStatus === 'active' &&
      typeof userProfile.subscriptionExposesTotal === 'number' &&
      userProfile.subscriptionExposesTotal > 0
        ? userProfile.subscriptionExposesTotal
        : 0;

    const nextRemaining = isUnlimited ? -1 : prevRemaining + ticketQuota;
    const nextTotal = isUnlimited ? -1 : prevTotal + ticketQuota;

    const batch = writeBatch(db);
    const txRef = doc(db, 'transactions', txId);

    batch.set(txRef, {
      id: txId,
      studentUid: userProfile.uid,
      studentName: userProfile.displayName,
      studentEmail: userProfile.email,
      exposeTitle: pendingExposeTopic
        ? `${selectedTicket.name} · ${pendingExposeTopic}`
        : `${selectedTicket.name} (${isUnlimited ? 'Illimité' : `${ticketQuota} exposé(s)`})`,
      ticketName: selectedTicket.name,
      exposesQuota: ticketQuota,
      amountFcfa: finalPrice,
      method: finalPrice === 0 ? 'Code Promo' : paymentMethod,
      ...(appliedPromo ? { promoCode: appliedPromo.code } : {}),
      status: 'paid',
      createdAt: serverTimestamp(),
    });

    if (appliedPromo) {
      const promoRef = doc(db, 'promotions', appliedPromo.code);
      batch.update(promoRef, {
        usedCount: increment(1),
      });
    }

    const userRef = doc(db, 'users', userProfile.uid);
    batch.update(userRef, {
      subscriptionStatus: 'active',
      subscriptionPlan: selectedTicket.name,
      subscriptionExpiresAt: formattedExpiry,
      subscriptionExposesTotal: nextTotal,
      subscriptionExposesRemaining: nextRemaining,
      lastTransactionId: txId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    setActivatedSuccess({
      title: 'Ticket activé',
      subtitle: `${selectedTicket.name} (${finalPrice.toLocaleString('fr-FR')} FCFA · ${
        finalPrice === 0 ? 'Code Promo' : paymentMethod
      }).`,
      quotaBadge: isUnlimited
        ? 'Exposés illimités'
        : `${nextRemaining} exposé(s) disponible(s)`,
      expiresLabel: `Valable jusqu’au ${formattedExpiry}`,
    });
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;

    if (finalPrice === 0) {
      setLoading(true);
      setErrorMsg(null);
      try {
        await completeLocalOrFreePayment();
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erreur lors de la validation.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (gatewayMode === 'maketou' && appSettings.maketouEnabled !== false) {
      setLoading(true);
      setErrorMsg(null);
      try {
        const idToken = await auth.currentUser?.getIdToken();
        if (!idToken) {
          throw new Error('Connecte-toi avec ton compte email pour payer.');
        }
        const res = await fetch('/api/payments/maketou/checkout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            ticketId: selectedTicket.id,
            promoCode: appliedPromo?.code,
            phone: phoneNumber.trim(),
            returnOrigin: window.location.origin,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'Impossible de créer le paiement Maketou.');
        }
        if (data.freeBypass) {
          await completeLocalOrFreePayment();
          return;
        }
        localStorage.setItem('exposeplus_pending_maketou_cart', data.cartId);
        setMaketouCheckout({
          cartId: data.cartId,
          redirectUrl: data.redirectUrl,
          ticketName: data.ticketName || selectedTicket.name,
          exposesQuota: Number(data.exposesQuota ?? selectedTicket.exposesQuota),
          isUnlimited: Boolean(data.isUnlimited),
          amountFcfa: Number(data.amountFcfa ?? finalPrice),
          status: 'waiting_payment',
        });
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erreur lors de l’initialisation Maketou.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (phoneNumber.trim().length < 6) {
      setErrorMsg('Entre ton numéro Mobile Money (Wave, Orange Money ou Airtel).');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      await completeLocalOrFreePayment();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de la validation du paiement.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1E42]/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 border border-slate-200 shadow-2xl relative max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-[#0B1E42] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {activatedSuccess ? (
          <div className="text-center py-3 space-y-5">
            <div className="flex justify-center">
              <Logo compact />
            </div>
            <div className="w-20 h-20 rounded-full bg-emerald-50 border-8 border-emerald-100 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-600" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#0B1E42]">
                {activatedSuccess.title}
              </h2>
              <p className="text-sm text-slate-600 mt-1.5">{activatedSuccess.subtitle}</p>
            </div>

            <div className="space-y-2.5 text-left">
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F2F5FA]">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-orange-100 text-[#FF7A18] flex items-center justify-center">
                    <InfinityIcon className="w-5 h-5" />
                  </div>
                  <span className="text-sm font-semibold text-[#0B1E42]">
                    {activatedSuccess.quotaBadge}
                  </span>
                </div>
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F2F5FA]">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-100 text-[#0B1E42] flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <span className="text-sm font-semibold text-[#0B1E42]">Sources vérifiées</span>
                </div>
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F2F5FA]">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                    <Printer className="w-5 h-5" />
                  </div>
                  <span className="text-sm font-semibold text-[#0B1E42]">PDF prêt à imprimer</span>
                </div>
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold">
              <Calendar className="w-4 h-4" />
              {activatedSuccess.expiresLabel}
            </div>

            <button
              onClick={() => {
                setActivatedSuccess(null);
                onActivated();
                onClose();
              }}
              className="w-full h-12 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              Commencer mon exposé
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div>
            <div className="mb-4">
              <Logo compact />
              <h2 className="font-display text-2xl font-extrabold text-[#0B1E42] mt-3 leading-tight">
                {tab === 'code' ? 'Activer mon ticket / code' : 'Choisir un ticket Exposé+'}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {tab === 'code'
                  ? "Entre le code reçu ou paie directement par Mobile Money / Carte Internationale via Maketou."
                  : 'Chaque ticket indique exactement combien d’exposés tu peux générer.'}
              </p>
            </div>

            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F2F5FA] border border-slate-200 mb-5">
              <button
                type="button"
                onClick={() => {
                  setTab('code');
                  setErrorMsg(null);
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                  tab === 'code'
                    ? 'bg-white text-[#0B1E42] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B1E42]'
                }`}
              >
                Code d’activation
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('mobile-money');
                  setErrorMsg(null);
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                  tab === 'mobile-money'
                    ? 'bg-white text-[#0B1E42] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B1E42]'
                }`}
              >
                Tickets & Paiement
              </button>
            </div>

            {tab === 'code' ? (
              <form onSubmit={handleActivateCode} className="space-y-4">
                <div className="rounded-2xl overflow-hidden bg-[#F2F5FA] border border-slate-100 flex items-center justify-center p-3">
                  <img
                    src="/src/assets/images/activation_key_lock_1797462329011.jpg"
                    alt="Clé d'activation d'abonnement Exposé+"
                    referrerPolicy="no-referrer"
                    className="h-28 w-auto object-contain rounded-xl"
                  />
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 bg-white">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Ton code
                    </label>
                    <button
                      type="button"
                      onClick={handlePasteCode}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF7A18] hover:underline"
                    >
                      <Clipboard className="w-3.5 h-3.5" />
                      Coller
                    </button>
                  </div>
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    placeholder="EXPO-7K2P-2026"
                    className="w-full h-12 px-3 rounded-xl bg-[#F2F5FA] border border-slate-200 font-mono text-center text-base font-bold tracking-widest text-[#0B1E42] focus:outline-none focus:border-[#FF7A18]"
                  />
                  <p className="text-[11px] text-slate-500 mt-2 text-center">
                    Ton quota d’exposés inclus s’affichera dès l’activation du code.
                  </p>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  {loading ? 'Vérification...' : 'Activer'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : maketouCheckout ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#0B1E42] text-white space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
                      Panier Maketou prêt
                    </span>
                    <span className="font-mono text-[11px] text-slate-300">
                      #{maketouCheckout.cartId.slice(0, 8)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-display text-lg font-extrabold">{maketouCheckout.ticketName}</p>
                    <p className="font-mono text-xl font-extrabold text-[#FF7A18] tabular-nums">
                      {maketouCheckout.amountFcfa.toLocaleString('fr-FR')} FCFA
                    </p>
                  </div>
                  <p className="text-xs text-slate-300">
                    {maketouCheckout.isUnlimited
                      ? 'Exposés illimités · Activation automatique dès validation'
                      : `${maketouCheckout.exposesQuota} exposé(s) inclus · Activation automatique dès validation`}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#F2F5FA] border border-slate-200 space-y-3 text-xs text-slate-700">
                  <p className="font-bold text-[#0B1E42]">
                    1. Clique sur le bouton ci-dessous pour régler par Mobile Money (MTN, Moov, Wave, Orange...) ou Carte Visa/Mastercard sur Maketou.
                  </p>
                  <p>
                    2. Une fois le paiement validé, ton ticket s’activera automatiquement sur ton abonnement (sinon clique sur « Vérifier mon paiement »).
                  </p>
                </div>

                <a
                  href={maketouCheckout.redirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-12 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  Payer {maketouCheckout.amountFcfa.toLocaleString('fr-FR')} FCFA sur Maketou
                  <ExternalLink className="w-4 h-4" />
                </a>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => verifyMaketouCart(maketouCheckout.cartId, false)}
                    disabled={verifyingMaketou}
                    className="h-11 rounded-xl bg-[#0B1E42] hover:bg-[#152D5B] text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${verifyingMaketou ? 'animate-spin' : ''}`} />
                    {verifyingMaketou ? 'Vérification...' : 'Vérifier & activer mon ticket'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMaketouCheckout(null);
                      setErrorMsg(null);
                    }}
                    className="h-11 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0B1E42]"
                  >
                    Changer de ticket / méthode
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePaymentSubmit} className="space-y-4">
                {/* Ticket Selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#0B1E42]">
                    Sélectionne ton ticket
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {ticketPlans.map((ticket) => {
                      const active = selectedTicket.id === ticket.id;
                      return (
                        <button
                          key={ticket.id}
                          type="button"
                          onClick={() => setSelectedTicketId(ticket.id)}
                          className={`p-3.5 rounded-2xl border-2 text-left transition-all ${
                            active
                              ? ticket.isUnlimited
                                ? 'border-[#FF7A18] bg-[#0B1E42] text-white'
                                : 'border-[#FF7A18] bg-orange-50/70 text-[#0B1E42]'
                              : 'border-slate-200 bg-white hover:border-slate-300 text-[#0B1E42]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold flex items-center gap-1.5 truncate">
                              {ticket.isUnlimited ? (
                                <InfinityIcon className="w-3.5 h-3.5 text-[#FF7A18] shrink-0" />
                              ) : (
                                <Ticket className="w-3.5 h-3.5 text-[#FF7A18] shrink-0" />
                              )}
                              {ticket.name}
                            </span>
                            <span
                              className={`text-[11px] font-mono font-bold tabular-nums ${
                                active && ticket.isUnlimited
                                  ? 'text-orange-300'
                                  : 'text-[#FF7A18]'
                              }`}
                            >
                              {ticket.priceFcfa.toLocaleString('fr-FR')} F
                            </span>
                          </div>
                          <p
                            className={`text-[11px] mt-1 font-semibold ${
                              active && ticket.isUnlimited ? 'text-slate-200' : 'text-slate-600'
                            }`}
                          >
                            {ticket.isUnlimited
                              ? 'Exposés illimités (offre unique)'
                              : `${ticket.exposesQuota} exposé${ticket.exposesQuota > 1 ? 's' : ''} inclus`}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#F2F5FA] border border-slate-200 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500 font-medium">{selectedTicket.name}</p>
                    <p className="font-display text-2xl font-extrabold text-[#0B1E42] tabular-nums">
                      {finalPrice.toLocaleString('fr-FR')} FCFA
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-[#0B1E42]">
                      {selectedTicket.isUnlimited
                        ? 'Exposés illimités'
                        : `${selectedTicket.exposesQuota} exposé(s)`}
                    </p>
                    <p className="text-xs text-slate-500">Sources + PDF inclus</p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0B1E42] mb-1.5">
                    Code promo (optionnel)
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        placeholder="Ex : RENTREE50 ou ECOLE100"
                        className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 font-mono text-xs uppercase focus:outline-none focus:border-[#FF7A18]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="px-4 h-10 rounded-xl bg-[#0B1E42] text-white text-xs font-semibold hover:bg-[#152D5B] transition-colors whitespace-nowrap"
                    >
                      Appliquer
                    </button>
                  </div>
                  {appliedPromo && (
                    <p className="text-xs text-emerald-700 font-medium mt-1.5">
                      Code {appliedPromo.code} appliqué (-{appliedPromo.discountPercent}%)
                    </p>
                  )}
                </div>

                {finalPrice > 0 && (
                  <>
                    {appSettings.maketouEnabled !== false && (
                      <div>
                        <label className="block text-xs font-semibold text-[#0B1E42] mb-1.5">
                          Mode de paiement
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setGatewayMode('maketou');
                              setErrorMsg(null);
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-colors ${
                              gatewayMode === 'maketou'
                                ? 'border-[#FF7A18] bg-orange-50 text-[#0B1E42]'
                                : 'border-slate-200 text-slate-600 hover:border-slate-300'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 text-xs font-bold">
                              <Globe className="w-3.5 h-3.5 text-[#FF7A18]" />
                              Maketou International
                            </span>
                            <span className="block text-[10px] text-slate-500 mt-0.5">
                              Bénin, Afrique & Cartes Visa/MC
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setGatewayMode('local');
                              setErrorMsg(null);
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-colors ${
                              gatewayMode === 'local'
                                ? 'border-[#FF7A18] bg-orange-50 text-[#0B1E42]'
                                : 'border-slate-200 text-slate-600 hover:border-slate-300'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 text-xs font-bold">
                              <Smartphone className="w-3.5 h-3.5 text-[#0B1E42]" />
                              Mobile Money Direct
                            </span>
                            <span className="block text-[10px] text-slate-500 mt-0.5">
                              Wave, Orange, Airtel
                            </span>
                          </button>
                        </div>
                      </div>
                    )}

                    {gatewayMode === 'maketou' && appSettings.maketouEnabled !== false ? (
                      <div className="space-y-3">
                        {(!maketouConfig.configured || (!maketouConfig.hasDefaultProduct && !selectedTicket.maketouProductId)) && (
                          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                            Le paiement Maketou attend encore sa clé API ou l’identifiant produit dans l’espace Administrateur &gt; Paiements & Promos.
                          </div>
                        )}
                        <div>
                          <label className="block text-xs font-semibold text-[#0B1E42] mb-1">
                            Numéro de téléphone (optionnel pour carte bancaire)
                          </label>
                          <div className="relative">
                            <Smartphone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                            <input
                              type="tel"
                              value={phoneNumber}
                              onChange={(e) => setPhoneNumber(e.target.value)}
                              placeholder="Ex : +229 97 00 00 00"
                              className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#FF7A18]"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-[#0B1E42] mb-1.5">
                            Moyen de paiement Mobile Money
                          </label>
                          <div className="grid grid-cols-3 gap-2">
                            {(['Wave', 'Orange Money', 'Airtel Money'] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setPaymentMethod(m)}
                                className={`py-2.5 px-2 rounded-xl border text-xs font-semibold transition-colors ${
                                  paymentMethod === m
                                    ? 'border-[#FF7A18] bg-orange-50 text-[#0B1E42]'
                                    : 'border-slate-200 text-slate-600 hover:border-slate-300'
                                }`}
                              >
                                {m}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#0B1E42] mb-1">
                            Numéro {paymentMethod}
                          </label>
                          <div className="relative">
                            <Smartphone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                            <input
                              type="tel"
                              value={phoneNumber}
                              onChange={(e) => setPhoneNumber(e.target.value)}
                              placeholder="Ex : +225 07 00 00 00 00"
                              className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#FF7A18]"
                            />
                          </div>
                        </div>
                      </>
                    )}
                  </>
                )}

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  {loading
                    ? 'Préparation du paiement...'
                    : finalPrice === 0
                      ? 'Débloquer gratuitement'
                      : gatewayMode === 'maketou' && appSettings.maketouEnabled !== false
                        ? `Payer ${finalPrice.toLocaleString('fr-FR')} FCFA avec Maketou`
                        : `Payer ${finalPrice.toLocaleString('fr-FR')} FCFA (${paymentMethod})`}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <p className="text-[11px] text-slate-500 text-center">
                  {gatewayMode === 'maketou' && appSettings.maketouEnabled !== false
                    ? 'Paiement sécurisé Maketou · Ton ticket est activé automatiquement sur ton abonnement.'
                    : 'La transaction est enregistrée dans le tableau de bord administrateur.'}
                </p>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
