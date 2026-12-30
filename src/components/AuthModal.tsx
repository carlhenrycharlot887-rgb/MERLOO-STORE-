import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { X } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { getFirebaseAuthErrorMessageFr } from '../lib/utils';
import { MerlooLogo } from './MerlooLogo';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  logoUrl?: string;
  onSuccess?: () => void;
}

type AuthMode = 'login' | 'register' | 'reset';

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose, logoUrl, onSuccess }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  if (!open) return null;

  const resetMessages = () => {
    setError('');
    setNotice('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Veuillez saisir votre adresse e-mail.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        onSuccess?.();
        onClose();
      } else if (mode === 'register') {
        if (fullName.trim().length < 2) {
          setError('Veuillez indiquer votre nom complet.');
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          setError('Le mot de passe doit comporter au moins 6 caractères.');
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: fullName.trim() });
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Non-blocking
        }
        onSuccess?.();
        onClose();
      } else {
        await sendPasswordResetEmail(auth, cleanEmail);
        setNotice(
          'Un lien de réinitialisation a été envoyé à votre adresse e-mail si un compte lui est associé.',
        );
      }
    } catch (err) {
      setError(getFirebaseAuthErrorMessageFr(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    resetMessages();
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(getFirebaseAuthErrorMessageFr(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-md bg-[#18171D] border border-white/10 p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 h-9 w-9 inline-flex items-center justify-center text-[#A39CA9] hover:text-[#F6F4F8] cursor-pointer"
          aria-label="Fermer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <MerlooLogo logoUrl={logoUrl} size="sm" showWordmark />
          <h2 className="font-display text-3xl font-semibold text-[#F6F4F8] mt-5">
            {mode === 'login'
              ? 'Connexion client'
              : mode === 'register'
                ? 'Créer un compte'
                : 'Mot de passe oublié'}
          </h2>
          <p className="text-sm text-[#A39CA9] mt-1">
            {mode === 'login'
              ? 'Accédez à vos commandes, favoris et informations de livraison.'
              : mode === 'register'
                ? 'Rejoignez MERLOO STORE pour commander et suivre vos achats.'
                : 'Recevez un lien sécurisé pour réinitialiser votre mot de passe.'}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3.5 bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 leading-relaxed">
            {error}
          </div>
        )}
        {notice && (
          <div className="mb-4 p-3.5 bg-[#B58ABD]/12 border border-[#B58ABD]/40 text-xs text-[#F6F4F8] leading-relaxed">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#A39CA9] mb-1.5">
                Nom complet
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="Ex. Marie Laurent"
                className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] placeholder:text-[#746D7B] focus:outline-none focus:border-[#B58ABD]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#A39CA9] mb-1.5">
              Adresse e-mail
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="vous@exemple.com"
              className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] placeholder:text-[#746D7B] focus:outline-none focus:border-[#B58ABD]"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-[#A39CA9]">
                  Mot de passe
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setMode('reset');
                    }}
                    className="text-xs text-[#B58ABD] hover:text-[#C8A2CF] cursor-pointer"
                  >
                    Mot de passe oublié ?
                  </button>
                )}
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                placeholder="Minimum 6 caractères"
                className="w-full px-3.5 py-2.5 bg-[#100F13] border border-white/12 text-sm text-[#F6F4F8] placeholder:text-[#746D7B] focus:outline-none focus:border-[#B58ABD]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[#B58ABD] text-[#100F13] font-semibold text-sm hover:bg-[#C8A2CF] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading
              ? 'Veuillez patienter...'
              : mode === 'login'
                ? 'Se connecter'
                : mode === 'register'
                  ? 'Créer mon compte'
                  : 'Envoyer le lien'}
          </button>
        </form>

        {mode !== 'reset' && (
          <>
            <div className="flex items-center gap-3 my-5 text-xs text-[#746D7B]">
              <span className="flex-1 h-px bg-white/8" />
              <span>ou</span>
              <span className="flex-1 h-px bg-white/8" />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="w-full py-3 px-4 bg-[#100F13] border border-white/15 hover:border-[#B58ABD]/60 text-sm font-medium text-[#F6F4F8] inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.9 3.5 14.7 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z" />
              </svg>
              Continuer avec Google
            </button>
          </>
        )}

        <div className="mt-6 pt-4 border-t border-white/8 text-center text-xs text-[#A39CA9]">
          {mode === 'login' ? (
            <>
              Nouveau client ?{' '}
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setMode('register');
                }}
                className="text-[#B58ABD] font-medium hover:text-[#C8A2CF] cursor-pointer"
              >
                Créer un compte
              </button>
            </>
          ) : (
            <>
              Vous avez déjà un compte ?{' '}
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setMode('login');
                }}
                className="text-[#B58ABD] font-medium hover:text-[#C8A2CF] cursor-pointer"
              >
                Se connecter
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
