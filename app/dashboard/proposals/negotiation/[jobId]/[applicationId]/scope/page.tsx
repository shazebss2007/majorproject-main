import { auth } from "@/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import { openOrGetNegotiation } from "../../../actions"
import ScopeClient from "./ScopeClient"

export const dynamic = 'force-dynamic'

export default async function ScopePage({
    params
}: {
    params: Promise<{ jobId: string; applicationId: string }>
}) {
    const session = await auth()
    if (!session?.user) redirect("/api/auth/signin")

    const { jobId, applicationId } = await params

    // Find the shortlisted application for this user + job
    const user = await db.user.findUnique({ where: { id: session.user.id } })
    if (!user) redirect("/api/auth/signin")

    // Find relevant application
    const application = await db.jobApplication.findUnique({
        where: { id: applicationId },
        include: { job: true, freelancer: true }
    })

    if (!application) {
        redirect("/dashboard/proposals/negotiation")
    }

    // Open or retrieve the negotiation (creates v1 scope if first time)
    let negotiation = await openOrGetNegotiation(application.id)

    if (!negotiation) {
        // Fallback: try direct fetch if action was weird
        negotiation = await db.negotiation.findUnique({
            where: { applicationId: application.id },
            include: {
                job: true,
                client: { select: { id: true, username: true, avatarUrl: true } },
                freelancer: { select: { id: true, username: true, avatarUrl: true } },
                scopeVersions: { orderBy: { versionNumber: 'desc' } },
                executionVersions: {
                    orderBy: { versionNumber: 'desc' },
                    include: { milestones: true }
                }
            }
        }) as any
    }

    if (!negotiation) {
        redirect("/dashboard/proposals/negotiation")
    }

    const role: "client" | "freelancer" =
        application.job.clientId === user.id ? "client" : "freelancer"

    return (
        <ScopeClient
            key={negotiation.id}
            negotiation={negotiation as any}
            job={application.job as any}
            role={role}
            userId={user.id}
        />
    )
}
