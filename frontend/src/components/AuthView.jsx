import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Icons } from '../icons.jsx';
import { SPRING_SNAPPY, pressProps } from '../motion/variants.js';

function GoogleGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-1 2.3-2 3v2.5h3.3c1.9-1.8 3-4.4 3-7.3Z"
      />
      <path
        fill="currentColor"
        d="M12 22c2.7 0 5-.9 6.7-2.5l-3.3-2.5c-.9.6-2.1 1-3.4 1-2.6 0-4.9-1.8-5.7-4.2H2.9v2.6C4.6 19.7 8 22 12 22Z"
      />
      <path
        fill="currentColor"
        d="M6.3 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.6H2.9C2.3 8.9 2 10.4 2 12s.3 3.1.9 4.4l3.4-2.6Z"
      />
      <path
        fill="currentColor"
        d="M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8 2 4.6 4.3 2.9 7.6l3.4 2.6C7.1 7.8 9.4 6 12 6Z"
      />
    </svg>
  );
}

const CAPABILITIES = [
  {
    id: 'scan',
    code: '01',
    title: 'Local agent scan',
    desc: 'AST & lint checks run on your machine; redacted context syncs to your API.',
    preview: [
      '$ skyguard scan ./src --redact',
      '→ 45 files indexed · 0 secrets leaked',
      '✓ 247 findings synced in 0.84s',
    ],
  },
  {
    id: 'diff',
    code: '02',
    title: 'Source-linked triage',
    desc: 'Inspect exact offending lines, severity, and AI-assisted unified diffs.',
    preview: [
      'src/pages/Interview.js:40',
      '  react-hooks/exhaustive-deps',
      '  + [fetchUser, sessionId]',
    ],
  },
  {
    id: 'runtime',
    code: '03',
    title: 'Runtime visibility',
    desc: 'Forward FastAPI HTTP 404/500 events and Python ERROR logs when enabled.',
    preview: [
      '[FASTAPI] POST /api/evaluate → 500',
      'Traceback captured · line 118',
      '✓ Routed to workspace stream',
    ],
  },
];

function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: 'Empty' };
  let score = 0;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 14) score += 1;
  const labels = ['Too short', 'Weak', 'Fair', 'Strong', 'Solid'];
  return { score, label: labels[score] || 'Weak' };
}

/**
 * Interactive monochrome vector topology & scan-beam graphic.
 */
function AuthTopologyGraphic({ pointer, registering }) {
  const tx = (pointer.x - 0.5) * 14;
  const ty = (pointer.y - 0.5) * 10;

  return (
    <div className="auth-graphic-box" aria-hidden="true">
      <motion.svg
        viewBox="0 0 420 150"
        fill="none"
        className="auth-topology-svg"
        animate={{ x: tx * 0.4, y: ty * 0.4 }}
        transition={{ type: 'spring', stiffness: 120, damping: 20 }}
      >
        {/* Subtle grid lines */}
        <line x1="0" y1="35" x2="420" y2="35" stroke="#27272a" strokeDasharray="3 4" />
        <line x1="0" y1="75" x2="420" y2="75" stroke="#27272a" strokeDasharray="3 4" />
        <line x1="0" y1="115" x2="420" y2="115" stroke="#27272a" strokeDasharray="3 4" />

        {/* Connecting data paths */}
        <motion.path
          d="M 42 75 C 110 75, 115 35, 185 35 L 255 35 C 315 35, 325 75, 378 75"
          stroke="#52525b"
          strokeWidth="1.25"
          initial={{ pathLength: 0.2, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 1.1, ease: 'easeOut' }}
        />
        <motion.path
          d="M 42 75 C 110 75, 115 115, 185 115 L 255 115 C 315 115, 325 75, 378 75"
          stroke="#3f3f46"
          strokeWidth="1.25"
          initial={{ pathLength: 0.2, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 1.3, ease: 'easeOut' }}
        />

        {/* Animated travelling pulse dot */}
        <motion.circle
          r="3"
          fill="#ffffff"
          animate={{
            cx: [42, 185, 255, 378],
            cy: registering ? [75, 115, 115, 75] : [75, 35, 35, 75],
            opacity: [0, 1, 1, 0],
          }}
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Nodes */}
        <g>
          <circle cx="42" cy="75" r="14" fill="#18181b" stroke="#52525b" />
          <text x="42" y="79" textAnchor="middle" fill="#e4e4e7" fontSize="9" fontFamily="JetBrains Mono, monospace">
            CLI
          </text>
        </g>

        <g>
          <rect x="165" y="21" width="110" height="28" rx="5" fill="#18181b" stroke="#52525b" />
          <text x="220" y="38" textAnchor="middle" fill="#ffffff" fontSize="9" fontFamily="JetBrains Mono, monospace">
            AST · REDACT
          </text>
        </g>

        <g>
          <rect x="165" y="101" width="110" height="28" rx="5" fill="#18181b" stroke="#3f3f46" />
          <text x="220" y="118" textAnchor="middle" fill="#a1a1aa" fontSize="9" fontFamily="JetBrains Mono, monospace">
            RUNTIME HOOK
          </text>
        </g>

        <g>
          <circle cx="378" cy="75" r="16" fill="#ffffff" />
          <text x="378" y="79" textAnchor="middle" fill="#09090b" fontSize="9" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            API
          </text>
        </g>
      </motion.svg>
    </div>
  );
}

