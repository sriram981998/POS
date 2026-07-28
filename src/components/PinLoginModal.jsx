import React, { useState } from 'react';
import { useStore } from '../store';
import { Lock, ShieldCheck } from 'lucide-react';

const users = [
  { label: 'Admin', value: 'Admin' },
  { label: 'Cashier', value: 'Cashier' },
];

export default function LoginModal() {
  const { login } = useStore();
  const [username, setUsername] = useState('Admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await login({ username, password });
      setError('');
    } catch (err) {
      setError(err?.message || 'Invalid login. Please try again.');
      setPassword('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-[2rem] border border-white/10 bg-slate-900/95 p-8 text-white shadow-2xl shadow-slate-950/40">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-indigo-600/20 text-indigo-300">
            <Lock size={32} />
          </div>
          <h1 className="text-3xl font-bold">Shop POS Login</h1>
          <p className="mt-2 text-sm text-slate-300">Choose your role and enter your password to continue.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="rounded-3xl bg-slate-800/90 p-4 ring-1 ring-white/10">
            <label className="mb-2 block text-sm font-medium text-slate-300">User role</label>
            <select
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-2xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-sm text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
            >
              {users.map((user) => (
                <option key={user.value} value={user.value} className="bg-slate-900 text-white">
                  {user.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-3xl bg-slate-800/90 p-4 ring-1 ring-white/10">
            <label className="mb-2 block text-sm font-medium text-slate-300">Password</label>
            <input
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••"
              maxLength={32}
              className="w-full rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-center text-2xl tracking-[0.4em] text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/30"
            />
          </div>

          {error && <p className="text-center text-sm text-rose-300">{error}</p>}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-3xl bg-indigo-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-400"
          >
            <ShieldCheck size={18} />
            Login securely
          </button>
        </form>

        <div className="mt-6 rounded-3xl bg-white/5 p-4 text-sm text-slate-300 ring-1 ring-white/10">
          <p className="font-medium text-slate-100">Default credentials</p>
          <p className="mt-2">Admin: <span className="font-semibold text-white">1234</span></p>
          <p>Cashier: <span className="font-semibold text-white">5678</span></p>
        </div>
      </div>
    </div>
  );
}
