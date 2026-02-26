import { auth } from "@/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import ExecutionClient from "./ExecutionClient"

export const dynamic = 'force-dynamic'

export default async function ExecutionPage({
    params
}: {
    params: Promise<{ jobId: string; applicationId: string }>
}) {
    const session = await auth()
    if (!session?.user) redirect("/api/auth/signin")

    const { jobId, applicationId } = await params
    const userId = session.user.id!

    const negotiation = await db.negotiation.findUnique({
        where: {
            applicationId,
        },
        include: {
            job: true,
            application: true,
            client: { select: { id: true, username: true, avatarUrl: true } },
            freelancer: { select: { id: true, username: true, avatarUrl: true } },
            scopeVersions: { where: { isActive: true }, take: 1 },
            executionVersions: {
                orderBy: { versionNumber: 'desc' },
                include: { milestones: true }
            }
        }
    })

    if (!negotiation) redirect(`/dashboard/proposals/negotiation/${jobId}/${applicationId}/scope`)

    const role: "client" | "freelancer" = negotiation.clientId === userId ? "client" : "freelancer"

    // Must have scope confirmed by at least this user before accessing execution page
    const myScopeConfirmed = role === 'client' ? negotiation.scopeConfirmedByClient : negotiation.scopeConfirmedByFreelancer
    const scopeConfirmed = [
        'SCOPE_CONFIRMED', 'EXEC_PENDING', 'EXEC_COUNTER_SENT',
        'EXEC_WAITING_CONFIRMATION', 'CONFIRMED'
    ].includes(negotiation.status) || myScopeConfirmed

    if (!scopeConfirmed) redirect(`/dashboard/proposals/negotiation/${jobId}/${applicationId}/scope`)

    return (
        <ExecutionClient
            key={negotiation.id}
            negotiation={negotiation as any}
            role={role}
            userId={userId}
        />
    )
}
