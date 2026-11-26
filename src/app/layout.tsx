import type { Metadata } from 'next';

import { Providers } from '@/app/providers';
import './globals.css';

/**
 * English only, and no locale segment. This console is read by the team, not by customers.
 */
export const metadata: Metadata = {
    title: { default: 'Admin — CheapestGo', template: '%s — Admin' },
    description: 'Back office.',
    robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" suppressHydrationWarning>
            <body className="min-h-dvh antialiased">
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
