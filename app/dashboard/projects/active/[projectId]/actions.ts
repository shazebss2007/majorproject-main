"use server"

import { db } from "@/lib/db"
import { auth } from "@/auth"
import { revalidatePath } from "next/cache"

export async function submitProjectReview(
    projectId: string,
    data: {
        ratingProfessionalism: number
        ratingTimeliness: number
        ratingQualityOfWork: number
        ratingCommunication: number
        comment: string
    }
) {
    const session = await auth()
    if (!session?.user) throw new Error("Unauthorized")

    const project = await db.project.findUnique({
        where: { id: projectId },
        select: { clientId: true, freelancerId: true, orderId: true, status: true }
    })

    if (!project) throw new Error("Project not found")
    if (project.clientId !== session.user.id) throw new Error("Only the client can submit this review")
    if (project.status === 'COMPLETED') throw new Error("Project is already completed")
    if (!project.orderId) throw new Error("Project has no associated order — cannot submit review")

    // Check review doesn't already exist
    const existingReview = await db.review.findUnique({
        where: { orderId: project.orderId }
    })
    if (existingReview) throw new Error("Review already submitted for this project")

    // Compute overall (rounded to 1 decimal stored as int × 10 → just round to nearest int)
    const overallRating = Math.round(
        (data.ratingProfessionalism +
            data.ratingTimeliness +
            data.ratingQualityOfWork +
            data.ratingCommunication) / 4
    )

    // 1. Create Review (linked to the order)
    await db.review.create({
        data: {
            rating: overallRating,
            ratingProfessionalism: data.ratingProfessionalism,
            ratingTimeliness: data.ratingTimeliness,
            ratingQualityOfWork: data.ratingQualityOfWork,
            ratingCommunication: data.ratingCommunication,
            comment: data.comment,
            authorId: session.user.id,
            orderId: project.orderId,
        }
    })

    // 2. Mark project COMPLETED
    await db.project.update({
        where: { id: projectId },
        data: { status: 'COMPLETED', progress: 100 }
    })

    // 3. Mark linked order COMPLETED
    await db.order.update({
        where: { id: project.orderId },
        data: { status: 'COMPLETED' }
    })

    // 4. Notify freelancer
    await db.notification.create({
        data: {
            userId: project.freelancerId,
            text: `A client completed a project and left you a review! Check your profile.`,
            link: `/dashboard/projects/completed`
        }
    })

    revalidatePath(`/dashboard/projects/active/${projectId}`)
    revalidatePath('/dashboard/projects/active')
    revalidatePath('/dashboard/projects/completed')

    return { success: true }
}

export async function agreeToProject(projectId: string) {
    const session = await auth()
    if (!session?.user) throw new Error("Unauthorized")

    try {
        // Find the agreement milestone
        const milestone = await db.milestone.findFirst({
            where: {
                projectId,
                title: "Project Agreement",
                status: 'PENDING'
            }
        })

        if (!milestone) throw new Error("Agreement milestone not found or already approved")

        const currentData = JSON.parse(milestone.description || "{}")

        let newData = { ...currentData }

        // Determine if user is client or freelancer
        const project = await db.project.findUnique({
            where: { id: projectId },
            select: { clientId: true, freelancerId: true }
        })

        if (!project) throw new Error("Project not found")

        if (session.user.id === project.clientId) {
            newData.clientAgreed = true
        } else if (session.user.id === project.freelancerId) {
            newData.freelancerAgreed = true
        } else {
            throw new Error("User is not part of this project")
        }

        let newStatus = 'PENDING'
        if (newData.clientAgreed && newData.freelancerAgreed) {
            newStatus = 'APPROVED'
        }

        await db.milestone.update({
            where: { id: milestone.id },
            data: {
                description: JSON.stringify(newData),
                status: newStatus as any
            }
        })

        revalidatePath(`/dashboard/projects/active/${projectId}`)
        return { success: true }
    } catch (error) {
        console.error("Failed to agree:", error)
        throw new Error("Failed to agree to project terms")
    }
}
