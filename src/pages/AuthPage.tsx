import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import {
  getAuthRedirectUrl,
  getSupabaseConfigIssue,
  isSupabaseConfigured,
  requireSupabase,
} from '../lib/supabase';
import { IMAGES } from '../data/sampleTravelData';
import { SafeImage } from '../components/SafeImage';

type AuthMode = 'signin' | 'signup' | 'reset';

interface AuthPageProps {
  pendingVerificationUser?: User | null;
  isPasswordRecovery?: boolean;
  onVerificationConfirmed?: () => Promise<void>;
  onPasswordRecoveryComplete?: () => Promise<void>;
}

function mapSupabaseAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check your credentials or reset your password.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address using the confirmation link in your inbox before signing in.';
  }
  if (
    lower.includes('already registered') ||
    lower.includes('already exists') ||
    lower.includes('user already')
  ) {
    return 'An account already exists with this email address. Please sign in or reset your password.';
  }
  if (lower.includes('password should be at least')) {
    return 'Please choose a stronger password with at least 6 characters.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many requests right now. Please wait a minute and try again.';
  }
  if (lower.includes('invalid email')) {
    return 'Please enter a valid email address.';
  }
  if (lower.includes('invalid path specified')) {
    return 'Supabase rejected the authentication request path. Verify VITE_SUPABASE_URL is your base Project URL (https://<project-ref>.supabase.co) without extra paths like /auth/v1 or /rest/v1.';
  }
  return message || 'Authentication could not be completed. Please try again.';
}

