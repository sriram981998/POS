// Premium MUI Theme
const typography = {
  fontFamily: ['Outfit', 'Inter', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'].join(','),
  h1: { fontWeight: 700, fontSize: '2.5rem' },
  h2: { fontWeight: 700, fontSize: '2rem' },
  h3: { fontWeight: 600, fontSize: '1.5rem' },
  h4: { fontWeight: 600, fontSize: '1.25rem' },
  h5: { fontWeight: 600, fontSize: '1.125rem' },
  h6: { fontWeight: 600, fontSize: '1rem' },
  button: { textTransform: 'none', fontWeight: 600 },
};

const shape = { borderRadius: 12 };

const components = {
  MuiButton: {
    styleOverrides: {
      root: {
        borderRadius: 10,
        padding: '10px 24px',
        boxShadow: 'none',
        '&:hover': {
          boxShadow: '0px 4px 12px rgba(0,0,0,0.1)',
        },
      },
      containedPrimary: {
        background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
      },
    },
  },
  MuiCard: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 16,
        boxShadow: theme.palette.mode === 'dark' 
          ? '0 4px 20px rgba(0,0,0,0.4)' 
          : '0 4px 20px rgba(0,0,0,0.05)',
        backgroundImage: 'none',
      }),
    },
  },
  MuiPaper: {
    styleOverrides: {
      root: {
        backgroundImage: 'none',
      },
    },
  },
  MuiTextField: {
    styleOverrides: {
      root: {
        '& .MuiOutlinedInput-root': {
          borderRadius: 10,
        },
      },
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: {
        borderBottom: '1px solid',
        borderColor: 'var(--TableCell-border)',
      },
      head: {
        fontWeight: 600,
      }
    }
  }
};

export const lightThemeOptions = {
  palette: {
    mode: 'light',
    primary: { main: '#4f46e5', light: '#818cf8', dark: '#3730a3', contrastText: '#ffffff' },
    secondary: { main: '#10b981', light: '#34d399', dark: '#059669', contrastText: '#ffffff' },
    background: { default: '#f8fafc', paper: '#ffffff' },
    text: { primary: '#0f172a', secondary: '#64748b' },
    divider: 'rgba(15, 23, 42, 0.08)',
    action: { selected: 'rgba(79, 70, 229, 0.08)', hover: 'rgba(15, 23, 42, 0.04)' },
  },
  typography,
  shape,
  components: {
    ...components,
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: 'rgba(15, 23, 42, 0.08)' }
      }
    }
  },
};

export const darkThemeOptions = {
  palette: {
    mode: 'dark',
    primary: { main: '#818cf8', light: '#a5b4fc', dark: '#4f46e5', contrastText: '#ffffff' },
    secondary: { main: '#34d399', light: '#6ee7b7', dark: '#10b981', contrastText: '#0f172a' },
    background: { default: '#020617', paper: '#0f172a' },
    text: { primary: '#f8fafc', secondary: '#94a3b8' },
    divider: 'rgba(255, 255, 255, 0.1)',
    action: { selected: 'rgba(129, 140, 248, 0.16)', hover: 'rgba(255, 255, 255, 0.05)' },
  },
  typography,
  shape,
  components: {
    ...components,
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: 'rgba(255, 255, 255, 0.1)' }
      }
    }
  },
};

export default { lightThemeOptions, darkThemeOptions };
