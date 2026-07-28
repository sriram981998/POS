import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Package, Tag, BarChart3, Settings as SettingsIcon, LogOut, ShieldCheck, CircleSlash } from 'lucide-react';
import { useStore } from './store';

import Billing from './pages/Billing';
import Inventory from './pages/Inventory';
import Pricing from './pages/Pricing';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import LoginModal from './components/PinLoginModal';
import ThemeToggle from './components/ThemeToggle';

function Sidebar() {
  const location = useLocation();
  const { logout, currentUser } = useStore();

  const baseItems = [
    { path: '/', name: 'Billing', icon: LayoutDashboard },
    { path: '/inventory', name: 'Inventory', icon: Package },
  ];

  const adminItems = [
    { path: '/pricing', name: 'Pricing', icon: Tag },
    { path: '/reports', name: 'Reports', icon: BarChart3 },
    { path: '/settings', name: 'Settings', icon: SettingsIcon },
  ];

  const navItems = currentUser?.role === 'Admin' ? [...baseItems, ...adminItems] : baseItems;

  return (
    <div className="flex h-screen w-72 flex-col bg-gradient-to-b from-slate-900 via-indigo-900 to-indigo-700 text-white shadow-xl">
      <div className="flex h-20 items-center justify-center border-b border-white/10 px-6">
        <div>
          <div className="mb-2 text-sm uppercase tracking-[0.3em] text-indigo-200">Shop POS</div>
          <h1 className="text-2xl font-semibold text-white">Point of Sale</h1>
        </div>
      </div>
      <nav className="flex-1 space-y-2 px-4 py-6">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition-all ${
                isActive
                  ? 'bg-white/15 text-white shadow-inner ring-1 ring-white/20'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <item.icon className="h-5 w-5" />
              {item.name}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-5">
        <div className="mb-4 rounded-3xl bg-white/10 px-4 py-4">
          <p className="text-xs uppercase tracking-[0.24em] text-slate-300">Signed in as</p>
          <p className="mt-2 text-base font-semibold text-white">{currentUser?.name || 'Guest'}</p>
          <p className="text-sm text-slate-300">{currentUser?.role || 'User'}</p>
        </div>
        <button
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-3xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}

function MainLayout({ children }) {
  const [time, setTime] = React.useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 font-sans">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white/90 px-8 shadow-sm backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div>
            <h2 className="text-2xl font-semibold text-slate-900">Point of Sale</h2>
            <p className="text-sm text-slate-500">Quick billing, inventory, and store management.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm font-medium text-slate-500 dark:text-slate-300">
              {time.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              {' • '}
              {time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
            </div>
            <ThemeToggle />
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-8">{children}</main>
      </div>
    </div>
  );
}

function UnauthorizedView() {
  return (
    <div className="mx-auto flex h-full max-w-3xl items-center justify-center">
      <div className="rounded-3xl border border-rose-200 bg-white p-10 shadow-lg">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 text-rose-600">
          <CircleSlash size={32} />
        </div>
        <h3 className="text-2xl font-semibold text-slate-900">Access Restricted</h3>
        <p className="mt-2 text-sm text-slate-600">This section is only available to Admin users. Please return to Billing or contact an administrator.</p>
      </div>
    </div>
  )
}

export default function App() {
  const { currentUser, loadSettings } = useStore();

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  if (!currentUser) {
    return <LoginModal />;
  }

  return (
    <Router>
      <MainLayout>
        <Routes>
          <Route path="/" element={<Billing />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/pricing" element={currentUser.role === 'Admin' ? <Pricing /> : <UnauthorizedView />} />
          <Route path="/reports" element={currentUser.role === 'Admin' ? <Reports /> : <UnauthorizedView />} />
          <Route path="/settings" element={currentUser.role === 'Admin' ? <Settings /> : <UnauthorizedView />} />
          <Route path="*" element={<Billing />} />
        </Routes>
      </MainLayout>
    </Router>
  );
}