export const AuthPage: React.FC<AuthPageProps> = ({
  pendingVerificationUser,
  isPasswordRecovery = false,
  onVerificationConfirmed,
  onPasswordRecoveryComplete,
}) => {
  const configIssue = getSupabaseConfigIssue();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [awaitingEmailConfirmationFor, setAwaitingEmailConfirmationFor] = useState<
    string | null
  >(null);

  const [checkingVerify, setCheckingVerify] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg('Please enter both your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = requireSupabase();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        const mapped = mapSupabaseAuthError(error.message);
        setErrorMsg(mapped);
        if (error.message.toLowerCase().includes('email not confirmed')) {
          setAwaitingEmailConfirmationFor(trimmedEmail);
        }
        return;
      }

      if (data.user && !data.user.email_confirmed_at) {
        setAwaitingEmailConfirmationFor(data.user.email || trimmedEmail);
        setInfoMsg(
          'Your account is not verified yet. Please click the confirmation link in your inbox.'
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? mapSupabaseAuthError(err.message)
          : 'Unable to sign in right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedName) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = requireSupabase();
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: { full_name: trimmedName },
          emailRedirectTo: getAuthRedirectUrl() || undefined,
        },
      });

      if (error) {
        setErrorMsg(mapSupabaseAuthError(error.message));
        return;
      }

      // Supabase returns an empty identities array when email already exists and confirmation is enabled
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setErrorMsg(
          'An account with this email already exists. Please sign in or reset your password.'
        );
        return;
      }

      if (!data.session) {
        setAwaitingEmailConfirmationFor(trimmedEmail);
        setInfoMsg(
          `Verification email sent to ${trimmedEmail}. Please click the confirmation link in your inbox, then sign in.`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? mapSupabaseAuthError(err.message)
          : 'Unable to create account right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPasswordRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Enter the email address associated with your account.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = requireSupabase();
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: getAuthRedirectUrl() || undefined,
      });

      if (error) {
        setErrorMsg(mapSupabaseAuthError(error.message));
        return;
      }

      setInfoMsg(
        `Password reset link sent to ${trimmedEmail}. Open the link in your inbox to set a new password.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? mapSupabaseAuthError(err.message)
          : 'Unable to send password reset email.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompletePasswordRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);

    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = requireSupabase();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setErrorMsg(mapSupabaseAuthError(error.message));
        return;
      }
      setInfoMsg('Your password has been updated. Redirecting to your workspace...');
      if (onPasswordRecoveryComplete) {
        await onPasswordRecoveryComplete();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? mapSupabaseAuthError(err.message)
          : 'Unable to update password.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async (targetEmail?: string | null) => {
    const emailToResend = (
      targetEmail ||
      pendingVerificationUser?.email ||
      awaitingEmailConfirmationFor ||
      email
    ).trim();
    if (!emailToResend || resendingVerify) return;

    setErrorMsg(null);
    setInfoMsg(null);
    setResendingVerify(true);
    try {
      const supabase = requireSupabase();
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: emailToResend,
        options: {
          emailRedirectTo: getAuthRedirectUrl() || undefined,
        },
      });
      if (error) {
        setErrorMsg(mapSupabaseAuthError(error.message));
        return;
      }
      setInfoMsg(
        `A fresh verification link was sent to ${emailToResend}. Check your inbox and spam folder.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? mapSupabaseAuthError(err.message)
          : 'Unable to resend verification email.'
      );
    } finally {
      setResendingVerify(false);
    }
  };

  const handleCheckVerifiedStatus = async () => {
    if (checkingVerify) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setCheckingVerify(true);
    try {
      const supabase = requireSupabase();
      const { data: sessionData } = await supabase.auth.refreshSession();
      const user = sessionData.user || (await supabase.auth.getUser()).data.user;
      if (user?.email_confirmed_at) {
        if (onVerificationConfirmed) {
          await onVerificationConfirmed();
        }
      } else {
        setErrorMsg(
          'Your email is not verified yet. Please click the confirmation link in your inbox first, then click Refresh Status.'
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? mapSupabaseAuthError(err.message)
          : 'Unable to check verification status.'
      );
    } finally {
      setCheckingVerify(false);
    }
  };

  const handleSignOut = async () => {
    try {
      const supabase = requireSupabase();
      await supabase.auth.signOut();
    } catch {
      // Ignore sign-out errors if client unconfigured
    }
    setAwaitingEmailConfirmationFor(null);
  };

  return (
    <div className="min-h-screen bg-[#FBF6EE] text-[#1F1815] flex flex-col justify-between">
      {/* Top Brand Header */}
      <header className="border-b border-[#E7D9C6] bg-[#FBF6EE]/95">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="inline-flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-[#1F1815]">
            <span className="w-8 h-8 rounded-xl bg-[#FCE5D2] border border-[#F3C5A2] text-[#B84A27] flex items-center justify-center">
              <Compass className="w-4 h-4" />
            </span>
            <span>TRAVELMATE AI</span>
          </div>
          <span className="text-xs font-medium text-[#73645B]">
            Smart INR (₹) Budgets · Group Trip Planner
          </span>
        </div>
      </header>

      {/* Main Split Portal */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-10">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Editorial Travel Showcase */}
          <section className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF5EB] border border-[#FAD4B8] text-xs font-semibold text-[#94371A]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Protected Personal & Group Workspace</span>
              </span>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1F1815]">
                Plan Indian & global trips together in INR (₹).
              </h1>
              <p className="text-sm sm:text-base text-[#4A3F39] leading-relaxed">
                Sign in securely with Supabase Authentication to sync your saved itineraries, customize budgets, and invite friends to collaborate on trips.
              </p>
            </div>

            <div className="tm-card rounded-2xl overflow-hidden">
              <div className="aspect-[16/10] bg-[#F4EADC] relative">
                <SafeImage
                  src={IMAGES.heroMediterranean}
                  alt="Scenic sunlit coastal getaway"
                  fallbackLabel="TRAVELMATE AI"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/75 via-black/30 to-transparent text-white">
                  <p className="text-xs font-semibold text-[#FAD4B8]">
                    AI Itineraries & Row-Level Security
                  </p>
                  <p className="text-sm font-bold mt-0.5">
                    Your personal trips, stays, transport plans, and group budgets stay private to your account.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Right Auth Form Card */}
          <section className="lg:col-span-6">
            {!isSupabaseConfigured ? (
              <div className="tm-card rounded-2xl p-6 sm:p-8 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#991B1B] flex items-center justify-center shrink-0">
                    <AlertCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#1F1815]">
                      Supabase Configuration Required
                    </h2>
                    <p className="mt-1 text-sm text-[#4A3F39] leading-relaxed">
                      {configIssue}
                    </p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#FBF6EE] border border-[#E7D9C6] text-xs text-[#4A3F39] space-y-1.5">
                  <p className="font-semibold text-[#1F1815]">
                    Add these public secrets in AI Studio Settings → Secrets:
                  </p>
                  <p className="font-mono">VITE_SUPABASE_URL</p>
                  <p className="font-mono">VITE_SUPABASE_ANON_KEY</p>
                </div>
              </div>
            ) : isPasswordRecovery ? (
              <div className="tm-card rounded-2xl p-6 sm:p-8 space-y-6">
                <div>
                  <p className="text-xs font-semibold text-[#B84A27]">
                    Account Recovery
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#1F1815]">
                    Set a new password
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-[#73645B]">
                    Choose a new password with at least 6 characters for your TRAVELMATE AI account.
                  </p>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B] flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div className="p-3.5 rounded-xl bg-[#EDF6F0] border border-[#BBD8C7] text-xs sm:text-sm text-[#24553F] flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                <form onSubmit={handleCompletePasswordRecovery} className="space-y-4">
                  <div>
                    <label
                      htmlFor="auth-recovery-password"
                      className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
                    >
                      New Password
                    </label>
                    <input
                      id="auth-recovery-password"
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-recovery-confirm"
                      className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
                    >
                      Confirm New Password
                    </label>
                    <input
                      id="auth-recovery-confirm"
                      type="password"
                      required
                      minLength={6}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Re-enter your new password"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 px-5 rounded-xl bg-[#B84A27] hover:bg-[#94371A] disabled:bg-[#E29F85] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      <>
                        <span>Update Password & Continue</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            ) : pendingVerificationUser || awaitingEmailConfirmationFor ? (
              <div className="tm-card rounded-2xl p-6 sm:p-8 space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#FFF5EB] border border-[#FAD4B8] text-[#B84A27] flex items-center justify-center shrink-0">
                    <MailCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#B84A27]">
                      Email Verification Required
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold text-[#1F1815]">
                      Verify your email address
                    </h2>
                    <p className="mt-1 text-sm text-[#4A3F39]">
                      We sent a confirmation link to{' '}
                      <strong className="text-[#1F1815]">
                        {pendingVerificationUser?.email || awaitingEmailConfirmationFor}
                      </strong>
                      . Confirm your email to unlock your protected travel workspace.
                    </p>
                  </div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B] flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div className="p-3.5 rounded-xl bg-[#EDF6F0] border border-[#BBD8C7] text-xs sm:text-sm text-[#24553F] flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                <div className="space-y-3">
                  {pendingVerificationUser ? (
                    <button
                      type="button"
                      disabled={checkingVerify}
                      onClick={handleCheckVerifiedStatus}
                      className="w-full py-3 px-5 rounded-xl bg-[#B84A27] hover:bg-[#94371A] disabled:bg-[#E29F85] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      {checkingVerify ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Checking Verification...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-4 h-4" />
                          <span>I’ve Verified — Continue to Dashboard</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAwaitingEmailConfirmationFor(null);
                        setMode('signin');
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className="w-full py-3 px-5 rounded-xl bg-[#B84A27] hover:bg-[#94371A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <span>Back to Sign In</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={resendingVerify}
                      onClick={() =>
                        void handleResendVerification(
                          pendingVerificationUser?.email || awaitingEmailConfirmationFor
                        )
                      }
                      className="py-2.5 px-4 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] hover:bg-[#F4EADC] text-xs font-semibold text-[#1F1815] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#B84A27]" />
                      <span>{resendingVerify ? 'Sending...' : 'Resend Link'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="py-2.5 px-4 rounded-xl border border-[#E7D9C6] bg-white hover:bg-[#FBF6EE] text-xs font-semibold text-[#73645B] hover:text-[#1F1815] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{pendingVerificationUser ? 'Sign Out' : 'Use Different Email'}</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="tm-card rounded-2xl p-6 sm:p-8 space-y-6">
                {/* Mode Tabs */}
                <div className="inline-flex items-center gap-1 p-1 bg-[#FBF6EE] border border-[#E7D9C6] rounded-xl w-full">
                  {[
                    { id: 'signin' as AuthMode, label: 'Sign In' },
                    { id: 'signup' as AuthMode, label: 'Sign Up' },
                    { id: 'reset' as AuthMode, label: 'Forgot Password' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setMode(tab.id);
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className={`flex-1 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        mode === tab.id
                          ? 'bg-[#B84A27] text-white'
                          : 'text-[#4A3F39] hover:text-[#1F1815]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B] flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div className="p-3.5 rounded-xl bg-[#EDF6F0] border border-[#BBD8C7] text-xs sm:text-sm text-[#24553F] flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                {/* SIGN IN FORM */}
                {mode === 'signin' && (
                  <form onSubmit={handleSignIn} className="space-y-4">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#1F1815]">
                        Welcome back
                      </h2>
                      <p className="mt-1 text-xs sm:text-sm text-[#73645B]">
                        Sign in with your verified email and password to access your trips.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-signin-email"
                        className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
                      >
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#73645B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-signin-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="auth-signin-password"
                          className="block text-xs font-semibold text-[#4A3F39]"
                        >
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setMode('reset');
                            setErrorMsg(null);
                            setInfoMsg(null);
                          }}
                          className="text-xs font-semibold text-[#B84A27] hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-[#73645B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-signin-password"
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 px-5 rounded-xl bg-[#B84A27] hover:bg-[#94371A] disabled:bg-[#E29F85] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Signing In...</span>
                        </>
                      ) : (
                        <>
                          <span>Sign In</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                )}

                {/* SIGN UP FORM */}
                {mode === 'signup' && (
                  <form onSubmit={handleSignUp} className="space-y-4">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#1F1815]">
                        Create your TRAVELMATE account
                      </h2>
                      <p className="mt-1 text-xs sm:text-sm text-[#73645B]">
                        Save trips privately and invite friends once your email is verified.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-signup-name"
                        className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
                      >
                        Full Name
                      </label>
                      <div className="relative">
                        <UserIcon className="w-4 h-4 text-[#73645B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-signup-name"
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Ananya Rao"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-signup-email"
                        className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
                      >
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#73645B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-signup-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="auth-signup-password"
                          className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
                        >
                          Password (min 6 chars)
                        </label>
                        <input
                          id="auth-signup-password"
                          type="password"
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="auth-signup-confirm"
                          className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
                        >
                          Confirm Password
                        </label>
                        <input
                          id="auth-signup-confirm"
                          type="password"
                          required
                          minLength={6}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 px-5 rounded-xl bg-[#B84A27] hover:bg-[#94371A] disabled:bg-[#E29F85] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Creating Account...</span>
                        </>
                      ) : (
                        <>
                          <span>Create Account & Send Verification</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                )}

                {/* FORGOT PASSWORD FORM */}
                {mode === 'reset' && (
                  <form onSubmit={handleResetPasswordRequest} className="space-y-4">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#1F1815]">
                        Reset your password
                      </h2>
                      <p className="mt-1 text-xs sm:text-sm text-[#73645B]">
                        Enter your registered email address and we’ll send you a secure password reset link.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-reset-email"
                        className="block text-xs font-semibold text-[#4A3F39] mb-1.5"
                      >
                        Registered Email
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#73645B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-reset-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 px-5 rounded-xl bg-[#B84A27] hover:bg-[#94371A] disabled:bg-[#E29F85] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending Reset Link...</span>
                        </>
                      ) : (
                        <>
                          <span>Send Password Reset Email</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
