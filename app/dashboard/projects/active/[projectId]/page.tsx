import { auth } from "@/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import { AgreementView } from "./AgreementView"
import { WorkspaceView } from "./WorkspaceView"

export const dynamic = 'force-dynamic'

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
    const session = await auth()
    if (!session?.user) redirect("/api/auth/signin")

    const { projectId } = await params

    const project = await db.project.findUnique({
        where: { id: projectId },
        include: {
            milestones: true,
            client: true,
            freelancer: true
        }
    })

    if (!project) {
        return <div>Project not found</div>
    }

    // Check if user is authorized
    if (project.clientId !== session.user.id && project.freelancerId !== session.user.id) {
        return <div>Unauthorized</div>
    }

    // Check for Agreement Milestone
    const agreementMilestone = project.milestones.find(m => m.title === "Project Agreement")

    // If we have an agreement milestone and it is PENDING, show Agreement View
    // BUT we also need to check if *both* have agreed. 
    // Actually, simpler: if the milestone status is APPROVED, it means both agreed (logic in server action).
    // If it is PENDING, we show the Agreement UI.

    if (agreementMilestone && agreementMilestone.status === 'PENDING') {
        const agreementData = JSON.parse(agreementMilestone.description || "{}")
        return (
            <AgreementView
                project={project}
                agreementData={{
                    clientAgreed: agreementData.clientAgreed || false,
                    freelancerAgreed: agreementData.freelancerAgreed || false
                }}
                currentUserId={session.user.id}
            />
        )
    }

    // Otherwise, show active workspace
    return (
        <WorkspaceView
            project={{
                id: project.id,
                title: project.title,
                status: project.status,
                milestones: project.milestones,
                clientId: project.clientId,
                freelancerId: project.freelancerId,
                orderId: project.orderId ?? null,
            }}
            currentUserId={session.user.id}
        />
    )
}
