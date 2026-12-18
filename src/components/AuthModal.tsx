import React, { useState } from 'react';
import { X, Mail, Lock, User, GraduationCap, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import {
  auth,
  googleProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
} from '../firebase';
import { ADMIN_EMAIL, ClassLevel } from '../types';
import { Logo } from './Logo';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultClassLevel?: ClassLevel;
  pendingActionLabel?: string;
  onAuthenticated?: () => void;
}

const CLASS_LEVELS: ClassLevel[] = ['6e', '5e', '4e', '3e', '2e', '1re', 'Terminale'];

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  defaultClassLevel = '3e',
  pendingActionLabel,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [classLevel, setClassLevel] = useState<ClassLevel>(defaultClassLevel);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
      onAuthenticated?.();
      onClose();
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user') {
        setErrorMsg('Connexion annulée.');
      } else {
        setErrorMsg(err?.message || 'Impossible de se connecter avec Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        localStorage.setItem('exposeplus_pending_class', classLevel);
        await sendEmailVerification(cred.user);
        setNeedsVerification(true);
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (!cred.user.emailVerified) {
          setNeedsVerification(true);
        } else {
          onAuthenticated?.();
          onClose();
        }
      }
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          "La connexion par mot de passe n'est pas encore activée dans Firebase Console. Utilisez le bouton « Continuer avec Google » ci-dessus, ou activez Email/Mot de passe dans Authentication > Sign-in method."
        );
      } else if (code === 'auth/email-already-in-use') {
        setErrorMsg('Cette adresse email possède déjà un compte. Passez à « Se connecter ».');
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        setErrorMsg('Email ou mot de passe incorrect.');
      } else if (code === 'auth/weak-password') {
        setErrorMsg('Le mot de passe doit contenir au moins 6 caractères.');
      } else {
        setErrorMsg(err?.message || 'Erreur lors de la connexion.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        setNeedsVerification(false);
        onAuthenticated?.();
        onClose();
      } else {
        setErrorMsg("Votre email n'est pas encore vérifié. Cliquez sur le lien reçu par email puis réessayez.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1E42]/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 border border-slate-200 shadow-xl relative max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-[#0B1E42] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-5">
          <Logo compact />
          <h2 className="font-display text-2xl font-bold text-[#0B1E42] mt-4">
            {needsVerification
              ? 'Vérifie ton adresse email'
              : mode === 'signup'
                ? 'Crée ton compte élève'
                : 'Connexion à Exposé+'}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            {needsVerification
              ? `Un lien de confirmation a été envoyé à ${auth.currentUser?.email || email}.`
              : pendingActionLabel ||
                'Ton 1er exposé complet avec sources vérifiées est offert dès l’inscription.'}
          </p>
        </div>

        {needsVerification ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#F2F5FA] border border-slate-200 text-sm text-[#0B1E42]">
              Ouvre ta boîte mail, clique sur le lien de vérification Firebase, puis appuie sur le bouton ci-dessous.
            </div>
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
            <button
              onClick={handleRefreshVerification}
              disabled={loading}
              className="w-full h-12 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              J’ai vérifié mon email
            </button>
            <button
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full h-11 rounded-xl border border-slate-200 text-[#0B1E42] font-semibold text-sm hover:bg-slate-50 transition-colors"
            >
              Ou continuer directement avec Google
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full h-12 rounded-xl bg-[#0B1E42] hover:bg-[#152D5B] text-white font-semibold text-sm flex items-center justify-center gap-3 transition-colors disabled:opacity-60"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
                />
              </svg>
              Continuer avec Google (Email vérifié)
            </button>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-slate-200" />
              <span>ou avec ton adresse email</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F2F5FA] border border-slate-200/70">
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg(null);
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'signup'
                    ? 'bg-white text-[#0B1E42] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B1E42]'
                }`}
              >
                Créer un compte
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-[#0B1E42] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B1E42]'
                }`}
              >
                Se connecter
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {mode === 'signup' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1E42] mb-1">
                      Prénom et Nom
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Ex : Aïcha Koné"
                        className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#FF7A18]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0B1E42] mb-1">
                      Ta classe
                    </label>
                    <div className="relative">
                      <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      <select
                        value={classLevel}
                        onChange={(e) => setClassLevel(e.target.value as ClassLevel)}
                        className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#FF7A18]"
                      >
                        {CLASS_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#0B1E42] mb-1">
                  Adresse email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="eleve@ecole.com"
                    className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#FF7A18]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1E42] mb-1">
                  Mot de passe
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="6 caractères minimum"
                    className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#FF7A18]"
                  />
                </div>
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
                className="w-full h-12 rounded-xl bg-[#FF7A18] hover:bg-[#EA6A0A] text-white font-semibold text-sm transition-colors disabled:opacity-60"
              >
                {loading
                  ? 'Chargement...'
                  : mode === 'signup'
                    ? 'Créer mon compte gratuit'
                    : 'Me connecter'}
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Administrateur : connectez-vous avec{' '}
                <span className="font-mono text-[#0B1E42]">{ADMIN_EMAIL}</span> pour accéder au tableau de bord.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
