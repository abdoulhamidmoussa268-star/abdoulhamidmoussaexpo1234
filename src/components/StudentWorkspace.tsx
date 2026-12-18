import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  History,
  Home,
  KeyRound,
  LayoutGrid,
  Lightbulb,
  LogOut,
  Pause,
  Pencil,
  Play,
  Presentation,
  Printer,
  RotateCcw,
  Save,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  User as UserIcon,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  doc,
  serverTimestamp,
  writeBatch,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { db, auth, signOut } from '../firebase';
import {
  ADMIN_EMAIL,
  AppSettingsDoc,
  ClassLevel,
  ExposeCoverMetadata,
  ExposeDocument,
  PlanStructureId,
  ResearchPlanResult,
  SubjectName,
  UserProfile,
} from '../types';
import { Logo } from './Logo';
import {
  CoverPageConfigurator,
  CoverPagePreview,
  createDefaultCoverMetadata,
  downloadExposePdf,
  downloadExposeWord,
} from './CoverPageModule';

export type StudentTab =
  | 'home'
  | 'topic'
  | 'researching'
  | 'plan'
  | 'generating'
  | 'expose'
  | 'sources'
  | 'my-exposes'
  | 'history'
  | 'profile';

interface StudentWorkspaceProps {
  user: any;
  userProfile: UserProfile | null;
  exposes: ExposeDocument[];
  appSettings: AppSettingsDoc;
  onOpenAuth: (actionLabel?: string) => void;
  onOpenPaywall: (tab?: 'code' | 'mobile-money', topic?: string) => void;
  onSwitchToAdmin: () => void;
  onProfileRefresh: () => void;
  initialView?: StudentTab;
}

const CLASS_LEVELS: ClassLevel[] = ['6e', '5e', '4e', '3e', '2e', '1re', 'Terminale'];

