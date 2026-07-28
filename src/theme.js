// Berry-like theme tokens for MUI (approximation of the free Berry template)
const common = {
  typography: {
    fontFamily: ['Inter', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'].join(','),
    h1: { fontWeight: 700 },
    h2: { fontWeight: 700 },
    h3: { fontWeight: 700 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 12,
        }
      }
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          textTransform: 'none'
        },
        containedPrimary: {
          boxShadow: 'none'
        }
      }
    }
  }
}

export const lightThemeOptions = {
  ...common,
  palette: {
    mode: 'light',
    primary: { main: '#6C5CE7', contrastText: '#fff' },
    secondary: { main: '#00B8D9' },
    background: { default: '#F3F6FB', paper: '#FFFFFF' },
    text: { primary: '#0F172A', secondary: '#6B7280' },
    divider: 'rgba(15,23,42,0.06)',
    action: { selected: 'rgba(108,92,231,0.12)' }
  }
}

export const darkThemeOptions = {
  ...common,
  palette: {
    mode: 'dark',
    primary: { main: '#8B7BFF', contrastText: '#0B1020' },
    secondary: { main: '#00B8D9' },
    background: { default: '#071029', paper: '#081226' },
    text: { primary: '#E6EEF8', secondary: '#98A2B3' },
    divider: 'rgba(255,255,255,0.06)',
    action: { selected: 'rgba(139,123,255,0.14)' }
  }
}

export default { lightThemeOptions, darkThemeOptions }
