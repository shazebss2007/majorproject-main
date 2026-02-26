"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Star } from "lucide-react"
import { RateClientDialog } from "./RateClientDialog"

interface RateClientButtonProps {
    orderId: string
    clientName?: string
}

export function RateClientButton({ orderId, clientName }: RateClientButtonProps) {
    const [open, setOpen] = useState(false)

    return (
        <>
            <Button
                onClick={() => setOpen(true)}
                size="lg"
                className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold h-12 rounded-xl shadow-lg shadow-amber-200/60 transition-all active:scale-95 flex items-center justify-center gap-2"
            >
                <Star className="w-5 h-5 shrink-0 fill-white" />
                Rate This Client
            </Button>

            <RateClientDialog
                orderId={orderId}
                clientName={clientName}
                open={open}
                onOpenChange={setOpen}
            />
        </>
    )
}
