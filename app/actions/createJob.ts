"use server"

import { auth } from "@/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"

interface JobData {
    title: string
    description?: string
    category: string
    budget: string
    budgetType: "FIXED" | "HOURLY"
    skills: string[]
    experienceLevel?: string
    timeline?: string
    minBudget?: string
    maxBudget?: string
    deadline?: string
    objective?: string
    deliverables?: string[]
    tasksIncluded?: string[]
    paymentStructure?: string
    advancePercentage?: number
    paymentTimeline?: string
    paymentMethods?: string[]
    proposedMilestones?: any
    hourlyRateMin?: number
    hourlyRateMax?: number
    maxHoursPerWeek?: number
    estimatedTotalHours?: number
    paymentFrequency?: string
    hourApprovalMethod?: string
    expectedStartDate?: string
    deadlineFlexible?: boolean
    urgencyLevel?: string
}

export async function createJob(data: JobData) {
    let session;
    try {
        session = await auth()
    } catch (authError: any) {
        console.error("Auth attempted failed:", authError)
        return { error: "Session authentication failed. Please try logging in again." }
    }

    if (!session?.user?.id) {
        console.error("Create Job: No session found")
        redirect("/signin")
    }

    // Use input values directly as Rupees (base currency)
    const toNum = (val: string | undefined) => {
        if (!val) return null
        return parseFloat(val.replace(/[^0-9.]/g, ""))
    }

    try {
        const job = await db.job.create({
            data: {
                title: data.title,
                description: data.description ?? "",
                category: data.category,
                skills: data.skills,
                experienceLevel: data.experienceLevel,
                timeline: data.timeline,
                minBudget: toNum(data.minBudget),
                maxBudget: toNum(data.maxBudget),
                budget: toNum(data.maxBudget) || 0,
                budgetType: data.budgetType,
                deadline: data.deadline ? new Date(data.deadline) : null,
                clientId: session.user.id,
                objective: data.objective ?? null,
                deliverables: data.deliverables ?? [],
                tasksIncluded: data.tasksIncluded ?? [],
                paymentStructure: data.paymentStructure ?? null,
                advancePercentage: data.advancePercentage ?? null,
                paymentTimeline: data.paymentTimeline ?? null,
                paymentMethods: data.paymentMethods ?? [],
                proposedMilestones: data.proposedMilestones ?? null,
                hourlyRateMin: data.hourlyRateMin ?? null,
                hourlyRateMax: data.hourlyRateMax ?? null,
                maxHoursPerWeek: data.maxHoursPerWeek ?? null,
                estimatedTotalHours: data.estimatedTotalHours ?? null,
                paymentFrequency: data.paymentFrequency ?? null,
                hourApprovalMethod: data.hourApprovalMethod ?? null,
                expectedStartDate: data.expectedStartDate ? new Date(data.expectedStartDate) : null,
                deadlineFlexible: data.deadlineFlexible ?? false,
                urgencyLevel: data.urgencyLevel ?? null,
            } as any,
        })

        console.log("Create Job: Successfully created job:", job.id)

        revalidatePath("/dashboard/jobs")
        revalidatePath(`/dashboard/user/${(session.user as any).username}`)

        return { success: true, jobId: job.id }
    } catch (err: any) {
        // If it's a redirect error from redirect("/signin"), let it bubble up
        // Next.js handles these specifically.
        if (err.digest?.startsWith("NEXT_REDIRECT")) {
            throw err
        }

        console.error("Create Job Error:", err)
        return { error: `Failed to create job: ${err.message || "Unknown error"}` }
    }
}