export function AuthView({ onAuth, onGoogleAuth, apiBase = '' }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState('');
  const [activeCap, setActiveCap] = useState(0);
  const [pointer, setPointer] = useState({ x: 0.5, y: 0.5 });
  const [googleClientId, setGoogleClientId] = useState(
    import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
  );
  const googleBtnHostRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${apiBase}/api/auth/providers`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.google_client_id) {
          setGoogleClientId(data.google_client_id);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [apiBase]);

  useEffect(() => {
    if (!googleClientId || !onGoogleAuth) return undefined;
    let cancelled = false;

    function initGoogle() {
      if (cancelled || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (!response?.credential) return;
          setError('');
          setGoogleBusy(true);
          try {
            await onGoogleAuth(response.credential);
          } catch (err) {
            setError(err.message || 'Google Sign-In failed.');
          } finally {
            setGoogleBusy(false);
          }
        },
      });
      if (googleBtnHostRef.current) {
        googleBtnHostRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(googleBtnHostRef.current, {
          theme: 'outline',
          size: 'large',
          width: 356,
          text: 'continue_with',
        });
      }
    }

    if (window.google?.accounts?.id) {
      initGoogle();
      return undefined;
    }

    const existing = document.querySelector('script[data-skyguard-gis]');
    if (existing) {
      existing.addEventListener('load', initGoogle);
      return () => {
        cancelled = true;
        existing.removeEventListener('load', initGoogle);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.skyguardGis = '1';
    script.onload = initGoogle;
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [googleClientId, onGoogleAuth]);

  function handleFallbackGoogleClick() {
    setError(
      'Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID to backend/.env (and restart the API), or sign in with email & password below.'
    );
  }

  const registering = mode === 'register';
  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordsMatch = !confirmPassword || password === confirmPassword;

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (registering && password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    if (registering && password.length < 10) {
      setError('Use at least 10 characters for your password.');
      return;
    }
    setBusy(true);
    try {
      await onAuth(mode, email.trim(), password);
    } catch (err) {
      setError(err.message || 'We could not sign you in. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function handleMouseMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    setPointer({
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    });
  }

  const currentCap = CAPABILITIES[activeCap];

  return (
    <main className="auth-page">
      {/* Left Interactive Monochrome Showcase */}
      <section
        className="auth-visual"
        aria-label="SkyGuard platform introduction"
        onMouseMove={handleMouseMove}
      >
        <div className="auth-visual-top">
          <div className="brand">
            <span className="brand-mark">S</span>
            <span className="brand-text">SKYGUARD</span>
          </div>
          <span className="secure-label">
            <i /> PRIVATE WORKSPACE
          </span>
        </div>

        <div className="auth-pitch">
          <div className="eyebrow light-eyebrow">CODE HEALTH, IN ONE PLACE</div>
          <h1>
            See the issue.
            <br />
            Understand the cause.
          </h1>
          <p>
            Scan projects locally, inspect source-linked findings, and keep runtime
            exceptions visible to your team.
          </p>

          <AuthTopologyGraphic pointer={pointer} registering={registering} />

          {/* Interactive Capability Switcher */}
          <div className="auth-cap-tabs" role="tablist" aria-label="Platform capabilities">
            {CAPABILITIES.map((cap, idx) => {
              const selected = activeCap === idx;
              return (
                <button
                  key={cap.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`auth-cap-btn ${selected ? 'selected' : ''}`}
                  onClick={() => setActiveCap(idx)}
                >
                  {selected && (
                    <motion.span
                      layoutId="auth-cap-pill"
                      className="auth-cap-pill"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <span className="mono cap-num">{cap.code}</span>
                  <span>{cap.title}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentCap.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="auth-cap-preview"
            >
              <p>{currentCap.desc}</p>
              <pre className="auth-cap-terminal mono">
                {currentCap.preview.join('\n')}
              </pre>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="auth-visual-foot">
          <span>BUILT FOR DEVELOPERS</span>
          <span>SKYGUARD · LOCAL WORKSPACE</span>
        </div>
      </section>

      {/* Right Auth Form Panel */}
      <section className="auth-panel">
        <div className="auth-mobile-brand">
          <div className="brand brand-dark">
            <span className="brand-mark">S</span>
            <span className="brand-text">SKYGUARD</span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="auth-card"
        >
          <div className="auth-form-heading">
            <div className="eyebrow">DEVELOPER ACCESS</div>
            <AnimatePresence mode="wait">
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
              >
                <h2>{registering ? 'Create your account' : 'Welcome back'}</h2>
                <p>
                  {registering
                    ? 'Start tracking static and runtime issues across your projects.'
                    : 'Sign in to continue to your SkyGuard workspace.'}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Google OAuth Sign-In */}
          <div className="auth-oauth-block">
            {googleClientId ? (
              <div className="google-gis-host" ref={googleBtnHostRef} />
            ) : (
              <motion.button
                {...pressProps}
                type="button"
                className="oauth-btn"
                disabled={busy || googleBusy}
                onClick={handleFallbackGoogleClick}
              >
                <GoogleGlyph />
                <span>{googleBusy ? 'Connecting to Google…' : 'Continue with Google'}</span>
              </motion.button>
            )}
          </div>

          <div className="auth-divider">
            <span>OR CONTINUE WITH EMAIL</span>
          </div>

          {/* Sliding Mode Switcher */}
          <div className="auth-tabs" role="tablist" aria-label="Account access">
            {[
              { id: 'login', label: 'Sign in' },
              { id: 'register', label: 'Create account' },
            ].map((tab) => {
              const isSelected = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={isSelected ? 'selected' : ''}
                  onClick={() => {
                    setMode(tab.id);
                    setError('');
                  }}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      className="auth-mode-pill"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <span className="auth-tab-label">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <form className="auth-form" onSubmit={submit}>
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="form-alert"
                  role="alert"
                >
                  <span>!</span>
                  <div>{error}</div>
                </motion.div>
              )}
            </AnimatePresence>

            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <div className="label-row">
              <label htmlFor="password">Password</label>
              {registering && (
                <span className="mono">
                  {password.length}/10+ chars
                </span>
              )}
            </div>
            <div className="password-field">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={registering ? 'new-password' : 'current-password'}
                placeholder={
                  registering ? 'Create a strong password' : 'Enter your password'
                }
                minLength={registering ? 10 : 1}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="show-password"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>

            <AnimatePresence initial={false}>
              {registering && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18 }}
                  className="auth-register-extras"
                >
                  {/* Password Strength Bar */}
                  <div className="pw-strength-row">
                    <div className="pw-strength-bars" aria-hidden="true">
                      {[1, 2, 3, 4].map((lvl) => (
                        <span
                          key={lvl}
                          className={`pw-bar ${
                            strength.score >= lvl ? 'filled' : ''
                          }`}
                        />
                      ))}
                    </div>
                    <span className="mono pw-strength-label">{strength.label}</span>
                  </div>

                  <label htmlFor="confirm-password" style={{ marginTop: 10, display: 'block' }}>
                    Confirm password
                  </label>
                  <input
                    id="confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Enter your password again"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    style={{ marginTop: 6 }}
                  />
                  {!passwordsMatch && (
                    <span className="pw-mismatch">Passwords do not match</span>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              {...pressProps}
              className="auth-submit"
              disabled={busy}
            >
              {busy ? (
                <>
                  <span className="spinner" />
                  <span>{registering ? 'Creating account…' : 'Signing in…'}</span>
                </>
              ) : (
                <>
                  <span>{registering ? 'Create account' : 'Sign in'}</span>
                  <Icons.ArrowRight size={15} />
                </>
              )}
            </motion.button>
          </form>

          <div className="auth-trust">
            <Icons.Shield size={16} />
            <span>
              The agent scans locally and uploads redacted source context by default.{' '}
              <code>.env</code> values are excluded; use <code>--no-context-upload</code>{' '}
              to keep source local.
            </span>
          </div>
        </motion.div>

        <div className="auth-panel-foot">
          By continuing, you agree to use SkyGuard only with projects you own or are
          authorized to inspect.
        </div>
      </section>
    </main>
  );
}