const SUBJECTS: Array<{ name: SubjectName; glyph: string; tint: string }> = [
  { name: 'SVT', glyph: '🌿', tint: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { name: 'Histoire-Géo', glyph: '🌍', tint: 'bg-blue-50 text-blue-700 border-blue-200' },
  { name: 'Français', glyph: '📖', tint: 'bg-orange-50 text-orange-700 border-orange-200' },
  { name: 'Maths', glyph: '∑', tint: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { name: 'Physique-Chimie', glyph: '⚛️', tint: 'bg-violet-50 text-violet-700 border-violet-200' },
  { name: 'Autre', glyph: '•••', tint: 'bg-slate-100 text-slate-700 border-slate-200' },
];

const QUICK_TOPICS = [
  { topic: "L'eau, une ressource à protéger", subject: 'Histoire-Géo' as SubjectName },
  { topic: 'Les énergies renouvelables en Afrique de l’Ouest', subject: 'SVT' as SubjectName },
  { topic: 'La Révolution française de 1789', subject: 'Histoire-Géo' as SubjectName },
  { topic: 'La photosynthèse chez les plantes vertes', subject: 'SVT' as SubjectName },
];

export const StudentWorkspace: React.FC<StudentWorkspaceProps> = ({
  user,
  userProfile,
  exposes,
  appSettings,
  onOpenAuth,
  onOpenPaywall,
  onSwitchToAdmin,
  onProfileRefresh,
  initialView = 'home',
}) => {
  const [view, setView] = useState<StudentTab>(initialView);
  const [topic, setTopic] = useState('');
  const [classLevel, setClassLevel] = useState<ClassLevel>(userProfile?.classLevel || '3e');
  const [subject, setSubject] = useState<SubjectName>('SVT');

  const [researchResult, setResearchResult] = useState<ResearchPlanResult | null>(null);
  const [selectedStructure, setSelectedStructure] = useState<PlanStructureId>('probleme-solution');
  const [researchProgress, setResearchProgress] = useState(18);
  const [generationError, setGenerationError] = useState<string | null>(null);

  const [activeExpose, setActiveExpose] = useState<ExposeDocument | null>(null);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    I: true,
    II: false,
    III: false,
  });
  const [searchFilter, setSearchFilter] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  // Oral presentation mode
  const [isPresenting, setIsPresenting] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);

  // History filters & optional rehearsal timer
  const [historySearch, setHistorySearch] = useState('');
  const [historySubjectFilter, setHistorySubjectFilter] = useState<string>('Toutes');
  const [showTimerDrawer, setShowTimerDrawer] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  // Page de garde (1ère page) configurable & modifiable
  const [coverConfig, setCoverConfig] = useState<ExposeCoverMetadata>(() =>
    createDefaultCoverMetadata({
      subject: 'SVT',
      classLevel: userProfile?.classLevel || '3e',
      studentName: userProfile?.displayName,
    })
  );
  const [editingCover, setEditingCover] = useState(false);
  const [coverDraft, setCoverDraft] = useState<ExposeCoverMetadata | null>(null);
  const [savingCover, setSavingCover] = useState(false);
  const [coverPreviewOpenInPlan, setCoverPreviewOpenInPlan] = useState(false);

  useEffect(() => {
    if (userProfile?.classLevel) {
      setClassLevel(userProfile.classLevel);
    }
  }, [userProfile?.classLevel]);

  useEffect(() => {
    if (userProfile?.displayName) {
      setCoverConfig((prev) => {
        if (prev.participants.length === 1 && prev.participants[0] === 'Élève 1') {
          return { ...prev, participants: [userProfile.displayName] };
        }
        return prev;
      });
    }
  }, [userProfile?.displayName]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const isAdminUser =
    user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() && user?.emailVerified;

  const hasAvailableQuota = () => {
    if (!userProfile) return false;
    if (isAdminUser) return true;
    if (userProfile.subscriptionStatus === 'active') {
      if (
        userProfile.subscriptionExposesRemaining === undefined ||
        userProfile.subscriptionExposesRemaining === -1 ||
        userProfile.subscriptionExposesRemaining > 0
      ) {
        return true;
      }
    }
    if ((userProfile.freeExposesRemaining || 0) > 0) return true;
    if ((userProfile.paidCredits || 0) > 0) return true;
    return false;
  };

  const getTicketRemainingLabel = (profile: UserProfile | null): string => {
    if (!profile) return '1er exposé gratuit dès inscription';
    if (isAdminUser) return 'Accès Administrateur · Illimité';
    if (profile.subscriptionStatus === 'active') {
      if (
        profile.subscriptionExposesRemaining === undefined ||
        profile.subscriptionExposesRemaining === -1
      ) {
        return `${profile.subscriptionPlan || 'Pass Illimité'} · Exposés illimités`;
      }
      const total = profile.subscriptionExposesTotal ?? profile.subscriptionExposesRemaining;
      return `${profile.subscriptionPlan || 'Ticket actif'} · ${profile.subscriptionExposesRemaining} / ${total} exposé(s) restant(s)`;
    }
    if ((profile.freeExposesRemaining || 0) > 0) {
      return '1er exposé gratuit disponible';
    }
    if ((profile.paidCredits || 0) > 0) {
      return `${profile.paidCredits} exposé(s) disponible(s)`;
    }
    return 'Aucun exposé restant · Choisis un ticket ou active un code';
  };

  const handleLaunchResearch = async () => {
    if (topic.trim().length < 4) {
      setGenerationError('Précise un peu ton sujet (au moins 4 caractères).');
      return;
    }
    setGenerationError(null);

    if (!user || !user.emailVerified || !userProfile) {
      onOpenAuth('Connecte-toi ou crée un compte email pour lancer la recherche et profiter de ton 1er exposé gratuit.');
      return;
    }

    if (!hasAvailableQuota()) {
      onOpenPaywall('code', topic.trim());
      return;
    }

    setView('researching');
    setResearchProgress(30);
    const timer1 = window.setTimeout(() => setResearchProgress(62), 300);
    const timer2 = window.setTimeout(() => setResearchProgress(84), 850);

    try {
      const response = await fetch('/api/ai/research-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          classLevel,
          subject,
          activeModel: appSettings.activeModel,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Impossible de lancer la recherche IA.');
      }

      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      setResearchProgress(100);
      setResearchResult(data);
      setSelectedStructure(data.recommendedStructure || 'probleme-solution');
      setCoverConfig((prev) => ({
        ...prev,
        subjectLabel: `Exposé de ${subject}`,
        departmentOrClass: `Classe : ${classLevel}`,
        themeTitle: data.normalizedTitle || topic.trim(),
        participants:
          prev.participants.length === 1 &&
          prev.participants[0] === 'Élève 1' &&
          userProfile?.displayName
            ? [userProfile.displayName]
            : prev.participants,
      }));
      setView('plan');
    } catch (err: any) {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      setGenerationError(err?.message || 'Erreur lors de la recherche documentaire.');
      setView('topic');
    }
  };

  const handleGenerateFullExpose = async () => {
    if (!researchResult || !userProfile) return;
    if (!hasAvailableQuota()) {
      onOpenPaywall('code', topic.trim());
      return;
    }

    setView('generating');
    setGenerationError(null);

    try {
      const chosenPlan = researchResult.structures[selectedStructure];
      const response = await fetch('/api/ai/generate-expose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: researchResult.normalizedTitle || topic.trim(),
          classLevel,
          subject,
          structure: chosenPlan?.label || selectedStructure,
          planParts: chosenPlan?.parts || [],
          sources: researchResult.sources || [],
          activeModel: appSettings.activeModel,
          promptTemplate: appSettings.systemPromptTemplate,
        }),
      });

      const generated = await response.json();
      if (!response.ok) {
        throw new Error(generated?.error || "Erreur lors de la rédaction de l'exposé.");
      }

      const exposeId = `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const newExpose: ExposeDocument = {
        id: exposeId,
        ownerUid: userProfile.uid,
        ownerEmail: userProfile.email,
        title: generated.title || researchResult.normalizedTitle || topic.trim(),
        subject,
        classLevel,
        structure: selectedStructure,
        estimatedPages: Number(generated.estimatedPages) || 3,
        estimatedMinutes: Number(generated.estimatedMinutes) || 5,
        introduction: generated.introduction || '',
        hook: generated.hook || '',
        problemStatement: generated.problemStatement || '',
        sections: Array.isArray(generated.sections) ? generated.sections : [],
        conclusion: generated.conclusion || '',
        openingQuestion: generated.openingQuestion || '',
        sources: Array.isArray(generated.sources) ? generated.sources : researchResult.sources || [],
        keywords: Array.isArray(generated.keywords)
          ? generated.keywords
          : researchResult.keywords || [],
        modelUsed: generated.modelUsed || 'Gemini 2.5 Flash',
        qualityScore: Number(generated.qualityScore) || 94,
        moderationStatus: 'pending',
        coverMetadata: coverConfig,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'exposes', exposeId), newExpose);

      const userRef = doc(db, 'users', userProfile.uid);
      if (userProfile.subscriptionStatus === 'active') {
        const rem = userProfile.subscriptionExposesRemaining;
        if (rem === undefined || rem === -1) {
          batch.update(userRef, {
            exposesCount: (userProfile.exposesCount || 0) + 1,
            updatedAt: serverTimestamp(),
          });
        } else if (rem >= 1) {
          const nextRemaining = rem - 1;
          batch.update(userRef, {
            subscriptionExposesRemaining: nextRemaining,
            subscriptionStatus: nextRemaining === 0 ? 'expired' : 'active',
            exposesCount: (userProfile.exposesCount || 0) + 1,
            updatedAt: serverTimestamp(),
          });
        }
      } else if ((userProfile.freeExposesRemaining || 0) > 0) {
        batch.update(userRef, {
          freeExposesRemaining: 0,
          exposesCount: (userProfile.exposesCount || 0) + 1,
          updatedAt: serverTimestamp(),
        });
      } else if ((userProfile.paidCredits || 0) > 0) {
        batch.update(userRef, {
          paidCredits: (userProfile.paidCredits || 0) - 1,
          exposesCount: (userProfile.exposesCount || 0) + 1,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      onProfileRefresh();

      setActiveExpose(newExpose);
      setEditingCover(false);
      setCoverDraft(null);
      setExpandedSections({ I: true, II: true, III: true });
      setView('expose');
    } catch (err: any) {
      setGenerationError(err?.message || "Impossible de générer l'exposé.");
      setView('plan');
    }
  };

  const handleSaveCoverMetadata = async () => {
    if (!activeExpose || !coverDraft) return;
    setSavingCover(true);
    try {
      await updateDoc(doc(db, 'exposes', activeExpose.id), {
        coverMetadata: coverDraft,
        updatedAt: serverTimestamp(),
      });
      setActiveExpose({ ...activeExpose, coverMetadata: coverDraft });
      setEditingCover(false);
      setCoverDraft(null);
    } catch (err) {
      console.error('Failed to save cover metadata:', err);
    } finally {
      setSavingCover(false);
    }
  };

  const handleDeleteExpose = async (exposeId: string) => {
    try {
      await deleteDoc(doc(db, 'exposes', exposeId));
      if (activeExpose?.id === exposeId) {
        setActiveExpose(null);
        setView('my-exposes');
      }
    } catch (err) {
      console.error('Failed to delete exposé:', err);
    }
  };

  const handleCopyExposeText = async (exp: ExposeDocument) => {
    const text = [
      `${exp.title} (${exp.subject} · ${exp.classLevel})`,
      '',
      `INTRODUCTION\n${exp.introduction}\nAccroche : ${exp.hook}\nProblématique : ${exp.problemStatement}`,
      ...exp.sections.map(
        (s) => `\n${s.roman}. ${s.title}\n${s.content}\nPoints clés :\n${s.keyPoints.map((k) => `- ${k}`).join('\n')}`
      ),
      `\nCONCLUSION\n${exp.conclusion}\nOuverture : ${exp.openingQuestion}`,
      `\nSOURCES\n${exp.sources.map((src) => `- ${src.title} : ${src.url}`).join('\n')}`,
    ].join('\n');
    await navigator.clipboard.writeText(text);
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 2000);
  };

  const handleUpdateClassLevel = async (lvl: ClassLevel) => {
    setClassLevel(lvl);
    if (userProfile) {
      await updateDoc(doc(db, 'users', userProfile.uid), {
        classLevel: lvl,
        updatedAt: serverTimestamp(),
      });
      onProfileRefresh();
    }
  };

  const coverImageForExpose = (exp: ExposeDocument) => {
    const lower = `${exp.title} ${exp.subject}`.toLowerCase();
    if (lower.includes('eau') || lower.includes('géo') || lower.includes('climat')) {
      return '/src/assets/images/expose_cover_water_1797462329102.jpg';
    }
    return '/src/assets/images/expose_cover_science_1797462329333.jpg';
  };

  const filteredExposes = exposes.filter(
    (e) =>
      e.title.toLowerCase().includes(searchFilter.toLowerCase()) ||
      e.subject.toLowerCase().includes(searchFilter.toLowerCase())
  );

  // Full-screen Presentation Overlay
  if (isPresenting && activeExpose) {
    const slides = [
      {
        badge: 'Couverture',
        title: activeExpose.title,
        subtitle: `${activeExpose.subject} · Niveau ${activeExpose.classLevel}`,
        body: activeExpose.hook,
        extra: `Problématique : ${activeExpose.problemStatement}`,
      },
      {
        badge: 'Introduction',
        title: 'Mise en contexte',
        subtitle: activeExpose.problemStatement,
        body: activeExpose.introduction,
        extra: '',
      },
      ...activeExpose.sections.map((sec) => ({
        badge: `Partie ${sec.roman}`,
        title: sec.title,
        subtitle: sec.subtitle,
        body: sec.keyPoints.map((kp) => `• ${kp}`).join('\n'),
        extra: sec.content,
      })),
      {
        badge: 'Conclusion',
        title: 'Synthèse & Ouverture',
        subtitle: activeExpose.openingQuestion,
        body: activeExpose.conclusion,
        extra: `${activeExpose.sources.length} sources vérifiées citées`,
      },
    ];

    const current = slides[slideIndex] || slides[0];

    return (
      <div className="fixed inset-0 z-50 bg-[#0B1E42] text-white flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <Logo variant="light" compact />
          <div className="flex items-center gap-4">
            <span className="text-xs font-mono text-slate-300 tabular-nums">
              Diapositive {slideIndex + 1} / {slides.length}
            </span>
            <button
              onClick={() => setIsPresenting(false)}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-semibold flex items-center gap-2 transition-colors"
            >
              <X className="w-4 h-4" />
              Quitter
            </button>
          </div>
        </div>

        <div className="max-w-4xl mx-auto w-full my-auto py-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[#FF7A18] mb-3">
            {current.badge}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold leading-tight text-balance mb-4">
            {current.title}
          </h1>
          {current.subtitle && (
            <p className="text-lg sm:text-xl text-slate-200 font-medium mb-6">
              {current.subtitle}
            </p>
          )}
          <div className="bg-white/10 border border-white/15 rounded-2xl p-6 text-base sm:text-lg leading-relaxed whitespace-pre-line text-slate-100">
            {current.body}
          </div>
          {current.extra && (
            <p className="mt-4 text-sm text-slate-300 leading-relaxed line-clamp-4">
              {current.extra}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between max-w-4xl mx-auto w-full">
          <button
            disabled={slideIndex === 0}
            onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
            className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 font-semibold text-sm flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Précédent
          </button>
          <button
            disabled={slideIndex >= slides.length - 1}
            onClick={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
            className="px-6 py-3 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] disabled:opacity-30 font-semibold text-sm flex items-center gap-2"
          >
            Suivant
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F2F5FA] text-[#0B1E42] flex flex-col pb-20 md:pb-10">
      {/* Top Bar Contract: 3 clean zones on desktop, compact bar on mobile */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <button
            onClick={() => setView('home')}
            className="text-left focus:outline-none whitespace-nowrap shrink-0"
          >
            <Logo compact />
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600">
            <button
              onClick={() => setView('home')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                view === 'home' || view === 'topic'
                  ? 'border-[#FF7A18] text-[#0B1E42]'
                  : 'border-transparent hover:text-[#0B1E42]'
              }`}
            >
              Accueil
            </button>
            <button
              onClick={() => setView('my-exposes')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                view === 'my-exposes' || view === 'expose' || view === 'sources'
                  ? 'border-[#FF7A18] text-[#0B1E42]'
                  : 'border-transparent hover:text-[#0B1E42]'
              }`}
            >
              Mes exposés
            </button>
            <button
              onClick={() => setView('history')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                view === 'history'
                  ? 'border-[#FF7A18] text-[#0B1E42]'
                  : 'border-transparent hover:text-[#0B1E42]'
              }`}
            >
              Historique
            </button>
            <button
              onClick={() => setView('profile')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                view === 'profile'
                  ? 'border-[#FF7A18] text-[#0B1E42]'
                  : 'border-transparent hover:text-[#0B1E42]'
              }`}
            >
              Profil
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {isAdminUser && (
              <button
                onClick={onSwitchToAdmin}
                className="px-3.5 py-2 rounded-xl bg-[#0B1E42] text-white text-xs font-semibold hover:bg-[#152D5B] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#FF7A18]" />
                Admin
              </button>
            )}
            {user ? (
              <button
                onClick={() => setView('topic')}
                className="px-4 py-2 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Nouvel exposé
              </button>
            ) : (
              <button
                onClick={() => onOpenAuth()}
                className="px-4 py-2 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Créer un compte
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* HOME VIEW */}
        {view === 'home' && (
          <div className="space-y-8">
            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#FF7A18]">
                  L’aide scolaire pour réussir · De la 6e à la Terminale
                </p>
                <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[#0B1E42] leading-[1.12] text-balance">
                  Ton exposé prêt, avec les sources
                </h1>
                <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
                  Choisis ton sujet, notre IA effectue une vraie recherche documentaire sur le web et t’aide à construire un exposé clair, structuré et fiable.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    onClick={() => setView('topic')}
                    className="h-12 px-6 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white font-semibold text-sm flex items-center gap-2.5 transition-colors shadow-sm"
                  >
                    Commencer un exposé
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (!user) {
                        onOpenAuth('Connecte-toi pour activer ton code d’abonnement.');
                      } else {
                        onOpenPaywall('code');
                      }
                    }}
                    className="h-12 px-5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0B1E42] font-semibold text-sm flex items-center gap-2 transition-colors"
                  >
                    <KeyRound className="w-4 h-4 text-[#FF7A18]" />
                    Activer un code
                  </button>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-500">
                  <span className="text-[#0B1E42] font-bold">
                    {appSettings.pricePerExposeFcfa} FCFA par exposé
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>1er exposé offert avec ton compte email</span>
                  <span aria-hidden="true">·</span>
                  <span>Wave, Orange Money & Airtel</span>
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-col items-center">
                <div className="relative w-full max-w-sm rounded-3xl bg-[#F2F5FA] p-4 border border-slate-100">
                  <img
                    src="/src/assets/images/student_hero_illustration_1797462328546.jpg"
                    alt="Élève prête à présenter son exposé avec Exposé+"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto rounded-2xl object-cover"
                  />
                  <div className="mt-3 flex items-center justify-between px-3 py-2.5 rounded-xl bg-white border border-slate-200/80">
                    <div>
                      <p className="text-[11px] text-slate-500 font-medium">
                        {userProfile ? 'Ton ticket actuel' : 'Tarif étudiant'}
                      </p>
                      <p className="font-display text-sm sm:text-base font-extrabold text-[#0B1E42] tabular-nums">
                        {userProfile
                          ? getTicketRemainingLabel(userProfile)
                          : `${appSettings.pricePerExposeFcfa} FCFA / exposé`}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-emerald-700 shrink-0">
                      1er gratuit
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* 3 Feature Pillars */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-orange-50 text-[#FF7A18] flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-[#0B1E42] text-base">
                    Plan structuré
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    4 structures académiques (Thématique, Problème-solution, Dialectique, Chronologique).
                  </p>
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#0B1E42] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-[#0B1E42] text-base">
                    Sources citées
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Recherche web en temps réel avec liens vérifiés (UNESCO, ministères, encyclopédies).
                  </p>
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-[#0B1E42] text-base">
                    Prêt à imprimer
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Téléchargement PDF propre et mode présentation diaporama pour passer à l’oral.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TOPIC INPUT VIEW */}
        {view === 'topic' && (
          <div className="max-w-3xl mx-auto">
            <button
              onClick={() => setView('home')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#0B1E42] mb-4"
            >
              <ArrowLeft className="w-4 h-4" />
              Retour à l’accueil
            </button>

            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#FF7A18]">
                  Étape 1 sur 3
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1E42] mt-1">
                  Le sujet de ton exposé
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Dis-nous ce que tu veux présenter, on s’occupe de la recherche et du plan.
                </p>
              </div>

              {/* Topic Field */}
              <div>
                <label className="block text-sm font-bold text-[#0B1E42] mb-2">
                  Titre ou thème
                </label>
                <div className="relative">
                  <FileText className="w-5 h-5 text-[#FF7A18] absolute left-4 top-3.5" />
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => {
                      setTopic(e.target.value);
                      setGenerationError(null);
                    }}
                    placeholder="Ex : L'eau, une ressource à protéger"
                    className="w-full h-12 pl-12 pr-12 rounded-2xl border-2 border-slate-200 focus:border-[#FF7A18] text-sm sm:text-base font-medium text-[#0B1E42] focus:outline-none transition-colors"
                  />
                  {topic.trim().length >= 5 && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 absolute right-4 top-3.5" />
                  )}
                </div>
                {topic.trim().length >= 5 && (
                  <p className="text-xs text-emerald-700 font-medium mt-1.5 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    Sujet bien formulé
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {QUICK_TOPICS.map((item) => (
                    <button
                      key={item.topic}
                      type="button"
                      onClick={() => {
                        setTopic(item.topic);
                        setSubject(item.subject);
                      }}
                      className="text-xs font-medium px-3 py-1.5 rounded-lg bg-[#F2F5FA] hover:bg-orange-50 text-[#0B1E42] border border-slate-200/70 transition-colors"
                    >
                      {item.topic}
                    </button>
                  ))}
                </div>
              </div>

              {/* Class Selector */}
              <div>
                <label className="block text-sm font-bold text-[#0B1E42] mb-2">
                  Ta classe
                </label>
                <div className="flex flex-wrap gap-2">
                  {CLASS_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setClassLevel(lvl)}
                      className={`min-h-[44px] px-4 rounded-xl text-sm font-bold transition-colors ${
                        classLevel === lvl
                          ? 'bg-[#0B1E42] text-white'
                          : 'bg-[#F2F5FA] text-[#0B1E42] hover:bg-slate-200/70'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Subject Grid */}
              <div>
                <label className="block text-sm font-bold text-[#0B1E42] mb-2">
                  Matière
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {SUBJECTS.map((sub) => {
                    const active = subject === sub.name;
                    return (
                      <button
                        key={sub.name}
                        type="button"
                        onClick={() => setSubject(sub.name)}
                        className={`min-h-[68px] p-3.5 rounded-2xl border-2 text-left flex items-center gap-3 transition-colors ${
                          active
                            ? 'border-[#FF7A18] bg-orange-50/60'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span
                          className={`w-10 h-10 rounded-xl flex items-center justify-center text-base font-bold shrink-0 ${sub.tint}`}
                        >
                          {sub.glyph}
                        </span>
                        <span className="text-sm font-bold text-[#0B1E42] truncate">
                          {sub.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tip Box */}
              <div className="p-4 rounded-2xl bg-[#F2F5FA] flex items-start gap-3">
                <Lightbulb className="w-5 h-5 text-[#FF7A18] shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm text-slate-600">
                  <span className="font-bold text-[#0B1E42]">Astuce :</span> plus ton sujet est précis, plus ton exposé et tes sources seront adaptés à ton niveau de {classLevel}.
                </p>
              </div>

              {generationError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{generationError}</span>
                </div>
              )}

              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleLaunchResearch}
                  className="w-full h-12 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white font-semibold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors"
                >
                  <Search className="w-4 h-4" />
                  Lancer la recherche
                  <ArrowRight className="w-4 h-4" />
                </button>
                <p className="text-center text-xs text-slate-600 font-medium mt-2.5 tabular-nums">
                  {userProfile
                    ? getTicketRemainingLabel(userProfile)
                    : 'Création de compte email demandée au lancement · 1er exposé gratuit'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* RESEARCHING VIEW */}
        {view === 'researching' && (
          <div className="max-w-xl mx-auto bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Mon exposé
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1E42] mt-1">
                Recherche en cours
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Nous préparons ton exposé sur « {topic} » ({subject} · {classLevel})...
              </p>
            </div>

            <div className="rounded-2xl bg-[#F2F5FA] p-4 flex items-center justify-center">
              <img
                src="/src/assets/images/ai_research_illustration_1797462330863.jpg"
                alt="Recherche web et vérification des sources en cours"
                referrerPolicy="no-referrer"
                className="h-44 w-auto object-contain rounded-xl"
              />
            </div>

            <div className="space-y-3">
              {[
                { label: 'Recherche sur le web', threshold: 25, status: 'Fait' },
                { label: 'Sources fiables trouvées', threshold: 50, status: 'En cours' },
                { label: "Plan de l'exposé", threshold: 75, status: 'Structuration' },
                { label: 'Mots clés académiques', threshold: 95, status: 'Finalisation' },
              ].map((step) => {
                const done = researchProgress >= step.threshold;
                return (
                  <div
                    key={step.label}
                    className="flex items-center justify-between py-2.5 px-3.5 rounded-xl bg-[#F2F5FA]"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          done
                            ? 'bg-[#FF7A18] text-white'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {done ? <Check className="w-3.5 h-3.5" /> : '•'}
                      </span>
                      <span className="text-sm font-semibold text-[#0B1E42]">
                        {step.label}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-slate-500">
                      {done ? 'Fait' : step.status}
                    </span>
                  </div>
                );
              })}
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                <span className="text-[#0B1E42]">Progression</span>
                <span className="text-[#FF7A18] tabular-nums">{researchProgress}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-[#FF7A18] transition-all duration-500"
                  style={{ width: `${researchProgress}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* PLAN SELECTION VIEW */}
        {view === 'plan' && researchResult && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setView('topic')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#0B1E42]"
              >
                <ArrowLeft className="w-4 h-4" />
                Modifier le sujet
              </button>
              <span className="text-xs font-bold text-[#FF7A18] uppercase tracking-wider">
                Étape 2 sur 3
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 space-y-5">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-[#0B1E42]">
                    Choisis ton plan
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Comment veux-tu structurer « {researchResult.normalizedTitle} » ?
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {(
                    [
                      'thematique',
                      'probleme-solution',
                      'dialectique',
                      'chronologique',
                    ] as PlanStructureId[]
                  ).map((id) => {
                    const item = researchResult.structures[id];
                    if (!item) return null;
                    const active = selectedStructure === id;
                    const isRecommended = researchResult.recommendedStructure === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedStructure(id)}
                        className={`p-4 rounded-2xl border-2 text-left transition-all ${
                          active
                            ? 'bg-[#FF7A18] border-[#FF7A18] text-white shadow-sm'
                            : 'bg-white border-slate-200 hover:border-slate-300 text-[#0B1E42]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className={`text-xs font-bold ${
                              active ? 'text-orange-100' : 'text-[#FF7A18]'
                            }`}
                          >
                            {isRecommended ? 'Plan recommandé' : 'Structure'}
                          </span>
                          <span
                            className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                              active
                                ? 'bg-white text-[#FF7A18] border-white'
                                : 'border-slate-300'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5" />}
                          </span>
                        </div>
                        <p className="font-display font-bold text-base">{item.label}</p>
                        <p
                          className={`text-xs mt-1 ${
                            active ? 'text-orange-50' : 'text-slate-500'
                          }`}
                        >
                          {item.tagline}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {researchResult.keywords.length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-xs font-bold text-slate-500 mb-1.5">
                      Mots-clés identifiés
                    </p>
                    <p className="text-xs text-[#0B1E42] font-medium">
                      {researchResult.keywords.join(' · ')}
                    </p>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 space-y-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Structure sélectionnée
                  </p>
                  <h2 className="font-display text-xl font-extrabold text-[#0B1E42] mt-1">
                    {researchResult.structures[selectedStructure]?.label}
                  </h2>
                </div>

                <div className="space-y-3">
                  {researchResult.structures[selectedStructure]?.parts.map((part) => (
                    <div
                      key={part.roman}
                      className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F2F5FA]"
                    >
                      <span className="w-8 h-8 rounded-full bg-[#0B1E42] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                        {part.roman}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-[#0B1E42]">{part.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{part.description}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-between text-xs">
                  <span className="font-semibold text-emerald-900">
                    Sources web vérifiées prêtes
                  </span>
                  <span className="font-mono font-bold text-emerald-700 tabular-nums">
                    {researchResult.sources.length} sources
                  </span>
                </div>

                {generationError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                    {generationError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleGenerateFullExpose}
                  className="w-full h-12 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  Générer mon exposé
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Personnalisation de la 1ère page (modèle, pays, nombre de participants, noms, champs modifiables) */}
            <CoverPageConfigurator cover={coverConfig} onChange={setCoverConfig} />

            <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#0B1E42]">
                    Aperçu en direct de ta 1ère page
                  </h3>
                  <p className="text-xs text-slate-500">
                    Les autres pages (Introduction, Parties, Conclusion) resteront au format simple et épuré.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCoverPreviewOpenInPlan((v) => !v)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-[#F2F5FA] hover:bg-slate-200/70 text-xs font-bold text-[#0B1E42]"
                >
                  {coverPreviewOpenInPlan ? 'Masquer l’aperçu' : 'Voir l’aperçu de la 1ère page'}
                </button>
              </div>

              {coverPreviewOpenInPlan && (
                <CoverPagePreview
                  cover={coverConfig}
                  planParts={researchResult.structures[selectedStructure]?.parts || []}
                />
              )}

              <button
                type="button"
                onClick={handleGenerateFullExpose}
                className="w-full h-12 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                Générer mon exposé avec cette 1ère page
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* GENERATING VIEW */}
        {view === 'generating' && (
          <div className="max-w-lg mx-auto bg-white rounded-3xl border border-slate-200/80 p-8 text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-orange-50 text-[#FF7A18] mx-auto flex items-center justify-center">
              <Sparkles className="w-8 h-8 animate-spin" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#0B1E42]">
                Rédaction de ton exposé en cours
              </h2>
              <p className="text-sm text-slate-600 mt-1.5">
                L’IA rédige l’introduction, les 3 parties détaillées, la conclusion et intègre tes sources vérifiées...
              </p>
            </div>
          </div>
        )}

        {/* GENERATED EXPOSE VIEW */}
        {view === 'expose' &&
          activeExpose &&
          (() => {
            const baseCover =
              activeExpose.coverMetadata ||
              createDefaultCoverMetadata({
                subject: activeExpose.subject,
                classLevel: activeExpose.classLevel,
                title: activeExpose.title,
                studentName: userProfile?.displayName,
              });
            const displayedCover = editingCover && coverDraft ? coverDraft : baseCover;

            return (
              <div className="max-w-6xl mx-auto space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 no-print">
                  <button
                    onClick={() => setView('my-exposes')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#0B1E42]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Mes exposés
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href="#sources-section"
                      className="lg:hidden px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5 text-[#0B1E42]"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      Sources ({activeExpose.sources.length})
                    </a>
                    <button
                      onClick={() => handleCopyExposeText(activeExpose)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedId ? 'Copié !' : 'Copier le texte'}
                    </button>
                    <button
                      onClick={() => downloadExposePdf(activeExpose, displayedCover, 'complete')}
                      className="px-4 py-2 rounded-xl bg-[#0B1E42] hover:bg-[#152D5B] text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Télécharger PDF complet
                    </button>
                    <button
                      onClick={() => {
                        setSlideIndex(0);
                        setIsPresenting(true);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Presentation className="w-3.5 h-3.5" />
                      Présenter
                    </button>
                  </div>
                </div>

                {/* Real File Downloads Bar (2 separate downloadable files + Oral summary) */}
                <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4 no-print">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-extrabold text-[#0B1E42]">
                        Télécharger mes fichiers (PDF & Word)
                      </h2>
                      <p className="text-xs text-slate-500">
                        Télécharge l’exposé complet (1ère page + pages suivantes simples) ou uniquement la 1ère page / fiche oral.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-4 rounded-2xl bg-[#F2F5FA] border border-slate-200/80 space-y-2.5">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B1E42]">
                        Fichier 1 · Exposé complet
                      </p>
                      <p className="text-xs text-slate-600">
                        Page de garde choisie + corps complet de l’exposé + sources.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => downloadExposePdf(activeExpose, displayedCover, 'complete')}
                          className="flex-1 min-w-[100px] px-3 py-2 rounded-xl bg-[#0B1E42] hover:bg-[#152D5B] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF complet
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadExposeWord(activeExpose, displayedCover, 'complete')}
                          className="flex-1 min-w-[100px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0B1E42] text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#FF7A18]" />
                          Word (.doc)
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#F2F5FA] border border-slate-200/80 space-y-2.5">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-[#FF7A18]">
                        Fichier 2 · 1ère page seule
                      </p>
                      <p className="text-xs text-slate-600">
                        Uniquement ta page de garde personnalisée (prête à imprimer).
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => downloadExposePdf(activeExpose, displayedCover, 'cover-only')}
                          className="flex-1 min-w-[100px] px-3 py-2 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF 1ère page
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadExposeWord(activeExpose, displayedCover, 'cover-only')}
                          className="flex-1 min-w-[100px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0B1E42] text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#0B1E42]" />
                          Word (.doc)
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#F2F5FA] border border-slate-200/80 space-y-2.5">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                        Bonus · Fiche Oral & Sources
                      </p>
                      <p className="text-xs text-slate-600">
                        Plan, points clés et sources vérifiées pour passer sereinement à l’oral.
                      </p>
                      <button
                        type="button"
                        onClick={() => downloadExposePdf(activeExpose, displayedCover, 'oral-summary')}
                        className="w-full px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Télécharger Fiche Oral (PDF)
                      </button>
                    </div>
                  </div>
                </section>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left 8 cols: Page 1 Cover + Simple Body Pages */}
                  <div className="lg:col-span-8 space-y-6">
                    {/* Page 1: Editable Cover Page Preview */}
                    <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-[#FF7A18]">
                            Page 1 · Page de garde
                          </p>
                          <h2 className="font-display text-lg font-extrabold text-[#0B1E42]">
                            {displayedCover.templateId === 'classique'
                              ? 'Modèle 1 · Classique Académique'
                              : 'Modèle 2 · Officiel avec Plan & Drapeau'}
                          </h2>
                        </div>
                        {!editingCover ? (
                          <button
                            type="button"
                            onClick={() => {
                              setCoverDraft(baseCover);
                              setEditingCover(true);
                            }}
                            className="px-4 py-2 rounded-xl border border-slate-200 bg-[#F2F5FA] hover:bg-slate-200/70 text-xs font-bold text-[#0B1E42] flex items-center gap-1.5"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#FF7A18]" />
                            Modifier la 1ère page
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCover(false);
                                setCoverDraft(null);
                              }}
                              className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              Annuler
                            </button>
                            <button
                              type="button"
                              disabled={savingCover}
                              onClick={handleSaveCoverMetadata}
                              className="px-4 py-2 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5"
                            >
                              <Save className="w-3.5 h-3.5" />
                              {savingCover ? 'Enregistrement...' : 'Enregistrer'}
                            </button>
                          </div>
                        )}
                      </div>

                      {editingCover && coverDraft && (
                        <div className="p-4 rounded-2xl bg-[#F2F5FA]/70 border border-slate-200">
                          <CoverPageConfigurator
                            cover={coverDraft}
                            onChange={setCoverDraft}
                            compact
                          />
                        </div>
                      )}

                      <CoverPagePreview
                        cover={displayedCover}
                        planParts={activeExpose.sections}
                      />
                    </section>

                    {/* Pages 2+: Clean & Simple Academic Body */}
                    <article className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden">
                      <div className="px-6 sm:px-8 pt-6 pb-4 border-b border-slate-200/80">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#FF7A18]">
                          Pages suivantes · Contenu de l’exposé ({activeExpose.subject})
                        </p>
                        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1E42] mt-1 text-balance">
                          {activeExpose.title}
                        </h1>
                      </div>

                      {/* Metadata Strip */}
                      <div className="px-6 sm:px-8 py-3 bg-[#F2F5FA] border-b border-slate-200/80 flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600 tabular-nums">
                        <span>{activeExpose.estimatedPages} pages</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeExpose.estimatedMinutes} min à l’oral</span>
                        <span aria-hidden="true">·</span>
                        <span>Niveau : {activeExpose.classLevel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeExpose.sources.length} sources vérifiées</span>
                      </div>

                      <div className="p-6 sm:p-8 space-y-7">
                        {/* Introduction */}
                        <section className="space-y-3">
                          <h2 className="font-display text-xl font-extrabold text-[#0B1E42]">
                            Introduction
                          </h2>
                    <p className="text-[15px] leading-relaxed text-slate-700 whitespace-pre-line">
                      {activeExpose.introduction}
                    </p>
                    {activeExpose.hook && (
                      <div className="p-4 rounded-2xl bg-[#F2F5FA] border border-slate-200/80">
                        <p className="text-xs font-bold text-[#0B1E42] mb-1">Accroche</p>
                        <p className="text-sm text-slate-700 italic">« {activeExpose.hook} »</p>
                      </div>
                    )}
                    {activeExpose.problemStatement && (
                      <div className="p-4 rounded-2xl bg-orange-50/80 border border-orange-200/70">
                        <p className="text-xs font-bold text-[#FF7A18] mb-1">Problématique</p>
                        <p className="text-sm font-semibold text-[#0B1E42]">
                          {activeExpose.problemStatement}
                        </p>
                      </div>
                    )}
                  </section>

                  {/* Development Sections I, II, III */}
                  <section className="space-y-3">
                    <h2 className="font-display text-xl font-extrabold text-[#0B1E42]">
                      Développement
                    </h2>
                    <div className="space-y-3">
                      {activeExpose.sections.map((sec) => {
                        const isOpen = expandedSections[sec.roman] ?? true;
                        return (
                          <div
                            key={sec.roman}
                            className="rounded-2xl border border-slate-200 overflow-hidden"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSections((prev) => ({
                                  ...prev,
                                  [sec.roman]: !isOpen,
                                }))
                              }
                              className="w-full p-4 bg-[#F2F5FA]/70 hover:bg-[#F2F5FA] flex items-center justify-between gap-3 text-left transition-colors"
                            >
                              <div className="flex items-center gap-3">
                                <span
                                  className={`w-8 h-8 rounded-full font-display font-bold text-xs flex items-center justify-center shrink-0 ${
                                    sec.roman === 'II'
                                      ? 'bg-[#FF7A18] text-white'
                                      : 'bg-[#0B1E42] text-white'
                                  }`}
                                >
                                  {sec.roman}
                                </span>
                                <div>
                                  <p className="font-display font-bold text-sm sm:text-base text-[#0B1E42]">
                                    {sec.title}
                                  </p>
                                  <p className="text-xs text-slate-500">{sec.subtitle}</p>
                                </div>
                              </div>
                              <ChevronDown
                                className={`w-5 h-5 text-slate-400 transition-transform no-print ${
                                  isOpen ? 'rotate-180' : ''
                                }`}
                              />
                            </button>

                            {isOpen && (
                              <div className="p-5 space-y-4 bg-white">
                                <p className="text-[15px] leading-relaxed text-slate-700 whitespace-pre-line">
                                  {sec.content}
                                </p>
                                {sec.keyPoints && sec.keyPoints.length > 0 && (
                                  <div className="p-3.5 rounded-xl bg-[#F2F5FA]">
                                    <p className="text-xs font-bold text-[#0B1E42] mb-1.5">
                                      À retenir pour l’oral
                                    </p>
                                    <ul className="space-y-1 text-xs sm:text-sm text-slate-700 list-disc list-inside">
                                      {sec.keyPoints.map((kp, idx) => (
                                        <li key={idx}>{kp}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* Conclusion */}
                  <section className="space-y-3 pt-2 border-t border-slate-100">
                    <h2 className="font-display text-xl font-extrabold text-[#0B1E42]">
                      Conclusion
                    </h2>
                    <p className="text-[15px] leading-relaxed text-slate-700 whitespace-pre-line">
                      {activeExpose.conclusion}
                    </p>
                    {activeExpose.openingQuestion && (
                      <p className="text-sm font-semibold text-[#0B1E42] bg-[#F2F5FA] p-4 rounded-2xl">
                        Question d’ouverture : {activeExpose.openingQuestion}
                      </p>
                    )}
                  </section>
                    </div>
                  </article>
                </div>

              {/* Right 4 cols: Verified Sources Panel */}
              <aside
                id="sources-section"
                className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/80 p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-extrabold text-[#0B1E42]">
                    Sources de l’exposé
                  </h2>
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                </div>
                <p className="text-xs text-slate-600">
                  Des références vérifiées issues de la recherche web pour citer un travail sérieux à l’oral.
                </p>

                <div className="space-y-3">
                  {activeExpose.sources.length === 0 ? (
                    <p className="text-xs text-slate-500 p-4 rounded-2xl bg-[#F2F5FA]">
                      Aucune source externe listée pour cet exposé.
                    </p>
                  ) : (
                    activeExpose.sources.map((src, idx) => (
                      <a
                        key={`${src.url}-${idx}`}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-3.5 rounded-2xl border border-slate-200 hover:border-[#FF7A18] transition-colors group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-[#0B1E42] text-white font-display font-bold text-xs flex items-center justify-center shrink-0 uppercase">
                              {src.domain.slice(0, 2)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#0B1E42] truncate group-hover:text-[#FF7A18]">
                                {src.title}
                              </p>
                              <p className="text-xs text-slate-500 truncate">{src.domain}</p>
                            </div>
                          </div>
                          <ExternalLink className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                        </div>
                        <p className="mt-2 text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          Source fiable
                        </p>
                      </a>
                    ))
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-[#FF7A18] text-white space-y-1">
                  <p className="font-display font-bold text-sm">
                    Sources présentées à la fin de ton exposé
                  </p>
                  <p className="text-xs text-orange-50">
                    Pense à les mentionner à l’oral pour montrer la fiabilité de ton travail.
                  </p>
                </div>
              </aside>
            </div>
          </div>
            );
          })()}

        {/* MY EXPOSES LIBRARY */}
        {view === 'my-exposes' && (
          <div className="max-w-5xl mx-auto space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1E42]">
                  Mes exposés
                </h1>
                <p className="text-sm text-slate-600">
                  Retrouve tous tes exposés sauvegardés et prêts à présenter.
                </p>
              </div>
              <button
                onClick={() => setView('topic')}
                className="px-5 py-2.5 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-sm font-semibold flex items-center gap-2"
              >
                Nouvel exposé
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Rechercher un exposé ou une matière..."
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-[#FF7A18]"
              />
            </div>

            {!user ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4">
                <BookOpen className="w-10 h-10 text-[#FF7A18] mx-auto" />
                <h2 className="font-display text-xl font-bold text-[#0B1E42]">
                  Connecte-toi pour voir tes exposés
                </h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Tous tes exposés générés sont sauvegardés automatiquement sur ton compte étudiant.
                </p>
                <button
                  onClick={() => onOpenAuth()}
                  className="px-6 py-3 rounded-xl bg-[#FF7A18] text-white text-sm font-semibold"
                >
                  Créer un compte ou se connecter
                </button>
              </div>
            ) : filteredExposes.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4">
                <FileText className="w-10 h-10 text-slate-400 mx-auto" />
                <h2 className="font-display text-xl font-bold text-[#0B1E42]">
                  Aucun exposé pour le moment
                </h2>
                <p className="text-sm text-slate-600">
                  Lance ta première recherche et profite de ton premier exposé gratuit !
                </p>
                <button
                  onClick={() => setView('topic')}
                  className="px-6 py-3 rounded-xl bg-[#FF7A18] text-white text-sm font-semibold"
                >
                  Commencer un exposé
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredExposes.map((exp) => (
                  <div
                    key={exp.id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between gap-4 hover:border-[#FF7A18] transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
                        <span>
                          {exp.subject} · {exp.classLevel}
                        </span>
                        <span className="tabular-nums">{exp.sources.length} sources</span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#0B1E42] leading-snug">
                        {exp.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                        {exp.problemStatement || exp.introduction}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <button
                        onClick={() => {
                          setActiveExpose(exp);
                          setEditingCover(false);
                          setCoverDraft(null);
                          setExpandedSections({ I: true, II: true, III: true });
                          setView('expose');
                        }}
                        className="text-sm font-bold text-[#FF7A18] hover:underline flex items-center gap-1"
                      >
                        Ouvrir l’exposé
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteExpose(exp.id)}
                        aria-label="Supprimer l'exposé"
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* HISTORIQUE VIEW (Replaces Outils) */}
        {view === 'history' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1E42]">
                  Historique de mes exposés
                </h1>
                <p className="text-sm text-slate-600">
                  Retrouve l’historique complet de tous tes exposés générés et le suivi de ton ticket.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowTimerDrawer((v) => !v)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B1E42] flex items-center gap-1.5"
                >
                  <Clock className="w-4 h-4 text-[#FF7A18]" />
                  {showTimerDrawer ? 'Masquer le chrono' : 'Chrono oral'}
                </button>
                <button
                  type="button"
                  onClick={() => setView('topic')}
                  className="px-4 py-2.5 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  Nouvel exposé
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quota & History Summary Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#FF7A18] flex items-center justify-center shrink-0">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-slate-500">Total générés</p>
                  <p className="font-display text-xl font-extrabold text-[#0B1E42] tabular-nums">
                    {exposes.length} exposé(s)
                  </p>
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0B1E42] flex items-center justify-center shrink-0">
                  <Ticket className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Exposés restants (ticket)</p>
                  <p className="font-display text-sm font-extrabold text-[#0B1E42] truncate tabular-nums">
                    {userProfile ? getTicketRemainingLabel(userProfile) : 'Non connecté'}
                  </p>
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-slate-500">Sources vérifiées</p>
                  <p className="font-display text-xl font-extrabold text-[#0B1E42] tabular-nums">
                    {exposes.reduce((sum, e) => sum + (e.sources?.length || 0), 0)} liens
                  </p>
                </div>
              </div>
            </div>

            {showTimerDrawer && (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="font-mono text-3xl font-bold text-[#0B1E42] tabular-nums">
                    {String(Math.floor(timerSeconds / 60)).padStart(2, '0')}:
                    {String(timerSeconds % 60).padStart(2, '0')}
                  </span>
                  <div className="flex gap-1.5">
                    {[
                      { label: '5 min', secs: 300 },
                      { label: '8 min', secs: 480 },
                      { label: '10 min', secs: 600 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        onClick={() => {
                          setTimerRunning(false);
                          setTimerSeconds(preset.secs);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#F2F5FA] hover:bg-slate-200 text-xs font-bold text-[#0B1E42]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setTimerRunning((r) => !r)}
                    className="h-10 px-4 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white font-semibold text-xs flex items-center gap-1.5"
                  >
                    {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {timerRunning ? 'Pause' : 'Démarrer'}
                  </button>
                  <button
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerSeconds(300);
                    }}
                    className="h-10 px-3 rounded-xl border border-slate-200 text-[#0B1E42] hover:bg-slate-50"
                    aria-label="Réinitialiser"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Search & Subject Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Rechercher dans l'historique..."
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-[#FF7A18]"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['Toutes', ...SUBJECTS.map((s) => s.name)].map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setHistorySubjectFilter(subj)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                      historySubjectFilter === subj
                        ? 'bg-[#0B1E42] text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-[#0B1E42]'
                    }`}
                  >
                    {subj}
                  </button>
                ))}
              </div>
            </div>

            {!user ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4">
                <History className="w-10 h-10 text-[#FF7A18] mx-auto" />
                <h2 className="font-display text-xl font-bold text-[#0B1E42]">
                  Connecte-toi pour consulter ton historique
                </h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Tous les exposés que tu génères sont conservés ici par ordre chronologique.
                </p>
                <button
                  onClick={() => onOpenAuth()}
                  className="px-6 py-3 rounded-xl bg-[#FF7A18] text-white text-sm font-semibold"
                >
                  Créer un compte ou se connecter
                </button>
              </div>
            ) : (
              (() => {
                const historyItems = exposes.filter((e) => {
                  const matchesText =
                    e.title.toLowerCase().includes(historySearch.toLowerCase()) ||
                    e.subject.toLowerCase().includes(historySearch.toLowerCase()) ||
                    e.classLevel.toLowerCase().includes(historySearch.toLowerCase());
                  const matchesSubj =
                    historySubjectFilter === 'Toutes' || e.subject === historySubjectFilter;
                  return matchesText && matchesSubj;
                });

                if (historyItems.length === 0) {
                  return (
                    <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
                      <FileText className="w-10 h-10 text-slate-400 mx-auto" />
                      <h2 className="font-display text-lg font-bold text-[#0B1E42]">
                        Aucun exposé dans l’historique
                      </h2>
                      <p className="text-sm text-slate-600">
                        Lance une recherche pour créer ton prochain exposé avec sources vérifiées.
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-3">
                    {historyItems.map((exp) => {
                      const createdDate = exp.createdAt?.toDate
                        ? exp.createdAt.toDate().toLocaleDateString('fr-FR', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Récemment';
                      return (
                        <div
                          key={exp.id}
                          className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#FF7A18] transition-colors"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                              <span className="text-[#FF7A18] font-bold">{exp.subject}</span>
                              <span aria-hidden="true">·</span>
                              <span>{exp.classLevel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{createdDate}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{exp.sources.length} sources</span>
                              <span aria-hidden="true">·</span>
                              <span>{exp.modelUsed}</span>
                            </div>
                            <h3 className="font-display text-base sm:text-lg font-bold text-[#0B1E42] truncate">
                              {exp.title}
                            </h3>
                            <p className="text-xs text-slate-600 line-clamp-1">
                              {exp.problemStatement || exp.introduction}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveExpose(exp);
                                setEditingCover(false);
                                setCoverDraft(null);
                                setExpandedSections({ I: true, II: true, III: true });
                                setView('expose');
                              }}
                              className="px-3.5 py-2 rounded-xl bg-[#0B1E42] hover:bg-[#152D5B] text-white text-xs font-semibold"
                            >
                              Ouvrir
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveExpose(exp);
                                setSlideIndex(0);
                                setIsPresenting(true);
                              }}
                              className="px-3.5 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-[#FF7A18] text-xs font-semibold flex items-center gap-1"
                            >
                              <Presentation className="w-3.5 h-3.5" />
                              Présenter
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteExpose(exp.id)}
                              aria-label="Supprimer l'exposé"
                              className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* PROFILE VIEW */}
        {view === 'profile' && (
          <div className="max-w-2xl mx-auto space-y-5">
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
              {!user || !userProfile ? (
                <div className="text-center py-6 space-y-4">
                  <UserIcon className="w-12 h-12 text-[#FF7A18] mx-auto" />
                  <h2 className="font-display text-2xl font-bold text-[#0B1E42]">
                    Mon profil étudiant
                  </h2>
                  <p className="text-sm text-slate-600">
                    Connecte-toi avec ton adresse email pour suivre ton abonnement et tes exposés.
                  </p>
                  <button
                    onClick={() => onOpenAuth()}
                    className="px-6 py-3 rounded-xl bg-[#FF7A18] text-white font-semibold text-sm"
                  >
                    Créer un compte / Se connecter
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h1 className="font-display text-2xl font-extrabold text-[#0B1E42]">
                        {userProfile.displayName}
                      </h1>
                      <p className="text-sm text-slate-500">{userProfile.email}</p>
                    </div>
                    <button
                      onClick={() => signOut(auth)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:text-red-600 hover:border-red-200 flex items-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Déconnexion
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-4 rounded-2xl bg-[#F2F5FA]">
                      <p className="text-xs text-slate-500">Ticket / Abonnement</p>
                      <p className="font-display font-bold text-base text-[#0B1E42] mt-1">
                        {userProfile.subscriptionStatus === 'active'
                          ? userProfile.subscriptionPlan || 'Actif'
                          : 'Aucun ticket actif'}
                      </p>
                      {userProfile.subscriptionExpiresAt && (
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Jusqu’au {userProfile.subscriptionExpiresAt}
                        </p>
                      )}
                    </div>
                    <div className="p-4 rounded-2xl bg-[#F2F5FA]">
                      <p className="text-xs text-slate-500">Exposés restants</p>
                      <p className="font-display font-bold text-base text-[#0B1E42] mt-1 tabular-nums">
                        {userProfile.subscriptionStatus === 'active'
                          ? userProfile.subscriptionExposesRemaining === undefined ||
                            userProfile.subscriptionExposesRemaining === -1
                            ? 'Illimité'
                            : `${userProfile.subscriptionExposesRemaining} / ${
                                userProfile.subscriptionExposesTotal ??
                                userProfile.subscriptionExposesRemaining
                              } exposé(s)`
                          : `${userProfile.freeExposesRemaining} gratuit · ${userProfile.paidCredits} crédit(s)`}
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#F2F5FA]">
                      <p className="text-xs text-slate-500">Exposés générés</p>
                      <p className="font-display font-bold text-base text-[#0B1E42] mt-1 tabular-nums">
                        {userProfile.exposesCount}
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B1E42] mb-2">
                      Ma classe actuelle
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {CLASS_LEVELS.map((lvl) => (
                        <button
                          key={lvl}
                          onClick={() => handleUpdateClassLevel(lvl)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                            classLevel === lvl
                              ? 'bg-[#0B1E42] text-white'
                              : 'bg-[#F2F5FA] text-[#0B1E42]'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => onOpenPaywall('code')}
                      className="flex-1 min-w-[200px] h-11 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white font-semibold text-sm flex items-center justify-center gap-2"
                    >
                      <KeyRound className="w-4 h-4" />
                      Activer un code d’abonnement
                    </button>
                    <button
                      onClick={() => onOpenPaywall('mobile-money')}
                      className="flex-1 min-w-[200px] h-11 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#0B1E42] font-semibold text-sm"
                    >
                      Voir les tickets (à partir de {appSettings.pricePerExposeFcfa} FCFA)
                    </button>
                  </div>

                  {isAdminUser && (
                    <button
                      onClick={onSwitchToAdmin}
                      className="w-full h-12 rounded-xl bg-[#0B1E42] hover:bg-[#152D5B] text-white font-semibold text-sm flex items-center justify-center gap-2"
                    >
                      <LayoutGrid className="w-4 h-4 text-[#FF7A18]" />
                      Ouvrir le Dashboard Administrateur & Technicien
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar (<= 15% height, thumb zone ergonomics) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center no-print">
        {[
          { id: 'home' as StudentTab, label: 'Accueil', icon: Home },
          { id: 'my-exposes' as StudentTab, label: 'Mes exposés', icon: BookOpen },
          { id: 'history' as StudentTab, label: 'Historique', icon: History },
          { id: 'profile' as StudentTab, label: 'Profil', icon: UserIcon },
        ].map((tab) => {
          const Icon = tab.icon;
          const active =
            view === tab.id ||
            (tab.id === 'home' && (view === 'topic' || view === 'researching' || view === 'plan')) ||
            (tab.id === 'my-exposes' && (view === 'expose' || view === 'sources'));
          return (
            <button
              key={tab.id}
              onClick={() => setView(tab.id)}
              className={`flex flex-col items-center justify-center h-full transition-colors ${
                active ? 'text-[#FF7A18]' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
