"use server"

import { auth } from "@/auth"
import { db } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createNotification } from "@/lib/notifications"

export async function resolveDispute(formData: FormData) {
    const session = await auth()
    if (!session?.user?.id) throw new Error("Unauthorized")

    // Check if user is admin
    const user = await db.user.findUnique({
        where: { id: session.user.id },
        select: { role: true }
    })
    if (user?.role !== "ADMIN") throw new Error("Unauthorized: Admin only")

    const disputeId = formData.get("disputeId") as string
    const resolution = formData.get("resolution") as string
    const decision = formData.get("decision") as "REFUND_BUYER" | "PAY_SELLER" | "DISMISS"

    if (!disputeId || !resolution || !decision) throw new Error("Missing required fields")

    const dispute = await db.dispute.findUnique({
        where: { id: disputeId },
        include: {
            order: {
                include: { service: true, product: true }
            }
        }
    })

    if (!dispute || !dispute.order) throw new Error("Dispute or Order not found")

    const orderId = dispute.orderId!
    const isProduct = !!dispute.order.productId
    const orderPath = isProduct ? `/product-order/${orderId}` : `/service-order/${orderId}`

    if (decision === "REFUND_BUYER") {
        // Update Order to CANCELLED
        await db.order.update({
            where: { id: orderId },
            data: { status: "CANCELLED" }
        })

        // Notify both parties
        await createNotification(
            dispute.order.buyerId,
            `Dispute resolved: You have been issued a full refund for Case #${disputeId.slice(0, 8)}.`,
            orderPath
        )
        await createNotification(
            dispute.order.sellerId,
            `Dispute resolved: Refund issued to buyer for Case #${disputeId.slice(0, 8)}. No payout was issued.`,
            orderPath
        )

        // Penalty for seller (-15 for losing a dispute)
        await db.credibilityScore.upsert({
            where: { userId: dispute.order.sellerId },
            create: { userId: dispute.order.sellerId, score: 35 },
            update: { score: { decrement: 15 } }
        })
    } else if (decision === "PAY_SELLER" || decision === "DISMISS") {
        // Update Order to COMPLETED
        await db.order.update({
            where: { id: orderId },
            data: { status: "COMPLETED" }
        })

        if (decision === "PAY_SELLER") {
            // Notify both parties
            await createNotification(
                dispute.order.sellerId,
                `Dispute resolved: Case #${disputeId.slice(0, 8)} ruled in your favor. Funds released.`,
                orderPath
            )
            await createNotification(
                dispute.order.buyerId,
                `Dispute resolved: Case #${disputeId.slice(0, 8)} resolved in favor of the seller.`,
                orderPath
            )

            // Bonus for seller (+5 for winning dispute/completion)
            await db.credibilityScore.upsert({
                where: { userId: dispute.order.sellerId },
                create: { userId: dispute.order.sellerId, score: 55 },
                update: { score: { increment: 5 } }
            })
        } else {
            // DISMISS logic
            await createNotification(
                dispute.order.sellerId,
                `Dispute Dismissed: The original sale for Case #${disputeId.slice(0, 8)} stands.`,
                orderPath
            )
            await createNotification(
                dispute.order.buyerId,
                `Dispute Dismissed: The original transaction for Case #${disputeId.slice(0, 8)} has been upheld.`,
                orderPath
            )
            // No credibility score change for DISMISS
        }
    }

    // Mark dispute as RESOLVED
    await db.dispute.update({
        where: { id: disputeId },
        data: {
            status: "RESOLVED",
            resolution: resolution,
            decision: decision
        }
    })

    revalidatePath(`/admin/disputes`)
    revalidatePath(`/admin/disputes/${disputeId}`)
    revalidatePath(orderPath)

    redirect("/admin/disputes")
}

