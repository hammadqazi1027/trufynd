import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Clock,
  Loader2,
  Lock,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EmptyState } from '../components/EmptyState';
import { cn } from '../lib/format';

type Step = 'phone' | 'code' | 'done';

function formatPhoneInput(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)} ${digits.slice(4)}`;
}

export function VerifyPage() {
  const { user, loading: authLoading, refresh } = useAuth();
  const { toast } = useToast();
  const location = useLocation();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [masked, setMasked] = useState('');
  const [devCode, setDevCode] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [code, setCode] = useState<string[]>(Array(6).fill(''));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const inputs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (!user) return;
    if (user.phoneVerified) {
      setStep('done');
      setVerifiedPhone(user.phone || '');
    }
    api
      .get<{ verified: boolean; masked: string | null }>('/verify/status')
      .then((res) => {
        if (res.verified) {
          setStep('done');
          setVerifiedPhone(res.masked || '');
        }
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (step !== 'code') return;
    const timer = window.setInterval(() => {
      setSeconds((value) => (value > 0 ? value - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step]);

  const start = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setError('');
    const digits = phone.replace(/\D/g, '');
    if (!/^03\d{9}$/.test(digits)) {
      setError('Enter a valid Pakistani mobile number, for example 0300 1234567.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post<{ masked: string; devCode?: string; expiresInSeconds: number }>('/verify/start', { phone: digits });
      setMasked(res.masked);
      setDevCode(res.devCode || '');
      setSeconds(res.expiresInSeconds || 300);
      setStep('code');
      setCode(Array(6).fill(''));
      window.setTimeout(() => inputs.current[0]?.focus(), 100);
      if (res.devCode) {
        toast(`Demo SMS code: ${res.devCode}`, 'info');
      } else {
        toast('A 6-digit code is on its way.', 'success');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send the code.');
    } finally {
      setSubmitting(false);
    }
  };

  const confirm = async (value = code.join('')) => {
    if (value.length !== 6) {
      setError('Enter all six digits.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api.post<{ verified: boolean; masked: string }>('/verify/confirm', {
        phone: phone.replace(/\D/g, ''),
        code: value,
      });
      setVerifiedPhone(res.masked);
      setStep('done');
      await refresh();
      window.dispatchEvent(new Event('tf:alerts-changed'));
      toast('Phone verified. Your seller badge is ready.', 'success');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not verify the code.');
      setCode(Array(6).fill(''));
      inputs.current[0]?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  const onDigit = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...code];
    next[index] = digit;
    setCode(next);
    if (digit && index < 5) inputs.current[index + 1]?.focus();
    if (next.every((d) => d)) confirm(next.join(''));
  };

  const onKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !code[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const onPaste = (event: React.ClipboardEvent) => {
    const text = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!text) return;
    event.preventDefault();
    const next = Array(6).fill('').map((_, i) => text[i] || '');
    setCode(next);
    if (text.length === 6) confirm(text);
    else inputs.current[text.length]?.focus();
  };

  if (authLoading) {
    return <div className="container-x py-16"><div className="skeleton mx-auto h-96 max-w-4xl rounded-[2rem]" /></div>;
  }

  if (!user) {
    return (
      <div className="container-x py-16">
        <EmptyState
          icon="trust"
          title="Sign in to verify your phone"
          description="Only a signed-in seller can request a one-time code. Verification adds a badge and 15 points to your seller profile."
          action={<Link to={`/login?next=${encodeURIComponent(location.pathname)}`} className="btn-primary">Sign in</Link>}
        />
      </div>
    );
  }

  const expired = step === 'code' && seconds === 0;

  return (
    <div className="container-x py-8 sm:py-12">
      <div className="grid gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-stretch">
        <div className="surface-dark grain relative overflow-hidden rounded-[2rem] p-6 text-cream sm:p-9">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border-[20px] border-gold/15" />
          <span className="inline-flex items-center gap-2 rounded-full border border-cream/15 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-cream/60">
            <ShieldCheck size={12} className="text-gold" /> Seller verification
          </span>
          <h1 className="display mt-5 max-w-md text-4xl font-semibold leading-[1.02] sm:text-[48px]">
            One code. A <span className="italic text-gold">verified</span> badge.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-7 text-cream/60">
            A verified phone number tells buyers there is a real person behind the ad. It also adds 15 points to the
            seller part of the trust score.
          </p>

          <div className="mt-7 space-y-3">
            {[
              ['We send a six-digit code by SMS', 'The code expires after five minutes.'],
              ['Three attempts only', 'Incorrect attempts are rate-limited.'],
              ['The badge follows the number', 'Change the number and the badge is removed.'],
            ].map(([title, copy], index) => (
              <div key={title} className="flex gap-3 rounded-2xl border border-cream/10 bg-cream/[0.04] p-3.5">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gold/15 text-[10px] font-black text-gold">
                  {index + 1}
                </span>
                <div>
                  <p className="text-[12px] font-extrabold">{title}</p>
                  <p className="mt-0.5 text-[10.5px] leading-4 text-cream/45">{copy}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-7 flex items-center gap-3 rounded-2xl border border-gold/20 bg-gold/[0.08] p-4">
            <Sparkles size={20} className="shrink-0 text-gold" />
            <p className="text-[10.5px] leading-5 text-cream/60">
              This FYP demo has no SMS gateway connected. The code is shown on screen and in a toast so the flow can be
              completed end to end.
            </p>
          </div>
        </div>

        <div className="card self-center p-5 sm:p-7">
          <div className="flex items-center gap-2">
            {['Phone', 'Code', 'Badge'].map((label, index) => {
              const stepIndex = step === 'phone' ? 0 : step === 'code' ? 1 : 2;
              return (
                <div key={label} className="flex flex-1 items-center gap-2">
                  <span
                    className={cn(
                      'grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-black',
                      index <= stepIndex ? 'bg-forest text-cream' : 'bg-paper text-muted',
                    )}
                  >
                    {index < stepIndex ? <Check size={11} strokeWidth={3} /> : index + 1}
                  </span>
                  <span className={cn('text-[10px] font-extrabold uppercase tracking-[0.1em]', index <= stepIndex ? 'text-forest' : 'text-muted/50')}>
                    {label}
                  </span>
                  {index < 2 && <span className={cn('h-px flex-1', index < stepIndex ? 'bg-forest/30' : 'bg-line')} />}
                </div>
              );
            })}
          </div>

          {step === 'phone' && (
            <form onSubmit={start} className="mt-7">
              <h2 className="display text-2xl font-semibold">Verify your mobile number</h2>
              <p className="mt-1.5 text-[12px] leading-5 text-muted">
                Use the number that appears on your marketplace ads so buyers can match it.
              </p>
              <label className="mt-5 block">
                <span className="label">Pakistani mobile number</span>
                <span className="relative block">
                  <span className="absolute left-3.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5 border-r border-line pr-2.5 text-[12px] font-extrabold text-ink/60">
                    <Phone size={13} className="text-forest/50" /> +92
                  </span>
                  <input
                    value={formatPhoneInput(phone)}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="0300 1234567"
                    inputMode="tel"
                    autoComplete="tel"
                    className="field py-3.5 pl-[92px] text-[15px] tracking-wide"
                    required
                  />
                </span>
              </label>
              {error && <p className="mt-2 rounded-xl bg-risk-soft px-3 py-2 text-[11px] font-bold text-risk-deep">{error}</p>}
              <button type="submit" disabled={submitting} className="btn-primary mt-5 w-full py-3.5">
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <Lock size={15} />}
                Send six-digit code
              </button>
              <p className="mt-3 text-center text-[9.5px] leading-4 text-muted/60">
                We store the code as a hash. It expires after 5 minutes and allows three attempts.
              </p>
            </form>
          )}

          {step === 'code' && (
            <div className="mt-7">
              <h2 className="display text-2xl font-semibold">Enter the code</h2>
              <p className="mt-1.5 text-[12px] leading-5 text-muted">
                We sent a six-digit code to <span className="font-extrabold text-ink">{masked}</span>.
              </p>

              {devCode && (
                <div className="mt-4 flex items-center justify-between rounded-2xl border border-gold/25 bg-gold-soft/60 px-4 py-3">
                  <div>
                    <p className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-gold-deep">Demo SMS code</p>
                    <p className="display mt-0.5 text-2xl font-semibold tracking-[0.2em] text-forest">{devCode}</p>
                  </div>
                  <button type="button" onClick={() => { setCode(devCode.split('')); confirm(devCode); }} className="btn-gold btn-sm">
                    Fill code
                  </button>
                </div>
              )}

              <div className="mt-5 flex justify-between gap-1.5" onPaste={onPaste}>
                {code.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => { inputs.current[index] = el; }}
                    value={digit}
                    onChange={(event) => onDigit(index, event.target.value)}
                    onKeyDown={(event) => onKeyDown(index, event)}
                    inputMode="numeric"
                    maxLength={1}
                    className="h-14 w-full rounded-xl border border-line bg-white text-center text-xl font-black text-ink focus:border-forest/40 focus:outline-none focus:ring-4 focus:ring-forest/10"
                    aria-label={`Digit ${index + 1}`}
                  />
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between text-[10px] font-bold text-muted">
                <span className="inline-flex items-center gap-1">
                  <Clock size={11} /> {expired ? 'Code expired' : `Expires in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}
                </span>
                <button type="button" onClick={() => start()} className="inline-flex items-center gap-1 font-extrabold text-forest hover:underline">
                  <RefreshCw size={11} /> Resend code
                </button>
              </div>

              {error && <p className="mt-3 rounded-xl bg-risk-soft px-3 py-2 text-[11px] font-bold text-risk-deep">{error}</p>}

              <button type="button" onClick={() => confirm()} disabled={submitting || code.some((d) => !d)} className="btn-primary mt-5 w-full py-3.5">
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={15} />}
                Verify number
              </button>
              <button type="button" onClick={() => setStep('phone')} className="mt-2 w-full py-2 text-[10.5px] font-extrabold text-muted hover:text-ink">
                Use a different number
              </button>
            </div>
          )}

          {step === 'done' && (
            <div className="mt-7 text-center">
              <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-safe-soft text-safe ring-8 ring-safe-soft/50">
                <BadgeCheck size={38} strokeWidth={1.7} />
              </span>
              <h2 className="display mt-5 text-3xl font-semibold">Number verified</h2>
              <p className="mt-2 text-[12px] leading-5 text-muted">
                {verifiedPhone || user.phone || 'Your number'} is now linked to your account. A Verified seller badge
                will appear on ads that use this number.
              </p>
              <div className="mx-auto mt-5 max-w-xs rounded-2xl border border-safe/15 bg-safe-soft/60 p-4">
                <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-safe-deep">
                  <BadgeCheck size={13} /> Verified seller
                </p>
                <p className="mt-1 text-[11px] font-semibold text-safe-deep/70">+15 points on the seller check</p>
              </div>
              <div className="mt-6 flex flex-col gap-2">
                <Link to="/search" className="btn-primary w-full">
                  Back to listings <ArrowRight size={15} />
                </Link>
                <Link to="/watchlist" className="btn-outline w-full">
                  Open my watchlist
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
