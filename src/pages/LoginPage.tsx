import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest, ApiError } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { TurnstileWidget } from '../components/TurnstileWidget';

type AuthMode = 'otp' | 'password' | 'signup';
type StepState = 'identify' | 'otp' | 'mfa' | 'done';

const YARN_PROGRESS: Record<StepState, number> = {
  identify: 0.94,
  otp: 0.56,
  mfa: 0.25,
  done: 0,
};

export function LoginPage() {
  const { cart, refreshUser, refreshCart, refreshWishlist, notify } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = (location.state as { from?: string } | null)?.from;

  const [mode, setMode] = useState<AuthMode>('otp');
  const [step, setStep] = useState<StepState>('identify');

  // Shared / OTP state
  const [identifier, setIdentifier] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpShake, setOtpShake] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [devHint, setDevHint] = useState<string | null>(null);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Password / Signup state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  // MFA state
  const [mfaChallengeToken, setMfaChallengeToken] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [welcomeName, setWelcomeName] = useState('');

  // Cloudflare Turnstile
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const handleTurnstileToken = useCallback((tok: string) => setTurnstileToken(tok), []);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setInterval(() => setResendTimer((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [resendTimer]);

  const finishLogin = async (user: { name: string; role: string }) => {
    setWelcomeName(user.name.split(' ')[0] || 'Patron');
    setStep('done');
    await Promise.all([refreshUser(), refreshCart(), refreshWishlist()]);
    notify('success', `Welcome back, ${user.name}!`);
    setTimeout(() => {
      if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
        navigate(returnTo, { replace: true });
      } else if (['owner', 'staff'].includes(user.role)) {
        navigate('/admin');
      } else {
        navigate('/account');
      }
    }, 1100);
  };

  const handleSendOtp = async (e?: FormEvent, overrideId?: string) => {
    e?.preventDefault();
    const target = (overrideId ?? identifier).trim();
    if (!target) {
      setErrorMsg('Enter a valid email or Indian mobile number.');
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ sent: boolean; identifier: string; devOtpHint?: string }>('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({
          identifier: target,
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });
      setIdentifier(res.identifier);
      setDevHint(res.devOtpHint ?? null);
      if (res.devOtpHint) {
        setOtpDigits(res.devOtpHint.split('').slice(0, 6));
      } else {
        setOtpDigits(['', '', '', '', '', '']);
      }
      setResendTimer(30);
      setStep('otp');
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
      notify('success', `6-digit verification code sent to ${res.identifier}.`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to send OTP.';
      setErrorMsg(msg);
      setTurnstileToken('');
      setTurnstileResetKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  const submitOtpCode = async (codeOverride?: string) => {
    const code = (codeOverride ?? otpDigits.join('')).trim();
    if (code.length < 6) {
      setErrorMsg('Enter all 6 digits.');
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiRequest<{
        mfaRequired?: boolean;
        mfaChallengeToken?: string;
        user?: { role: string; name: string };
      }>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ identifier, code }),
      });

      if (res.mfaRequired && res.mfaChallengeToken) {
        setMfaChallengeToken(res.mfaChallengeToken);
        setMfaCode('');
        setStep('mfa');
        notify('info', 'Enter your 6-digit Google Authenticator code.');
        return;
      }
      if (res.user) {
        await finishLogin(res.user);
      }
    } catch (err) {
      setOtpShake(true);
      setTimeout(() => setOtpShake(false), 450);
      setErrorMsg(err instanceof ApiError ? err.message : 'Incorrect verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, val: string) => {
    const digit = val.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);
    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
    if (next.every((d) => d.length === 1)) {
      void submitOtpCode(next.join(''));
    }
  };

  const handleOtpKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpRefs.current[index + 1]?.focus();
    } else if (e.key === 'Enter') {
      void submitOtpCode();
    }
  };

  const handleOtpPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    pasted.split('').forEach((ch, idx) => {
      next[idx] = ch;
    });
    setOtpDigits(next);
    otpRefs.current[Math.min(pasted.length, 5)]?.focus();
    if (pasted.length === 6) {
      void submitOtpCode(pasted);
    }
  };

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiRequest<{
        mfaRequired?: boolean;
        mfaChallengeToken?: string;
        user?: { role: string; name: string };
      }>('/auth/login-password', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });
      if (res.mfaRequired && res.mfaChallengeToken) {
        setMfaChallengeToken(res.mfaChallengeToken);
        setMfaCode('');
        setStep('mfa');
        notify('info', 'Enter your 6-digit Google Authenticator code.');
        return;
      }
      if (res.user) {
        await finishLogin(res.user);
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Sign in failed.');
      setTurnstileToken('');
      setTurnstileResetKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ user: { role: string; name: string } }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: fullName,
          email,
          password,
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });
      await finishLogin(res.user);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Could not create account.');
      setTurnstileToken('');
      setTurnstileResetKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyMfa = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ user: { role: string; name: string } }>('/auth/verify-mfa', {
        method: 'POST',
        body: JSON.stringify({ mfaChallengeToken, code: mfaCode }),
      });
      await finishLogin(res.user);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Invalid Google Authenticator code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-120px)] grid grid-cols-1 lg:grid-cols-12 bg-[#fffdfa]">
      {/* Left: Maroon Knitted Panel + Animated Golden Yarn Thread */}
      <aside
        className="lg:col-span-5 relative overflow-hidden text-[#fbeee6] px-6 py-8 sm:px-12 sm:py-12 flex flex-col justify-between"
        style={{
          backgroundColor: '#6d1a28',
          backgroundImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='18' height='22'><path d='M2 3 L9 17 L16 3' fill='none' stroke='%23ffffff' stroke-opacity='.09' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'/></svg>"), radial-gradient(120% 90% at 20% 0%, #8a2638 0%, #5a1421 70%)`,
        }}
      >
        <svg
          className="hidden lg:block absolute inset-0 w-full h-full pointer-events-none z-[1]"
          viewBox="0 0 600 900"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            pathLength={1}
            d="M-20 140 C 200 60, 260 260, 120 330 S 80 520, 330 560 S 540 700, 330 780 S 120 860, 620 880"
            fill="none"
            stroke="#c9a15a"
            strokeWidth="3"
            strokeLinecap="round"
            style={{
              strokeDasharray: 1,
              strokeDashoffset: YARN_PROGRESS[step],
              transition: 'stroke-dashoffset 1s cubic-bezier(.6,.05,.2,1)',
              filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.35))',
            }}
          />
        </svg>

        <div className="relative z-10 flex items-center gap-3">
          <img
            src="/src/assets/images/eloura_brand_logo_1797405464957.jpg"
            alt="Eloura"
            className="w-11 h-11 rounded-full object-cover border border-white/30 bg-white shrink-0"
          />
          <div>
            <div className="font-display text-[26px] font-semibold leading-none">Eloura</div>
            <div className="text-[12px] opacity-80 mt-1">Made by Mother · Handmade &amp; Academy</div>
          </div>
        </div>

        <div className="relative z-10 hidden lg:flex flex-col gap-4 my-8">
          <h2 className="font-display text-[38px] leading-[1.15] font-medium max-w-[11em]">
            Every piece starts as a single thread.
          </h2>
          <p className="text-[15px] opacity-85 max-w-[28em] leading-relaxed">
            Sign in to keep your bag, track your order, earn loyalty points, and manage your Eloura account securely.
          </p>

          {cart && cart.items.length > 0 && (
            <div className="mt-4 bg-[#fff8f0]/10 backdrop-blur-md border border-white/20 rounded-xl p-4 max-w-[360px]">
              <p className="font-semibold text-[14px] mb-2">Your bag is waiting</p>
              <ul className="text-[13px] opacity-90 flex flex-col gap-1.5">
                {cart.items.slice(0, 3).map((item) => (
                  <li key={item.id} className="flex justify-between gap-3">
                    <span className="truncate">{item.name} × {item.quantity}</span>
                    <span className="font-semibold tabular-nums shrink-0">
                      ₹{item.lineTotalInr.toLocaleString('en-IN')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="relative z-10 hidden lg:block text-[12px] opacity-70">
          Shahganj, Agra • Pure Himalayan Wool
        </div>
      </aside>

      {/* Right: Auth Card */}
      <main className="lg:col-span-7 flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[440px]">
          {(step === 'otp' || step === 'mfa') && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setStep('identify');
              }}
              className="text-sm text-[#7b6a6c] hover:text-[#7a1f2e] mb-4 inline-flex items-center gap-1 cursor-pointer"
            >
              ← Back
            </button>
          )}

          {step === 'identify' && (
            <div>
              <h1 className="font-display text-[32px] sm:text-[38px] font-semibold text-[#2a1a1d] leading-tight">
                {mode === 'signup' ? 'Create your account' : 'Welcome to Eloura'}
              </h1>
              <p className="text-[#7b6a6c] text-[15px] mt-2 mb-5">
                {mode === 'otp'
                  ? 'Sign in or register with your email or mobile number. Your bag moves with you.'
                  : mode === 'password'
                    ? 'Sign in using your registered email & password.'
                    : 'Join Eloura & get 50 welcome loyalty points on your first handmade order.'}
              </p>

              {/* Auth Mode Tabs */}
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#f6efe6] border border-[#e6dccf] mb-6">
                {[
                  { id: 'otp' as const, label: 'Email / Phone OTP' },
                  { id: 'password' as const, label: 'Password' },
                  { id: 'signup' as const, label: 'Sign Up' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setMode(tab.id);
                      setErrorMsg(null);
                    }}
                    className={`py-2 px-2 rounded-lg text-[12px] sm:text-[13px] font-semibold transition cursor-pointer ${
                      mode === tab.id
                        ? 'bg-[#7a1f2e] text-white shadow-xs'
                        : 'text-[#2a1a1d] hover:bg-white/60'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {mode === 'otp' && (
                <form onSubmit={(e) => void handleSendOtp(e)} className="flex flex-col gap-4">
                  <div>
                    <label htmlFor="otp-ident" className="block text-[13px] font-semibold text-[#2a1a1d] mb-2">
                      Email or mobile number
                    </label>
                    <input
                      id="otp-ident"
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="you@example.com or +91 98765 43210"
                      className="w-full h-[54px] px-4 rounded-xl border-[1.5px] border-[#e6dccf] bg-[#f6efe6] text-[#2a1a1d] focus:outline-none focus:border-[#7a1f2e] focus:bg-[#fffdfa]"
                    />
                  </div>

                  <TurnstileWidget onTokenChange={handleTurnstileToken} resetTrigger={turnstileResetKey} />

                  {errorMsg && <p className="text-[13px] text-[#b3261e] font-medium">{errorMsg}</p>}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-[54px] rounded-xl bg-[#7a1f2e] hover:bg-[#561521] text-white font-semibold text-[15px] shadow-md transition disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? 'Sending verification code...' : 'Send verification code'}
                  </button>

                  <div className="mt-4 pt-4 border-t border-[#e6dccf]">
                    <p className="text-[12px] text-[#7b6a6c] mb-2">Quick demo accounts (real OTP flow):</p>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { label: 'Customer (Ananya)', id: 'ananya.sharma@example.com' },
                        { label: 'Owner Admin', id: 'owner@eloura.in' },
                        { label: 'Staff Admin', id: 'staff@eloura.in' },
                      ].map((demo) => (
                        <button
                          key={demo.id}
                          type="button"
                          onClick={() => {
                            setIdentifier(demo.id);
                            void handleSendOtp(undefined, demo.id);
                          }}
                          className="px-3.5 py-1.5 rounded-full border border-[#e6dccf] bg-[#f6efe6] text-[12px] font-medium text-[#2a1a1d] hover:border-[#7a1f2e] cursor-pointer"
                        >
                          {demo.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </form>
              )}

              {mode === 'password' && (
                <form onSubmit={handlePasswordLogin} className="flex flex-col gap-4">
                  <div>
                    <label htmlFor="pw-email" className="block text-[13px] font-semibold text-[#2a1a1d] mb-1.5">
                      Email address
                    </label>
                    <input
                      id="pw-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-[52px] px-4 rounded-xl border-[1.5px] border-[#e6dccf] bg-[#f6efe6] text-[#2a1a1d] focus:outline-none focus:border-[#7a1f2e] focus:bg-[#fffdfa]"
                    />
                  </div>
                  <div>
                    <label htmlFor="pw-pass" className="block text-[13px] font-semibold text-[#2a1a1d] mb-1.5">
                      Password
                    </label>
                    <input
                      id="pw-pass"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full h-[52px] px-4 rounded-xl border-[1.5px] border-[#e6dccf] bg-[#f6efe6] text-[#2a1a1d] focus:outline-none focus:border-[#7a1f2e] focus:bg-[#fffdfa]"
                    />
                  </div>

                  <TurnstileWidget onTokenChange={handleTurnstileToken} resetTrigger={turnstileResetKey} />

                  {errorMsg && <p className="text-[13px] text-[#b3261e] font-medium">{errorMsg}</p>}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-[54px] rounded-xl bg-[#7a1f2e] hover:bg-[#561521] text-white font-semibold text-[15px] shadow-md transition disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? 'Signing in...' : 'Sign In with Password'}
                  </button>
                </form>
              )}

              {mode === 'signup' && (
                <form onSubmit={handleSignup} className="flex flex-col gap-3.5">
                  <div>
                    <label htmlFor="su-name" className="block text-[13px] font-semibold text-[#2a1a1d] mb-1">
                      Full name
                    </label>
                    <input
                      id="su-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ananya Sharma"
                      className="w-full h-[50px] px-4 rounded-xl border-[1.5px] border-[#e6dccf] bg-[#f6efe6] text-[#2a1a1d] focus:outline-none focus:border-[#7a1f2e] focus:bg-[#fffdfa]"
                    />
                  </div>
                  <div>
                    <label htmlFor="su-email" className="block text-[13px] font-semibold text-[#2a1a1d] mb-1">
                      Email address
                    </label>
                    <input
                      id="su-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-[50px] px-4 rounded-xl border-[1.5px] border-[#e6dccf] bg-[#f6efe6] text-[#2a1a1d] focus:outline-none focus:border-[#7a1f2e] focus:bg-[#fffdfa]"
                    />
                  </div>
                  <div>
                    <label htmlFor="su-phone" className="block text-[13px] font-semibold text-[#2a1a1d] mb-1">
                      Mobile number (optional)
                    </label>
                    <input
                      id="su-phone"
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full h-[50px] px-4 rounded-xl border-[1.5px] border-[#e6dccf] bg-[#f6efe6] text-[#2a1a1d] focus:outline-none focus:border-[#7a1f2e] focus:bg-[#fffdfa]"
                    />
                  </div>
                  <div>
                    <label htmlFor="su-pass" className="block text-[13px] font-semibold text-[#2a1a1d] mb-1">
                      Create password (min 8 characters)
                    </label>
                    <input
                      id="su-pass"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full h-[50px] px-4 rounded-xl border-[1.5px] border-[#e6dccf] bg-[#f6efe6] text-[#2a1a1d] focus:outline-none focus:border-[#7a1f2e] focus:bg-[#fffdfa]"
                    />
                  </div>

                  <TurnstileWidget onTokenChange={handleTurnstileToken} resetTrigger={turnstileResetKey} />

                  {errorMsg && <p className="text-[13px] text-[#b3261e] font-medium">{errorMsg}</p>}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-[54px] rounded-xl bg-[#7a1f2e] hover:bg-[#561521] text-white font-semibold text-[15px] shadow-md transition disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? 'Creating account...' : 'Create account and continue'}
                  </button>
                </form>
              )}

              <p className="text-[12px] text-[#7b6a6c] mt-5 leading-relaxed">
                By continuing you agree to our{' '}
                <Link to="/about" className="text-[#7a1f2e] underline">
                  Terms
                </Link>{' '}
                and{' '}
                <Link to="/contact" className="text-[#7a1f2e] underline">
                  Privacy Policy
                </Link>
                .
              </p>
            </div>
          )}

          {step === 'otp' && (
            <div>
              <h1 className="font-display text-[34px] font-semibold text-[#2a1a1d]">Enter your code</h1>
              <p className="text-[#7b6a6c] text-[15px] mt-1.5 mb-5">
                We sent a 6-digit code to <strong className="text-[#2a1a1d]">{identifier}</strong>.
              </p>

              {devHint && (
                <div className="mb-4 p-3 rounded-xl bg-[#f6efe6] border border-[#e6dccf] text-xs text-[#2a1a1d]">
                  Mock OTP (SMS/Dev): <strong className="font-mono text-sm text-[#7a1f2e]">{devHint}</strong>
                </div>
              )}

              <label className="block text-[13px] font-semibold text-[#2a1a1d] mb-2">6-digit code</label>
              <div className={`grid grid-cols-6 gap-2 sm:gap-2.5 mb-3 ${otpShake ? 'animate-pulse' : ''}`}>
                {otpDigits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      otpRefs.current[i] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    aria-label={`Digit ${i + 1}`}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    onPaste={handleOtpPaste}
                    className={`h-[58px] text-center font-display text-[24px] font-semibold rounded-xl border-[1.5px] transition ${
                      digit ? 'border-[#7a1f2e] bg-[#fffdfa]' : 'border-[#e6dccf] bg-[#f6efe6]'
                    } focus:outline-none focus:border-[#7a1f2e]`}
                  />
                ))}
              </div>

              {errorMsg && <p className="text-[13px] text-[#b3261e] font-medium mb-3">{errorMsg}</p>}

              <button
                type="button"
                disabled={loading}
                onClick={() => void submitOtpCode()}
                className="w-full h-[54px] rounded-xl bg-[#7a1f2e] hover:bg-[#561521] text-white font-semibold text-[15px] shadow-md transition disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Verifying...' : 'Verify and continue'}
              </button>

              <div className="mt-4 flex items-center justify-between text-[13px] text-[#7b6a6c]">
                <span>{resendTimer > 0 ? `Resend available in 0:${String(resendTimer).padStart(2, '0')}` : "Didn't get it?"}</span>
                <button
                  type="button"
                  disabled={resendTimer > 0 || loading}
                  onClick={() => void handleSendOtp()}
                  className="text-[#7a1f2e] font-semibold underline disabled:text-[#7b6a6c] disabled:no-underline cursor-pointer"
                >
                  Resend code
                </button>
              </div>
            </div>
          )}

          {step === 'mfa' && (
            <form onSubmit={handleVerifyMfa} className="flex flex-col gap-4">
              <h1 className="font-display text-[32px] font-semibold text-[#2a1a1d]">Google Authenticator</h1>
              <p className="text-[#7b6a6c] text-[14px]">
                Two-factor authentication is enabled on this account. Enter the 6-digit code from Google Authenticator.
              </p>
              <input
                type="text"
                required
                inputMode="numeric"
                maxLength={6}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="w-full h-[58px] px-4 rounded-xl border-[1.5px] border-[#e6dccf] bg-[#f6efe6] font-mono text-[24px] tracking-[0.35em] text-center focus:outline-none focus:border-[#7a1f2e] focus:bg-[#fffdfa]"
              />
              {errorMsg && <p className="text-[13px] text-[#b3261e] font-medium">{errorMsg}</p>}
              <button
                type="submit"
                disabled={loading || mfaCode.length !== 6}
                className="w-full h-[54px] rounded-xl bg-[#7a1f2e] hover:bg-[#561521] text-white font-semibold text-[15px] shadow-md transition disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Verifying MFA...' : 'Verify Authenticator & Sign In'}
              </button>
            </form>
          )}

          {step === 'done' && (
            <div className="text-center py-8 flex flex-col items-center gap-3">
              <div className="w-20 h-20 rounded-full bg-[#2f7d4f]/10 border-2 border-[#2f7d4f] flex items-center justify-center text-[#2f7d4f]">
                <span className="material-symbols-outlined text-[40px]">check</span>
              </div>
              <h1 className="font-display text-[34px] font-semibold text-[#2a1a1d]">Welcome, {welcomeName}</h1>
              <p className="text-[#7b6a6c] text-[15px]">Your bag has been synced. Taking you in…</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
