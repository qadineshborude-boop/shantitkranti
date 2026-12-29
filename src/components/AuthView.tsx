import React, { useState } from 'react';
import { Loader2, Shield } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabaseConfig';
import { signInWithEmail, signUpWithEmail } from '../services/storeService';
import type { Profile } from '../types/store';

interface AuthViewProps {
  onSuccess: (profile: Profile) => void;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onSuccess, onToast }) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signup');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+91 ');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const configured = isSupabaseConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const profile =
        mode === 'signup'
          ? await signUpWithEmail({ fullName, email, phone, password })
          : await signInWithEmail(email, password);
      onToast(
        'success',
        mode === 'signup'
          ? `Welcome, ${profile.full_name || profile.email}!`
          : `Signed in as ${profile.full_name || profile.email}.`
      );
      onSuccess(profile);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setError(msg);
      onToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 lg:py-16">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex justify-center mb-5">
          <img
            src="/assets/shantit-kranti-logo.png"
            alt="Shantit Kranti — Peacefully Unhinged"
            className="h-12 w-auto object-contain"
          />
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1 mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError('');
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
              mode === 'signup' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError('');
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
              mode === 'signin' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
            }`}
          >
            Sign In
          </button>
        </div>

        <h1 className="text-2xl font-bold text-zinc-900 font-display">
          {mode === 'signup' ? 'Create Account' : 'Welcome Back'}
        </h1>
        <p className="mt-1.5 text-sm text-zinc-600">
          {mode === 'signup'
            ? 'Sign up to save your delivery address and track custom orders.'
            : 'Sign in to view your orders and saved delivery profile.'}
        </p>

        {!configured && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 leading-relaxed">
            Running in local preview until you paste your Supabase URL and Anon Key in{' '}
            <code className="font-mono font-semibold">src/lib/supabaseConfig.ts</code>.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'signup' && (
            <>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name *</label>
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Dinesh Borude"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Mobile Number (+91)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98220 12345"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Email Address *</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">Password *</label>
            <input
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 min-h-[48px]"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'signup' ? 'Create Account & Continue' : 'Sign In'}
          </button>
        </form>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
          <Shield className="w-3.5 h-3.5" />
          Powered by Supabase Auth & Row Level Security
        </p>
      </div>
    </div>
  );
};
