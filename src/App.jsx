import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Box, CssBaseline, AppBar, Toolbar, Typography, Drawer, List, ListItemButton, ListItemIcon, ListItemText, Divider, Avatar, Button, Paper } from '@mui/material';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import themeOptions from './theme';
import { Dashboard, Inventory2, LocalOffer, BarChart, Settings as SettingsIcon, Logout, Shield } from '@mui/icons-material';
import { useStore } from './store';

import Billing from './pages/Billing';
import Inventory from './pages/Inventory';
import Pricing from './pages/Pricing';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import LoginModal from './components/PinLoginModal';
import ThemeToggle from './components/ThemeToggle';

const drawerWidth = 280;

function Sidebar() {
  const location = useLocation();
  const { logout, currentUser } = useStore();

  const baseItems = [
    { path: '/', name: 'Billing', icon: Dashboard },
    { path: '/inventory', name: 'Inventory', icon: Inventory2 },
  ];

  const adminItems = [
    { path: '/pricing', name: 'Pricing', icon: LocalOffer },
    { path: '/reports', name: 'Reports', icon: BarChart },
    { path: '/settings', name: 'Settings', icon: SettingsIcon },
  ];

  const navItems = currentUser?.role === 'Admin' ? [...baseItems, ...adminItems] : baseItems;

  return (
    <Drawer
      variant="permanent"
      sx={(theme) => ({
        width: drawerWidth,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: drawerWidth,
          boxSizing: 'border-box',
          backgroundColor: theme.palette.mode === 'dark' ? '#071029' : theme.palette.background.paper,
          color: theme.palette.mode === 'dark' ? '#fff' : theme.palette.text.primary,
          borderRight: `1px solid ${theme.palette.divider}`,
        },
      })}
    >
      <Toolbar sx={{ px: 3, py: 2 }}>
        <Box>
          <Typography variant="h6" sx={{ color: theme => theme.palette.mode === 'dark' ? '#fff' : 'text.primary', fontWeight: 700 }}>
            Clothes Shop
          </Typography>
          <Typography variant="body2" sx={{ color: theme => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.7)' : 'text.secondary' }}>
            POS Dashboard
          </Typography>
        </Box>
      </Toolbar>
      <Divider sx={{ borderColor: theme => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.12)' : 'divider' }} />
      <List sx={{ px: 1, py: 1 }}>
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          const ItemIcon = item.icon;
          return (
            <ListItemButton
              key={item.path}
              component={Link}
              to={item.path}
              selected={isActive}
              sx={(theme) => ({
                mb: 1,
                borderRadius: 2,
                color: theme.palette.mode === 'dark' ? '#fff' : 'text.primary',
                '&.Mui-selected': {
                  backgroundColor: theme.palette.action.selected,
                },
              })}
            >
              <ListItemIcon sx={{ color: theme => theme.palette.mode === 'dark' ? '#fff' : 'text.primary' }}>
                <ItemIcon />
              </ListItemIcon>
              <ListItemText primary={item.name} />
            </ListItemButton>
          );
        })}
      </List>
      <Box sx={{ flexGrow: 1 }} />
      <Box sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <Avatar sx={{ bgcolor: theme => theme.palette.mode === 'dark' ? '#6366f1' : 'primary.main' }}>{currentUser?.name?.charAt(0) || 'U'}</Avatar>
          <Box>
            <Typography variant="body2" sx={{ color: theme => theme.palette.mode === 'dark' ? '#fff' : 'text.primary', fontWeight: 600 }}>
              {currentUser?.name || 'Guest'}
            </Typography>
            <Typography variant="caption" sx={{ color: theme => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.7)' : 'text.secondary' }}>
              {currentUser?.role || 'User'}
            </Typography>
          </Box>
        </Box>
        <Button
          variant="contained"
          fullWidth
          startIcon={<Logout />}
          onClick={logout}
          sx={(theme) => ({
            textTransform: 'none',
            bgcolor: theme.palette.mode === 'dark' ? '#fff' : 'grey.200',
            color: theme.palette.mode === 'dark' ? '#0f172a' : 'text.primary',
            '&:hover': { bgcolor: theme.palette.mode === 'dark' ? '#f8fafc' : 'grey.300' },
            boxShadow: 'none',
          })}
        >
          Sign Out
        </Button>
      </Box>
    </Drawer>
  );
}

function MainLayout({ children }) {
  const [time, setTime] = React.useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <CssBaseline />
      <Sidebar />
      <Box component="main" sx={{ flexGrow: 1, bgcolor: 'background.default', color: 'text.primary', minHeight: '100vh' }}>
        <AppBar
          position="fixed"
          elevation={0}
          sx={(theme) => ({
            width: `calc(100% - ${drawerWidth}px)`,
            ml: `${drawerWidth}px`,
            backgroundColor: theme.palette.background.paper,
            borderBottom: `1px solid ${theme.palette.divider}`,
            color: theme.palette.text.primary,
          })}
        >
          <Toolbar sx={{ justifyContent: 'space-between' }}>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                Point of Sale
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Quick billing, inventory, and store management.
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {time.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} •{' '}
                {time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
              </Typography>
              <ThemeToggle />
            </Box>
          </Toolbar>
        </AppBar>
        <Toolbar />
        <Box sx={{ p: 4 }}>{children}</Box>
      </Box>
    </Box>
  );
}

function UnauthorizedView() {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 'calc(100vh - 64px)', px: 3 }}>
      <Box sx={(theme) => ({ borderRadius: 4, border: `1px solid ${theme.palette.divider}`, bgcolor: 'background.paper', p: 6, textAlign: 'center', boxShadow: '0 10px 30px rgba(15, 23, 42, 0.08)' })}>
        <Box sx={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 72, height: 72, borderRadius: '50%', bgcolor: 'error.light', color: 'error.dark', mb: 3 }}>
          <Shield sx={{ fontSize: 32 }} />
        </Box>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
          Access Restricted
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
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
      const saved = localStorage.getItem('theme')
      if (saved) return saved
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    } catch (e) {
      return 'light'
    }
  })

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    const handler = (e) => setMuiMode(e.detail || localStorage.getItem('theme') || 'light')
    window.addEventListener('app-theme-changed', handler)
    return () => window.removeEventListener('app-theme-changed', handler)
  }, [])

  const muiTheme = createTheme(muiMode === 'dark' ? themeOptions.darkThemeOptions : themeOptions.lightThemeOptions)

  if (!currentUser) {
    return <LoginModal />;
  }

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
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
    </ThemeProvider>
  );
}
