import type { Metadata } from 'next';

import { Providers } from '@/app/providers';
import mark from '@/shared/components/brand-mark.svg';
import { ClientMonitoring } from './client-monitoring';
import '@fontsource-variable/inter';
import './globals.css';

/**
 * English only, and no locale segment. This console is read by the team, not by customers.
 */
export const metadata: Metadata = {
    title: { default: 'Staff Console | CheapestGo', template: '%s | CheapestGo Staff' },
    description: 'CheapestGo staff operations and customer support.',
    icons: { icon: mark.src },
    robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                <script dangerouslySetInnerHTML={{ __html: `try{var theme=localStorage.getItem('staff-appearance');if(theme==='light'||theme==='dark')document.documentElement.dataset.appearance=theme}catch{}` }} />
            </head>
            <body className="min-h-dvh antialiased">
                <ClientMonitoring />
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
