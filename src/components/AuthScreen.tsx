import { useState } from 'react';
import { ArrowLeft, Compass, ShieldCheck, Sparkles } from 'lucide-react';
import { AuthUser } from '../types/auth';
import { signIn, signUp } from '../utils/authService';
import './AuthScreen.css';

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser) => void;
}

type AuthMode = 'welcome' | 'login' | 'signup';

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('welcome');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const changeMode = (nextMode: AuthMode) => {
    setError('');
    setPassword('');
    setMode(nextMode);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setError('');
    setIsSubmitting(true);
    try {
      const user = mode === 'signup'
        ? await signUp(username, email, password)
        : await signIn(email, password);
      onAuthenticated(user);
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
            </div>
            <p className="auth-privacy-note"><ShieldCheck aria-hidden="true" /> Your account is protected with a secure password.</p>
          </div>
        ) : (
          <div className="auth-form-wrap">
            <button type="button" className="auth-back-button" onClick={() => changeMode('welcome')}>
              <ArrowLeft aria-hidden="true" /> Back
            </button>
            <p className="auth-eyebrow">{mode === 'signup' ? 'Start your journey' : 'Welcome back'}</p>
            <h1 id="auth-title">{mode === 'signup' ? 'Create your account' : 'Sign in to HalalPath'}</h1>
            <p className="auth-description">
              {mode === 'signup'
                ? 'Save your plans and make every trip your own.'
                : 'Your travel plans are waiting for you.'}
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
              <label>
                Password
                <input
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  type="password"
                  minLength={8}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                />
              </label>
              {error && <p className="auth-error" role="alert">{error}</p>}
              <button type="submit" className="auth-primary-button" disabled={isSubmitting}>
                {isSubmitting ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
              </button>
            </form>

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
            {mode === 'signup' && (
              <p className="auth-terms-note">Use an email address you control. Email verification is not enabled yet.</p>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