export async function sendDisputeMessage(formData: FormData) {
    const session = await auth()
    if (!session?.user?.id) throw new Error("Unauthorized")

    const disputeId = formData.get("disputeId") as string
    const text = formData.get("text") as string

    if (!disputeId || !text) return

    const dispute = await db.dispute.findUnique({
        where: { id: disputeId },
        include: {
            order: true,
            project: true
        }
    })

    if (!dispute) throw new Error("Dispute not found")

    // Check if user is buyer, seller, or admin
    const user = await db.user.findUnique({
        where: { id: session.user.id },
        select: { role: true }
    })
    const isAdmin = user?.role === "ADMIN"
    const isBuyer = (dispute.order?.buyerId === session.user.id) || (dispute.project?.clientId === session.user.id)
    const isSeller = (dispute.order?.sellerId === session.user.id) || (dispute.project?.freelancerId === session.user.id)

    if (!isAdmin && !isBuyer && !isSeller) {
        throw new Error("Unauthorized: You are not a party to this dispute")
    }

    await db.disputeMessage.create({
        data: {
            text,
            disputeId,
            senderId: session.user.id
        }
    })

    revalidatePath(`/admin/disputes/${disputeId}`)
    revalidatePath(`/dashboard/projects/disputes/${disputeId}`)
    if (dispute.orderId) {
        const order = await db.order.findUnique({ where: { id: dispute.orderId }, select: { productId: true } })
        const path = order?.productId ? `/product-order/${dispute.orderId}` : `/service-order/${dispute.orderId}`
        revalidatePath(path)
    }
}

export async function impersonateUser(targetUserId: string) {
    const session = await auth()
    if (!session?.user?.id) throw new Error("Unauthorized")

    // Verify current user is an admin
    const admin = await db.user.findUnique({
        where: { id: session.user.id },
        select: { role: true }
    })

    if (admin?.role !== "ADMIN") {
        throw new Error("Unauthorized: Only admins can impersonate users")
    }

    // Get target user data
    const targetUser = await db.user.findUnique({
        where: { id: targetUserId }
    })

    if (!targetUser) throw new Error("Target user not found")

    // Return the data needed to update the session
    return {
        sub: targetUser.id,
        onboardingComplete: targetUser.onboardingComplete,
        activeProfile: targetUser.activeProfile,
        role: targetUser.role,
        image: targetUser.avatarUrl,
        impersonatingFromId: session.user.id // Store the admin's original ID
    }
}

export async function stopImpersonating() {
    const session = await auth()
    // @ts-ignore
    const originalAdminId = session?.user?.impersonatingFromId

    if (!originalAdminId) {
        throw new Error("No impersonation session found")
    }

    // Fetch original admin data
    const admin = await db.user.findUnique({
        where: { id: originalAdminId }
    })

    if (!admin) throw new Error("Original admin not found")

    // Return the data needed to restore the admin session
    return {
        sub: admin.id,
        onboardingComplete: admin.onboardingComplete,
        activeProfile: admin.activeProfile,
        role: admin.role,
        image: admin.avatarUrl,
        impersonatingFromId: null // Explicitly clear with null
    }
}

export async function moderateListing(formData: FormData) {
    const session = await auth()
    if (!session?.user?.id) throw new Error("Unauthorized")

    // Check if user is admin
    const user = await db.user.findUnique({
        where: { id: session.user.id },
        select: { role: true }
    })
    if (user?.role !== "ADMIN") throw new Error("Unauthorized: Admin only")

    const listingId = formData.get("listingId") as string
    const listingType = formData.get("listingType") as string
    const reason = formData.get("reason") as string

    if (!listingId || !listingType || !reason) throw new Error("Missing required fields")

    let sellerId: string | undefined;
    let title: string | undefined;

    if (listingType === "service") {
        const listing = await db.service.update({
            where: { id: listingId },
            data: { isRemoved: true, removalReason: reason },
            select: { sellerId: true, title: true }
        })
        if (listing) {
            sellerId = listing.sellerId
            title = listing.title
        }
    } else if (listingType === "product") {
        const listing = await db.product.update({
            where: { id: listingId },
            data: { isRemoved: true, removalReason: reason },
            select: { sellerId: true, name: true }
        })
        if (listing) {
            sellerId = listing.sellerId
            title = listing.name
        }
    } else if (listingType === "job") {
        const listing = await db.job.update({
            where: { id: listingId },
            data: { isRemoved: true, removalReason: reason },
            select: { clientId: true, title: true }
        })
        if (listing) {
            sellerId = listing.clientId
            title = listing.title
        }
    }

    if (sellerId && title) {
        await createNotification(
            sellerId,
            `Your ${listingType} "${title}" has been removed by an admin. Reason: ${reason}`,
            "/dashboard"
        )
    }

    revalidatePath("/admin/moderation")
    return { success: true }
}
