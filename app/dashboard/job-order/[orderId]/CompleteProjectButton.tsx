"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { CheckCircle2 } from "lucide-react"
import { ReviewDialog } from "@/app/dashboard/projects/active/[projectId]/ReviewDialog"

interface CompleteProjectButtonProps {
    projectId: string
    projectTitle: string
}

export function CompleteProjectButton({ projectId, projectTitle }: CompleteProjectButtonProps) {
    const [open, setOpen] = useState(false)

    return (
        <>
            <Button
                onClick={() => setOpen(true)}
                size="lg"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-12 rounded-xl shadow-lg shadow-emerald-200/60 transition-all active:scale-95 flex items-center justify-center gap-2"
            >
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                Complete Project &amp; Leave Review
            </Button>

            <ReviewDialog
                projectId={projectId}
                projectTitle={projectTitle}
                open={open}
                onOpenChange={setOpen}
            />
        </>
    )
}
