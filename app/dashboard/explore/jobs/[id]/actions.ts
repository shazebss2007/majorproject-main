
"use server"

import { db } from "@/lib/db"
import { auth } from "@/auth"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

export async function submitProposal(formData: FormData) {
    const session = await auth()
    if (!session?.user?.id) {
        throw new Error("Unauthorized")
    }

    const jobId = formData.get("jobId") as string
    const budget = Number(formData.get("budget"))
    const days = Number(formData.get("days"))
    const revisions = Number(formData.get("revisions")) || 0
    const coverLetter = "I am interested in this job."

    if (!jobId || !budget || !days) {
        throw new Error("Missing required fields")
    }

    try {
        await db.jobApplication.create({
            data: {
                jobId,
                freelancerId: session.user.id,
                proposedBudget: budget,
                estimatedDays: days,
                revisions: revisions,
                coverLetter: coverLetter || "I am interested in this job.",
                status: 'PENDING'
            } as any
        })

        revalidatePath(`/dashboard/explore/jobs/${jobId}`)
        revalidatePath('/dashboard/proposals/sent')
    } catch (error) {
        console.error("Failed to submit proposal:", error)
        throw new Error("Failed to submit proposal")
    }
}
