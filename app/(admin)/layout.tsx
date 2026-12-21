import { AppRouterCacheProvider } from '@mui/material-nextjs/v13-appRouter'
import { PT_Sans } from 'next/font/google'
import { Providers } from './providers'

// The etalon admin typeface; lib/theme.ts reads it through the CSS variable.
const ptSans = PT_Sans({ subsets: ['latin', 'cyrillic'], weight: ['400', '700'], variable: '--font-pt-sans' })

export const metadata = { title: 'ETS', description: 'Broadcast graphics' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en"
      className={ptSans.variable}>
      <body>
        <AppRouterCacheProvider>
          <Providers>
            {children}
          </Providers>
        </AppRouterCacheProvider>
      </body>
    </html>
  )
}
