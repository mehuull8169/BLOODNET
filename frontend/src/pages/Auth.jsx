import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

// --- Icons ---
const HeartIcon = ({ className = 'w-10 h-10' }) => (
  <svg className={`${className} fill-current`} viewBox="0 0 24 24">
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
);

const MailIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
  </svg>
);

const LockIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
  </svg>
);

const UserIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
  </svg>
);

const ShieldIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
  </svg>
);

const KeyIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
  </svg>
);

const SpinnerIcon = () => (
  <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);

// --- Input with icon ---
function InputField({ icon, label, ...props }) {
  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">{label}</label>}
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 dark:text-gray-500">
          {icon}
        </div>
        <input
          {...props}
          className="input-field pl-11"
        />
      </div>
    </div>
  );
}

export default function Auth() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [formData, setFormData] = useState({
    name: '', email: '', password: '', newPassword: '', otp: '', role: 'citizen', bloodBankId: '',
  });
  const [hospitals, setHospitals] = useState([]);
  const [useTwoFactor, setUseTwoFactor] = useState(true);
  const [needsEmailVerify, setNeedsEmailVerify] = useState(false);
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/auth/hospitals').then(setHospitals).catch(() => {});
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setNotice({ type: '', text: '' });
  };

  const switchMode = (nextMode, infoText = '') => {
    setMode(nextMode);
    setNeedsEmailVerify(false);
    setFormData((prev) => ({ ...prev, otp: '' }));
    setNotice(infoText ? { type: 'success', text: infoText } : { type: '', text: '' });
  };

  const fillDemoAccount = (demoEmail) => {
    setFormData((prev) => ({
      ...prev,
      email: demoEmail,
      password: 'demo123',
      otp: '',
      bloodBankId: demoEmail === 'bank@demo.com' ? prev.bloodBankId : '',
    }));
    setUseTwoFactor(false);
    setNeedsEmailVerify(false);
    setNotice({
      type: 'success',
      text: `Loaded demo credentials for ${demoEmail} (Direct Sign In enabled; if using 2FA, demo OTP is 123456).`,
    });
  };

  const completeLogin = (res) => {
    localStorage.setItem('token', res.access_token);
    localStorage.setItem('user', JSON.stringify({
      id: res.user_id,
      name: res.name,
      email: res.email,
      role: res.role,
      blood_bank_id: res.blood_bank_id || null,
      blood_bank_name: res.blood_bank_name || null,
    }));
    navigate(res.role === 'blood_bank' ? '/stock' : '/search');
  };

  const handleResendVerification = async () => {
    setLoading(true);
    setNeedsEmailVerify(false);
    setNotice({ type: '', text: '' });
    try {
      const otpRes = await api.post('/auth/send-verification-otp', { email: formData.email });
      setMode('verify_email');
      setNotice({ type: 'success', text: otpRes.message || 'Verification OTP sent to your email.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to send verification OTP.' });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });
    setNeedsEmailVerify(false);
    setLoading(true);

    try {
      if (mode === 'register') {
        await api.post('/auth/register', { name: formData.name, email: formData.email, password: formData.password, role: formData.role });
        await api.post('/auth/send-verification-otp', { email: formData.email });
        setMode('verify_email');
        setNotice({ type: 'success', text: 'Account created! Enter the 6-digit OTP sent to your email.' });
      } else if (mode === 'verify_email') {
        await api.post('/auth/verify-email', { email: formData.email, otp: formData.otp });
        switchMode('login', '✓ Email verified successfully! You can now sign in.');
      } else if (mode === 'login') {
        const selectedBankId = formData.bloodBankId ? parseInt(formData.bloodBankId, 10) : null;
        if (useTwoFactor) {
          const otpRes = await api.post('/auth/login/request-otp', {
            email: formData.email,
            password: formData.password,
            blood_bank_id: selectedBankId,
          });
          setMode('login_otp');
          setNotice({ type: 'success', text: otpRes.message || 'Enter the 6-digit OTP sent to your email.' });
        } else {
          completeLogin(await api.post('/auth/login', {
            email: formData.email,
            password: formData.password,
            blood_bank_id: selectedBankId,
          }));
        }
      } else if (mode === 'login_otp') {
        const selectedBankId = formData.bloodBankId ? parseInt(formData.bloodBankId, 10) : null;
        completeLogin(await api.post('/auth/login/verify-otp', {
          email: formData.email,
          otp: formData.otp,
          blood_bank_id: selectedBankId,
        }));
      } else if (mode === 'forgot') {
        const otpRes = await api.post('/auth/forgot-password', { email: formData.email });
        setMode('reset');
        setNotice({ type: 'success', text: otpRes.message || 'Password reset OTP sent to your email.' });
      } else if (mode === 'reset') {
        const res = await api.post('/auth/reset-password', { email: formData.email, otp: formData.otp, new_password: formData.newPassword });
        switchMode('login', res.message || '✓ Password reset successful! Please sign in.');
      }
    } catch (err) {
      const msg = err.message || 'Authentication failed.';
      if (msg.toLowerCase().includes('not verified')) setNeedsEmailVerify(true);
      setNotice({ type: 'error', text: msg });
    } finally {
      setLoading(false);
    }
  };

  const modeConfig = {
    login:        { title: 'Welcome Back',             subtitle: 'Sign in to access the emergency network',    icon: <LockIcon /> },
    login_otp:    { title: 'Two-Factor Verification',  subtitle: 'Enter the code sent to your email',          icon: <ShieldIcon /> },
    register:     { title: 'Create Account',           subtitle: 'Join the blood & emergency network',         icon: <UserIcon /> },
    verify_email: { title: 'Verify Your Email',        subtitle: 'Enter the code sent to your inbox',          icon: <MailIcon /> },
    forgot:       { title: 'Forgot Password',          subtitle: 'We\'ll send a reset code to your email',     icon: <KeyIcon /> },
    reset:        { title: 'Reset Password',           subtitle: 'Enter the code and your new password',       icon: <KeyIcon /> },
  };

  const { title, subtitle, icon } = modeConfig[mode];

  return (
    <div className="min-h-[90vh] flex items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Background decorations */}
      <div className="absolute inset-0 bg-auth-pattern opacity-50 dark:opacity-20" />
      <div className="absolute top-20 -left-32 w-96 h-96 bg-primary-500/10 dark:bg-primary-500/5 rounded-full blur-3xl animate-pulse-slow" />
      <div className="absolute bottom-20 -right-32 w-96 h-96 bg-primary-500/10 dark:bg-primary-500/5 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: '1.5s' }} />

      <div className="max-w-md w-full relative z-10 animate-slide-up">
        {/* Card */}
        <div className="glass-card rounded-2xl p-8 sm:p-10">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 text-white mb-4 shadow-glow dark:shadow-glow-dark animate-float">
              <HeartIcon className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-extrabold text-gray-900 dark:text-white">{title}</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1.5">{subtitle}</p>
          </div>

          {/* Notice banner */}
          {notice.text && (
            <div className={`mb-6 p-4 rounded-xl text-sm animate-fade-in flex items-start space-x-3 ${
              notice.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20'
                : 'bg-red-50 text-red-800 border border-red-200 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20'
            }`}>
              <span className="flex-shrink-0 mt-0.5">
                {notice.type === 'success' ? (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                ) : (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                )}
              </span>
              <div className="flex-1">
                <div>{notice.text}</div>
                {needsEmailVerify && (
                  <button onClick={handleResendVerification} className="mt-2 text-xs font-bold underline hover:no-underline">
                    Send Verification OTP to {formData.email}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === 'register' && (
              <InputField icon={<UserIcon />} label="Full Name" type="text" name="name" required value={formData.name} onChange={handleChange} placeholder="Enter your full name" />
            )}

            {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
              <InputField icon={<MailIcon />} label="Email Address" type="email" name="email" required value={formData.email} onChange={handleChange} placeholder="you@example.com" />
            )}

            {(mode === 'login' || mode === 'register') && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">Password</label>
                  {mode === 'login' && (
                    <button type="button" onClick={() => switchMode('forgot')} className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline">
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 dark:text-gray-500">
                    <LockIcon />
                  </div>
                  <input type="password" name="password" required minLength={6} value={formData.password} onChange={handleChange} placeholder="Minimum 6 characters" className="input-field pl-11" />
                </div>
              </div>
            )}

            {mode === 'login' && hospitals.length > 0 && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                  Hospital / Blood Bank (For Officers)
                </label>
                <select
                  name="bloodBankId"
                  value={formData.bloodBankId}
                  onChange={handleChange}
                  className="input-field text-sm"
                >
                  <option value="">Auto-detect assigned hospital (or Citizen / Admin)</option>
                  {hospitals.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.city})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {mode === 'login' && (
              <label className="flex items-center space-x-2.5 cursor-pointer select-none group">
                <input
                  type="checkbox" checked={useTwoFactor} onChange={(e) => setUseTwoFactor(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500 dark:border-white/20 dark:bg-white/5 transition"
                />
                <span className="text-xs text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-200 transition">
                  Require 2-Step Email OTP Verification
                </span>
              </label>
            )}

            {(mode === 'login_otp' || mode === 'verify_email' || mode === 'reset') && (
              <div className="space-y-1.5">
                <InputField
                  icon={<ShieldIcon />}
                  label={`6-Digit OTP (sent to ${formData.email})`}
                  type="text" name="otp" required maxLength={6} pattern="\d{6}"
                  value={formData.otp} onChange={handleChange}
                  placeholder="000000"
                  style={{ letterSpacing: '0.3em', textAlign: 'center', fontFamily: 'monospace', fontSize: '1.1rem' }}
                />
                {formData.email.toLowerCase().endsWith('@demo.com') && (
                  <p className="text-[11px] text-center font-semibold text-emerald-600 dark:text-emerald-400">
                    Demo domain detected — use OTP <span className="font-mono font-bold">123456</span>
                  </p>
                )}
              </div>
            )}

            {mode === 'reset' && (
              <InputField icon={<KeyIcon />} label="New Password" type="password" name="newPassword" required minLength={6} value={formData.newPassword} onChange={handleChange} placeholder="Minimum 6 characters" />
            )}

            {mode === 'register' && (
              <div className="p-3 rounded-xl text-xs bg-gray-50 border border-gray-200 dark:bg-white/5 dark:border-white/10">
                <span className="font-bold text-gray-800 dark:text-gray-200">Account Type:</span>
                <span className="text-gray-600 dark:text-gray-400"> Citizen (Blood Seeker & Donor)</span>
                <div className="text-[11px] text-gray-500 dark:text-gray-500 mt-1">
                  Hospital and Blood Bank officer portals are provisioned via administrative verification.
                </div>
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary flex items-center justify-center space-x-2">
              {loading ? (
                <><SpinnerIcon /><span>Processing...</span></>
              ) : (
                <span>
                  {mode === 'register' ? 'Register & Send OTP'
                    : mode === 'verify_email' ? 'Verify Email'
                    : mode === 'login_otp' ? 'Verify OTP & Sign In'
                    : mode === 'forgot' ? 'Send Reset OTP'
                    : mode === 'reset' ? 'Reset Password'
                    : useTwoFactor ? 'Continue with OTP' : 'Sign In'}
                </span>
              )}
            </button>
          </form>

          {/* Quick Demo Fill Buttons for Presentation */}
          {mode === 'login' && (
            <div className="mt-5 p-3.5 rounded-xl bg-gray-50 dark:bg-white/[0.03] border border-gray-200/80 dark:border-white/10 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 text-center">
                Quick Demo Fill (Password: demo123)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemoAccount('citizen@demo.com')}
                  className="px-2.5 py-2 rounded-lg text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/20 transition"
                >
                  Citizen
                </button>
                <button
                  type="button"
                  onClick={() => fillDemoAccount('bank@demo.com')}
                  className="px-2.5 py-2 rounded-lg text-xs font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-500/10 dark:hover:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/20 transition"
                >
                  Blood Bank
                </button>
                <button
                  type="button"
                  onClick={() => fillDemoAccount('admin@demo.com')}
                  className="px-2.5 py-2 rounded-lg text-xs font-bold bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 dark:bg-purple-500/10 dark:hover:bg-purple-500/20 dark:text-purple-300 dark:border-purple-500/20 transition"
                >
                  Admin
                </button>
              </div>
            </div>
          )}

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200 dark:border-white/10"></div></div>
          </div>

          {/* Footer links */}
          <div className="text-center text-sm text-gray-600 dark:text-gray-400">
            {mode === 'login' && (
              <span>Don't have an account?{' '}
                <button type="button" onClick={() => switchMode('register')} className="font-semibold text-primary-600 dark:text-primary-400 hover:underline">Register as Citizen</button>
              </span>
            )}
            {mode === 'register' && (
              <span>Already have an account?{' '}
                <button type="button" onClick={() => switchMode('login')} className="font-semibold text-primary-600 dark:text-primary-400 hover:underline">Sign In</button>
              </span>
            )}
            {(mode === 'login_otp' || mode === 'verify_email' || mode === 'forgot' || mode === 'reset') && (
              <button type="button" onClick={() => switchMode('login')} className="font-semibold text-primary-600 dark:text-primary-400 hover:underline">
                ← Back to Sign In
              </button>
            )}
          </div>
        </div>

        {/* Footer branding */}
        <div className="mt-6 text-center text-xs text-gray-400 dark:text-gray-600">
          BloodNet Emergency Network — Saving Lives in Real-Time
        </div>
      </div>
    </div>
  );
}
