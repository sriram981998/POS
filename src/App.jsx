import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import {
  Box, CssBaseline, AppBar, Toolbar, Typography, Drawer, List,
  ListItemButton, ListItemIcon, ListItemText, Divider, Avatar, Button, Tooltip, Badge, IconButton
} from '@mui/material';
import { ThemeProvider, createTheme, alpha } from '@mui/material/styles';
import themeOptions from './theme';
import {
  Dashboard, Inventory2, LocalOffer, BarChart,
  Settings as SettingsIcon, Logout, Shield
} from '@mui/icons-material';
import { useStore } from './store';
import logoImage from './assets/logo.png';

import Billing from './pages/Billing';
import Inventory from './pages/Inventory';
import Pricing from './pages/Pricing';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import LoginModal from './components/PinLoginModal';
import ThemeToggle from './components/ThemeToggle';

const DRAWER_WIDTH = 260;

// ---- Brand colours (from logo) ----
const BRAND_ORANGE = '#C8601A';
const BRAND_DARK = '#4B1E0B';

function Sidebar({ muiMode }) {
  const location = useLocation();
  const { logout, currentUser } = useStore();
  const isDark = muiMode === 'dark';

  const baseItems = [
    { path: '/', name: 'Billing', icon: Dashboard, label: 'POS & Checkout' },
    { path: '/inventory', name: 'Inventory', icon: Inventory2, label: 'Products & Stock' },
  ];
  const adminItems = [
    { path: '/pricing', name: 'Pricing', icon: LocalOffer, label: 'Discounts' },
    { path: '/reports', name: 'Reports', icon: BarChart, label: 'Analytics' },
    { path: '/settings', name: 'Settings', icon: SettingsIcon, label: 'Configuration' },
  ];
  const navItems = currentUser?.role === 'Admin' ? [...baseItems, ...adminItems] : baseItems;

  const sidebarBg = isDark ? '#0f1724' : '#FFFFFF';
  const activeColor = BRAND_ORANGE;

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: DRAWER_WIDTH,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: DRAWER_WIDTH,
          boxSizing: 'border-box',
          background: sidebarBg,
          borderRight: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      {/* Brand Header */}
      <Box sx={{
        px: 2.5, py: 2.5,
        background: isDark
          ? `linear-gradient(135deg, #1a0e04 0%, #2d1507 100%)`
          : `linear-gradient(135deg, ${BRAND_DARK} 0%, ${BRAND_ORANGE} 100%)`,
        display: 'flex', alignItems: 'center', gap: 1.5,
      }}>
        {/* Logo Image */}
        <img 
          src={logoImage}
          alt="Sri Ambica Collections Logo"
          style={{
            maxHeight: '56px',
            maxWidth: '56px',
            objectFit: 'contain',
            flexShrink: 0,
          }}
        />
      </Box>

      {/* Store info strip */}
      <Box sx={{ px: 2.5, py: 1, bgcolor: isDark ? '#1a0a02' : alpha(BRAND_ORANGE, 0.08), borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}` }}>
        <Typography variant="caption" sx={{ color: isDark ? 'rgba(255,255,255,0.5)' : BRAND_DARK, display: 'block', lineHeight: 1.4 }}>
          B.H Road, Tarikere — 577228
        </Typography>
        <Typography variant="caption" sx={{ color: isDark ? 'rgba(255,255,255,0.4)' : 'text.secondary', fontSize: '0.65rem' }}>
          Mob: 6360619601
        </Typography>
      </Box>

      {/* Nav items */}
      <List sx={{ px: 1.5, py: 1.5, flex: 1 }}>
        <Typography variant="overline" sx={{ px: 1, pb: 0.5, display: 'block', color: 'text.secondary', fontSize: '0.6rem', letterSpacing: 1 }}>
          Menu
        </Typography>
        {navItems.map(item => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <ListItemButton
              key={item.path}
              component={Link}
              to={item.path}
              selected={isActive}
              sx={{
                mb: 0.5, borderRadius: 2, px: 1.5,
                color: isActive ? '#fff' : 'text.primary',
                background: isActive
                  ? `linear-gradient(135deg, ${BRAND_ORANGE} 0%, ${BRAND_DARK} 100%)`
                  : 'transparent',
                boxShadow: isActive ? `0 4px 14px ${alpha(BRAND_ORANGE, 0.4)}` : 'none',
                '&:hover': {
                  background: isActive
                    ? `linear-gradient(135deg, ${BRAND_ORANGE} 0%, ${BRAND_DARK} 100%)`
                    : isDark ? 'rgba(255,255,255,0.05)' : alpha(BRAND_ORANGE, 0.08),
                },
                '&.Mui-selected': { background: `linear-gradient(135deg, ${BRAND_ORANGE} 0%, ${BRAND_DARK} 100%)` },
                transition: 'all 0.2s',
              }}
            >
              <ListItemIcon sx={{ color: isActive ? '#fff' : BRAND_ORANGE, minWidth: 38 }}>
                <Icon fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary={item.name}
                secondary={item.label}
                primaryTypographyProps={{ fontWeight: isActive ? 700 : 500, fontSize: '0.875rem' }}
                secondaryTypographyProps={{ fontSize: '0.65rem', color: isActive ? 'rgba(255,255,255,0.7)' : 'text.secondary' }}
              />
            </ListItemButton>
          );
        })}
      </List>

      {/* User + Logout */}
      <Box sx={{ p: 2, borderTop: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
          <Avatar sx={{ bgcolor: BRAND_ORANGE, width: 36, height: 36, fontSize: '0.9rem', fontWeight: 700 }}>
            {currentUser?.name?.charAt(0) || 'U'}
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" fontWeight={600} noWrap>{currentUser?.name || 'Guest'}</Typography>
            <Typography variant="caption" color="text.secondary">{currentUser?.role || 'User'}</Typography>
          </Box>
          <Tooltip title="Sign Out">
            <IconButton size="small" onClick={logout} sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}>
              <Logout fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
    </Drawer>
  );
}

function MainLayout({ children, muiMode }) {
  const [time, setTime] = React.useState(new Date());
  const location = useLocation();

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const pageNames = {
    '/': 'Billing & Checkout',
    '/inventory': 'Inventory Management',
    '/pricing': 'Pricing & Discounts',
    '/reports': 'Reports & Analytics',
    '/settings': 'Settings',
  };

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <CssBaseline />
      <Sidebar muiMode={muiMode} />
      <Box component="main" sx={{ flexGrow: 1, bgcolor: 'background.default', color: 'text.primary', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <AppBar
          position="sticky"
          elevation={0}
          sx={theme => ({
            bgcolor: theme.palette.background.paper,
            borderBottom: `1px solid ${theme.palette.divider}`,
            color: theme.palette.text.primary,
          })}
        >
          <Toolbar sx={{ justifyContent: 'space-between', minHeight: 56 }}>
            <Box>
              <Typography variant="h6" fontWeight={700} sx={{ lineHeight: 1.2 }}>
                {pageNames[location.pathname] || 'POS'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Sri Ambica Collections — B.H Road, Tarikere
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', md: 'block' } }}>
                {time.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                {' • '}
                {time.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
              </Typography>
              <ThemeToggle />
            </Box>
          </Toolbar>
        </AppBar>
        <Box sx={{ flex: 1, p: 3 }}>{children}</Box>
      </Box>
    </Box>
  );
}

function UnauthorizedView() {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 'calc(100vh - 64px)', px: 3 }}>
      <Box sx={theme => ({ borderRadius: 4, border: `1px solid ${theme.palette.divider}`, bgcolor: 'background.paper', p: 6, textAlign: 'center', maxWidth: 420, boxShadow: '0 10px 40px rgba(0,0,0,0.08)' })}>
        <Box sx={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 72, height: 72, borderRadius: '50%', bgcolor: 'error.light', color: 'error.dark', mb: 3 }}>
          <Shield sx={{ fontSize: 32 }} />
        </Box>
        <Typography variant="h5" fontWeight={700} mb={1}>Access Restricted</Typography>
        <Typography variant="body2" color="text.secondary">
          This section is only available to Admin users. Please return to Billing or contact an administrator.
        </Typography>
      </Box>
    </Box>
  );
}

export default function App() {
  const { currentUser, loadSettings } = useStore();
  const [muiMode, setMuiMode] = useState(() => {
    try {
      const saved = localStorage.getItem('theme');
      if (saved) return saved;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch { return 'light'; }
  });

  useEffect(() => { loadSettings(); }, [loadSettings]);

  useEffect(() => {
    const handler = (e) => setMuiMode(e.detail || localStorage.getItem('theme') || 'light');
    window.addEventListener('app-theme-changed', handler);
    return () => window.removeEventListener('app-theme-changed', handler);
  }, []);

  const muiTheme = createTheme(muiMode === 'dark' ? themeOptions.darkThemeOptions : themeOptions.lightThemeOptions);

  if (!currentUser) return <LoginModal />;

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <Router>
        <MainLayout muiMode={muiMode}>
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
    </ThemeProvider>
  );
}
