"use server"

import { db } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { auth } from "@/auth"
import { addDays } from "date-fns"

export async function updateProposalStatus(applicationId: string, newStatus: string) {
    if (!['SHORTLISTED', 'ACCEPTED', 'REJECTED'].includes(newStatus)) {
        throw new Error("Invalid status")
    }

    try {
        await db.jobApplication.update({
            where: { id: applicationId },
            data: {
                status: newStatus as any,
            }
        })

        revalidatePath("/dashboard/proposals/received/[jobId]")
        revalidatePath("/dashboard/proposals/track")
    } catch (error) {
        console.error("Failed to update status:", error)
        throw new Error("Database update failed")
    }
}

export async function rejectProposal(applicationId: string, reason?: string) {
    const session = await auth()
    if (!session?.user) throw new Error("Unauthorized")

    try {
        // Get application details for notification
        const application = await db.jobApplication.findUnique({
            where: { id: applicationId },
            include: {
                job: {
                    select: { title: true, clientId: true }
                },
                freelancer: {
                    select: { id: true }
                }
            }
        })

        if (!application) throw new Error("Application not found")
        if (application.job.clientId !== session.user.id) throw new Error("Unauthorized")

        // Update status to REJECTED
        await db.jobApplication.update({
            where: { id: applicationId },
            data: { status: 'REJECTED' }
        })

        // Create notification for freelancer
        const notificationText = reason
            ? `Your proposal for "${application.job.title}" was rejected. Reason: ${reason}`
            : `Your proposal for "${application.job.title}" was rejected.`

        await db.notification.create({
            data: {
                userId: application.freelancer.id,
                text: notificationText,
                link: `/dashboard/proposals/track`
            }
        })

        revalidatePath("/dashboard/proposals/received/[jobId]")
        revalidatePath("/dashboard/proposals/track")

        return { success: true }
    } catch (error) {
        console.error("Failed to reject proposal:", error)
        throw new Error("Failed to reject proposal")
    }
}

export async function withdrawProposal(applicationId: string) {
    const session = await auth()
    if (!session?.user) throw new Error("Unauthorized")

    try {
        const application = await db.jobApplication.findUnique({
            where: { id: applicationId },
            select: { freelancerId: true }
        })

        if (!application) throw new Error("Application not found")
        if (application.freelancerId !== session.user.id) throw new Error("Unauthorized")

        // Update status to WITHDRAWN
        await db.jobApplication.update({
            where: { id: applicationId },
            data: { status: 'WITHDRAWN' }
        })

        revalidatePath("/dashboard/proposals/sent")
        revalidatePath("/dashboard/proposals/track")

        return { success: true }
    } catch (error) {
        console.error("Failed to withdraw proposal:", error)
        throw new Error("Failed to withdraw proposal")
    }
}

export async function acceptProposalAndCreateProject(applicationId: string) {
    const session = await auth()
    if (!session?.user) throw new Error("Unauthorized")

    try {
        const application = await db.jobApplication.findUnique({
            where: { id: applicationId },
            include: {
                job: true,
                freelancer: true
            }
        })

        if (!application) throw new Error("Application not found")
        if (application.job.clientId !== session.user.id) throw new Error("Unauthorized")

        // 0. Calculate Deadline (Priority: Job explicit deadline > Application estimated days)
        const projectDeadline = application.job.deadline || (
            application.estimatedDays > 0
                ? addDays(new Date(), application.estimatedDays)
                : null
        )

        // 1. Create Order (for service-order UI and payment tracking)
        const order = await db.order.create({
            data: {
                price: Math.floor(application.proposedBudget),
                status: 'PENDING',
                buyerId: session.user.id,
                sellerId: application.freelancerId,
                deadline: projectDeadline,
                revisionsRemaining: (application as any).revisions || 0
            }
        })

        // 2. Create Project with Initial Agreement Milestone (linked to Order)
        const project = await db.project.create({
            data: {
                title: application.job.title,
                description: application.job.description,
                budget: Math.floor(application.proposedBudget),
                status: 'ACTIVE',
                clientId: session.user.id,
                freelancerId: application.freelancerId,
                deadline: projectDeadline,
                progress: 0,
                orderId: order.id,
                milestones: {
                    create: {
                        title: "Project Agreement",
                        description: JSON.stringify({
                            clientAgreed: false,
                            freelancerAgreed: false,
                            originalProposalId: applicationId
                        }),
                        amount: 0,
                        status: 'PENDING'
                    }
                }
            }
        })

        // 3. Update Application Status AND Job Status
        await db.jobApplication.update({
            where: { id: applicationId },
            data: { status: 'ACCEPTED' }
        })

        await db.job.update({
            where: { id: application.job.id },
            data: { status: 'IN_PROGRESS' }
        })

        // 4. Create Notification for Freelancer
        await db.notification.create({
            data: {
                userId: application.freelancerId,
                text: `Your proposal for "${application.job.title}" has been accepted! Order #${order.id.slice(0, 8)} created.`,
                link: `/dashboard/job-order/${order.id}`
            }
        })

        // 5. Create Notification for Client
        await db.notification.create({
            data: {
                userId: session.user.id,
                text: `Project order for "${application.job.title}" created. Track it here.`,
                link: `/dashboard/job-order/${order.id}`
            }
        })

        revalidatePath("/dashboard/proposals/received/[jobId]")
        revalidatePath("/dashboard/projects/active")
        revalidatePath("/dashboard/job-order/[orderId]")
        revalidatePath("/dashboard/proposals/track")

        return { success: true, projectId: project.id, orderId: order.id }
    } catch (error) {
        console.error("Failed to create project:", error)
        throw new Error("Failed to create project")
    }
}
