'use client'
// Force rebuild to clear stale module factory

import { SessionProvider } from "next-auth/react"
import { CurrencyProvider } from "@/components/CurrencyProvider"
import { Toaster } from "sonner"

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <SessionProvider>
            <CurrencyProvider>
                {children}
                <Toaster richColors position="bottom-right" />
            </CurrencyProvider>
        </SessionProvider>
    )
}
