import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch, type AuthResponse } from '../lib/api';

type AuthMode = 'login' | 'register' | 'claim-admin' | 'forgot';

export function AuthPortal() {
  const { health, setSession, setRoute, refreshOverview } = useApp();
  const [mode, setMode] = useState<AuthMode>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Shared fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('Computer Science & Engineering');
  const [phone, setPhone] = useState('');
  const [rollOrEmployeeId, setRollOrEmployeeId] = useState('');
  const [hostelName, setHostelName] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [passcode, setPasscode] = useState('');

  // Password recovery
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetPreview, setResetPreview] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await apiFetch<AuthResponse>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setSession(res.token, res.user);
        setRoute('dashboard');
      } else if (mode === 'register') {
        const res = await apiFetch<AuthResponse>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name,
            email,
            password,
            department,
            phone,
            rollOrEmployeeId,
            hostelName,
            roomNumber,
          }),
        });
        setSession(res.token, res.user, res.verificationCodePreview);
        setRoute('dashboard');
      } else if (mode === 'claim-admin') {
        const res = await apiFetch<AuthResponse>('/api/auth/claim-admin', {
          method: 'POST',
          body: JSON.stringify({ name, email, password, passcode }),
        });
        await refreshOverview();
        setSession(res.token, res.user);
        setRoute('admin');
      } else if (mode === 'forgot') {
        if (resetStep === 'request') {
          const res = await apiFetch<{ message: string; resetTokenPreview?: string }>(
            '/api/auth/forgot-password',
            {
              method: 'POST',
              body: JSON.stringify({ email }),
            }
          );
          setSuccessMsg(res.message);
          if (res.resetTokenPreview) setResetPreview(res.resetTokenPreview);
          setResetStep('confirm');
        } else {
          await apiFetch('/api/auth/reset-password', {
            method: 'POST',
            body: JSON.stringify({ email, resetToken, newPassword }),
          });
          setSuccessMsg('Password updated successfully. You can now sign in.');
          setMode('login');
          setResetStep('request');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-10 sm:px-6 lg:px-8 dark:bg-[#070D19]">
      <div className="mx-auto max-w-xl">
        <button
          type="button"
          onClick={() => setRoute('home')}
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#0B192C] dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Campus Emergency Home
        </button>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              NIET Greater Noida · Role-Based Access Control
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0B192C] dark:text-white">
              {mode === 'login' && 'Sign In to Campus Emergency'}
              {mode === 'register' && 'Student Safety Account Registration'}
              {mode === 'claim-admin' && 'Initial Administrator Setup'}
              {mode === 'forgot' && 'Recover Account Password'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              {mode === 'login' &&
                'Students, faculty, security personnel, medical staff, hostel wardens, and administrators sign in here.'}
              {mode === 'register' &&
                'Self-registration provisions a standard Student account. Privileged roles are assigned only by Campus Administrators.'}
              {mode === 'claim-admin' &&
                'One-time setup to provision the primary NIET Campus Administrator account.'}
              {mode === 'forgot' &&
                'Generate a time-limited verification code to reset your account password.'}
            </p>
          </div>

          {/* Mode selector tabs */}
          <div className="mt-5 flex flex-wrap gap-1.5 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                mode === 'login'
                  ? 'bg-white text-[#0B192C] shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-[#0B192C] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                mode === 'register'
                  ? 'bg-white text-[#0B192C] shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-[#0B192C] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Student Sign Up
            </button>
            {health && !health.hasAdmin && (
              <button
                type="button"
                onClick={() => {
                  setMode('claim-admin');
                  setError(null);
                }}
                className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  mode === 'claim-admin'
                    ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-800 dark:text-blue-400'
                    : 'text-blue-600 hover:text-blue-800 dark:text-blue-400'
                }`}
              >
                Admin Setup
              </button>
            )}
          </div>

          {health && !health.hasAdmin && mode !== 'claim-admin' && (
            <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-slate-700 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-slate-300">
              No Campus Administrator has been provisioned yet. Use{' '}
              <button
                type="button"
                onClick={() => setMode('claim-admin')}
                className="font-semibold text-blue-700 underline dark:text-blue-400"
              >
                Initial Administrator Setup
              </button>{' '}
              to claim the primary Admin role and create Security, Medical, Warden, or Faculty accounts.
            </div>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p>{successMsg}</p>
                {resetPreview && (
                  <p className="mt-1 font-mono text-xs font-semibold">
                    Reset Code: {resetPreview}
                  </p>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {(mode === 'register' || mode === 'claim-admin') && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter full name"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Institutional Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@niet.co.in"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Roll Number / ID
                  </label>
                  <input
                    type="text"
                    required
                    value={rollOrEmployeeId}
                    onChange={(e) => setRollOrEmployeeId(e.target.value)}
                    placeholder="e.g. 2401330100123"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Mobile Number (SOS Contact)
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Department
                  </label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option>Computer Science & Engineering</option>
                    <option>Information Technology</option>
                    <option>Electronics & Communication</option>
                    <option>Mechanical Engineering</option>
                    <option>NIET Business School (MBA)</option>
                    <option>Pharmacy / Biotechnology</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Hostel Wing & Room (Optional)
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      value={hostelName}
                      onChange={(e) => setHostelName(e.target.value)}
                      placeholder="Wing"
                      className="w-1/2 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={roomNumber}
                      onChange={(e) => setRoomNumber(e.target.value)}
                      placeholder="Room"
                      className="w-1/2 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {mode === 'claim-admin' && health?.hasBootstrapPasscode && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Administrator Bootstrap Passcode
                </label>
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Configured ADMIN_BOOTSTRAP_PASSCODE"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            )}

            {mode !== 'forgot' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            )}

            {mode === 'forgot' && resetStep === 'confirm' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Reset Verification Code
                  </label>
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Enter 8-character reset code"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B192C] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#142B4A] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {mode === 'login' && <Lock className="h-4 w-4" />}
              {mode === 'register' && <UserPlus className="h-4 w-4" />}
              {mode === 'claim-admin' && <ShieldCheck className="h-4 w-4" />}
              {mode === 'forgot' && <KeyRound className="h-4 w-4" />}
              {loading
                ? 'Processing...'
                : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                ? 'Create Student Account'
                : mode === 'claim-admin'
                ? 'Provision Primary Admin'
                : resetStep === 'request'
                ? 'Generate Reset Code'
                : 'Reset Password'}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
            {mode !== 'forgot' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setError(null);
                  setSuccessMsg(null);
                }}
                className="font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Forgot password?
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setSuccessMsg(null);
                }}
                className="font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Return to Sign In
              </button>
            )}
            <span>Passwords hashed with scrypt · RBAC enforced</span>
          </div>
        </div>
      </div>
    </div>
  );
}
