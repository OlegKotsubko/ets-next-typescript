import { createTheme } from '@mui/material/styles'

// Ported from the etalon (`ets-react-poc` features/theme/Theme.js, dark mode).
// The extra background tones are used by the admin chrome (header, tiles).
declare module '@mui/material/styles' {
  interface TypeBackground {
    shark: string
    neutral: string
    tundora: string
    jumbo: string
    porcelain: string
  }
}

export const HEADER_HEIGHT = 64

export const theme = createTheme({
  typography: {
    fontFamily: 'var(--font-pt-sans), "PT Sans", sans-serif',
    h1: { fontWeight: 700 },
    h2: { fontWeight: 700 },
    h3: { fontWeight: 700 },
    h4: { fontWeight: 700 },
    h5: { fontWeight: 700 },
  },
  components: {
    MuiButton: { styleOverrides: { root: { fontWeight: 700 } } },
  },
  palette: {
    mode: 'dark',
    primary: { main: '#55D2FA' },
    secondary: { main: '#5566FA' },
    success: { main: '#55FAA1' },
    error: { main: '#F44336' },
    warning: { main: '#FFA726' },
    background: {
      default: '#161519',
      paper: '#25252A',
      shark: '#222229',
      neutral: '#303037',
      tundora: '#414141',
      jumbo: '#79797E',
      porcelain: '#f5f6f7',
    },
  },
})
