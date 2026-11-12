import { useState } from 'react';
import { ArrowLeft, Compass, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { AuthUser, GUEST_USER } from '../types/auth';
import { requestPasswordReset, resetPassword, signIn, signUp } from '../utils/authService';
import './AuthScreen.css';

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser | null) => void;
}

type AuthMode = 'welcome' | 'login' | 'signup' | 'forgot' | 'reset';

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.search).get('reset') ?? '');
  const [mode, setMode] = useState<AuthMode>(() => resetToken ? 'reset' : 'welcome');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const changeMode = (nextMode: AuthMode) => {
    setError('');
    setStatusMessage('');
    setPassword('');
    setMode(nextMode);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setError('');
    setIsSubmitting(true);
    try {
      if (mode === 'signup') {
        onAuthenticated(await signUp(username, email, password, rememberMe));
      } else if (mode === 'login') {
        onAuthenticated(await signIn(email, password, rememberMe));
      } else if (mode === 'forgot') {
        setStatusMessage(await requestPasswordReset(email));
      } else if (mode === 'reset') {
        setStatusMessage(await resetPassword(resetToken, password));
        onAuthenticated(null);
        setResetToken('');
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
        setPassword('');
        setMode('login');
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to access your account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand">
          <span className="auth-brand__mark"><Compass aria-hidden="true" /></span>
          <span>HalalPath</span>
        </div>

        {mode === 'welcome' ? (
          <div className="auth-welcome">
            <div className="auth-welcome__art" aria-hidden="true">
              <span><Sparkles /></span>
              <span className="auth-welcome__orbit" />
            </div>
            <p className="auth-eyebrow">Travel with peace of mind</p>
            <h1 id="auth-title">Your journey, thoughtfully planned.</h1>
            <p className="auth-description">
              Discover Muslim-friendly places, organize your itinerary, and keep your travel plans together.
            </p>
            <div className="auth-welcome__actions">
              <button type="button" className="auth-primary-button" onClick={() => changeMode('signup')}>
                Create your account
              </button>
              <button type="button" className="auth-secondary-button" onClick={() => changeMode('login')}>
                I already have an account
              </button>
              <button type="button" className="auth-guest-button" onClick={() => onAuthenticated(GUEST_USER)}>
                <UserCheck aria-hidden="true" className="w-4 h-4 inline mr-1" />
                Continue as Guest (Offline Mode)
              </button>
            </div>
            <p className="auth-privacy-note"><ShieldCheck aria-hidden="true" /> Your account is protected with a secure password.</p>
          </div>
        ) : (
          <div className="auth-form-wrap">
            <button type="button" className="auth-back-button" onClick={() => changeMode('welcome')}>
              <ArrowLeft aria-hidden="true" /> Back
            </button>
            <p className="auth-eyebrow">
              {mode === 'signup' ? 'Start your journey' : mode === 'login' ? 'Welcome back' : 'Account recovery'}
            </p>
            <h1 id="auth-title">
              {mode === 'signup'
                ? 'Create your account'
                : mode === 'login'
                  ? 'Sign in to HalalPath'
                  : mode === 'forgot'
                    ? 'Reset your password'
                    : 'Choose a new password'}
            </h1>
            <p className="auth-description">
              {mode === 'signup'
                ? 'Save your plans and make every trip your own.'
                : mode === 'login'
                  ? 'Your travel plans are waiting for you.'
                  : mode === 'forgot'
                    ? 'Enter your account email and we’ll send a reset link if it matches an account.'
                    : 'Your reset link is valid for one hour and can only be used once.'}
            </p>

            <form className="auth-form" onSubmit={handleSubmit}>
              {mode === 'signup' && (
                <label>
                  Username
                  <input
                    autoComplete="username"
                    maxLength={40}
                    minLength={2}
                    required
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    placeholder="How should we greet you?"
                  />
                </label>
              )}
              {mode !== 'reset' && (
                <label>
                  Email address
                  <input
                    autoComplete="email"
                    type="email"
                    maxLength={254}
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                  />
                </label>
              )}
              {mode !== 'forgot' && (
                <label>
                  {mode === 'reset' ? 'New password' : 'Password'}
                  <input
                    autoComplete={mode === 'signup' || mode === 'reset' ? 'new-password' : 'current-password'}
                    type="password"
                    minLength={8}
                    maxLength={128}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={mode === 'signup' || mode === 'reset' ? 'At least 8 characters' : 'Enter your password'}
                  />
                </label>
              )}
              {(mode === 'signup' || mode === 'login') && (
                <label className="auth-remember">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                  />
                  <span>Remember me for 30 days</span>
                </label>
              )}
              {mode === 'login' && (
                <button type="button" className="auth-inline-link" onClick={() => changeMode('forgot')}>
                  Forgot your password?
                </button>
              )}
              {error && <p className="auth-error" role="alert">{error}</p>}
              {statusMessage && <p className="auth-status-message" role="status">{statusMessage}</p>}
              <button type="submit" className="auth-primary-button" disabled={isSubmitting}>
                {isSubmitting
                  ? 'Please wait…'
                  : mode === 'signup'
                    ? 'Create account'
                    : mode === 'login'
                      ? 'Sign in'
                      : mode === 'forgot'
                        ? 'Send reset link'
                        : 'Save new password'}
              </button>
            </form>

            {(mode === 'signup' || mode === 'login') && (
              <p className="auth-mode-switch">
                {mode === 'signup' ? 'Already have an account?' : 'New to HalalPath?'}
                {' '}
                <button
                  type="button"
                  onClick={() => changeMode(mode === 'signup' ? 'login' : 'signup')}
                >
                  {mode === 'signup' ? 'Sign in' : 'Create an account'}
                </button>
              </p>
            )}
            {mode === 'signup' && (
              <p className="auth-terms-note">Use an email address you control. Email verification is not enabled yet.</p>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
