"use server"

import { auth } from "@/auth"
import { db } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createNotification } from "@/lib/notifications" // Assuming this imports properly

// Helper: get a display title for an order (service title > project title > generic)
function getOrderTitle(order: any): string {
  return order.service?.title || order.project?.title || `Order #${order.id.slice(0, 8)}`
}

// Helper: get the correct link for an order
function getOrderLink(order: any): string {
  if (order.project || (order.project && order.project.id)) {
    return `/dashboard/job-order/${order.id}`
  }
  // Default to service-order for now (or could check product-order if needed)
  if (order.productId) {
    return `/product-order/${order.id}`
  }
  return `/service-order/${order.id}`
}

export async function markServiceComplete(formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) return

  const orderId = formData.get("orderId") as string
  const deliveryUrl = formData.get("deliveryUrl") as string

  if (!orderId || !deliveryUrl) return

  // Check if this is a job order (has an associated project)
  const existing = await db.order.findUnique({
    where: { id: orderId },
    select: { project: { select: { id: true } }, buyerId: true, sellerId: true } as any
  })

  // All orders go to IN_REVIEW — client must accept + review before COMPLETED
  const newStatus = "IN_REVIEW"

  const order = await db.order.update({
    where: { id: orderId },
    data: {
      status: newStatus,
      deliveryUrl: deliveryUrl,
      revisionRequested: false
    },
    include: {
      service: true,
      project: true
    }
  })

  const link = getOrderLink(order)

  // 2. Send Notification
  await createNotification(
    order.buyerId,
    `The freelancer has submitted work for "${getOrderTitle(order)}". Please review and complete the order.`,
    link
  )

  // 3. Update Credibility Score (+5 for completion)
  await db.credibilityScore.upsert({
    where: { userId: order.sellerId },
    create: { userId: order.sellerId, score: 55 },
    update: { score: { increment: 5 } }
  })

  revalidatePath(link)
  revalidatePath("/dashboard")
}

export async function cancelService(formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) return

  const orderId = formData.get("orderId") as string
  if (!orderId) return

  // Fetch order to verify ownership and status
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { service: true, project: true }
  })

  if (!order) return

  // Only seller can cancel AND only if not completed
  if (order.sellerId !== session.user.id) {
    throw new Error("Unauthorized: Only the seller can cancel this service")
  }

  if (order.status === "COMPLETED") {
    throw new Error("Cannot cancel a completed service")
  }

  if (order.status === "CANCELLED") {
    throw new Error("Service is already cancelled")
  }

  // Cancel the order
  await db.order.update({
    where: { id: orderId },
    data: { status: "CANCELLED" }
  })

  const link = getOrderLink(order)

  // Notify the buyer
  await createNotification(
    order.buyerId,
    `Your order for "${getOrderTitle(order)}" has been cancelled by the freelancer.`,
    link
  )

  // Update Credibility Score (-10 for cancellation)
  await db.credibilityScore.upsert({
    where: { userId: order.sellerId },
    create: { userId: order.sellerId, score: 40 }, // Starts at 50 - 10
    update: { score: { decrement: 10 } }
  })

  revalidatePath(link)
  revalidatePath("/dashboard")
  redirect("/dashboard")
}

export async function requestRevision(formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) return

  const orderId = formData.get("orderId") as string
  const description = formData.get("description") as string

  if (!orderId || !description) return

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { service: true, project: true }
  })

  if (!order || order.buyerId !== session.user.id) {
    throw new Error("Unauthorized")
  }

  // Check if it's a job order (has project) - Jobs have unlimited revisions
  const isJob = !!order.project

  if (!isJob && order.revisionsRemaining !== -1 && order.revisionsRemaining <= 0) {
    throw new Error("No revisions remaining")
  }

  const updateData: any = {
    status: "REVISION_REQUESTED",
    revisionRequested: true,
    revisionDescription: description
  }

  if (!isJob && order.revisionsRemaining !== -1) {
    updateData.revisionsRemaining = { decrement: 1 }
  }

  await db.order.update({
    where: { id: orderId },
    data: updateData
  })

  const link = getOrderLink(order)

  await createNotification(
    order.sellerId,
    `Revision requested for "${getOrderTitle(order)}"`,
    link
  )

  revalidatePath(link)
}

export async function acceptRevision(formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) return

  const orderId = formData.get("orderId") as string
  if (!orderId) return

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { service: true, project: true }
  })

  if (!order || order.sellerId !== session.user.id) {
    throw new Error("Unauthorized")
  }

  await db.order.update({
    where: { id: orderId },
    data: {
      status: "IN_REVISION",
      revisionRequested: false
    }
  })

  const link = getOrderLink(order)

  await createNotification(
    order.buyerId,
    `Freelancer accepted your revision for "${getOrderTitle(order)}"`,
    link
  )

  revalidatePath(link)
}

export async function denyRevision(formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) return

  const orderId = formData.get("orderId") as string
  const reason = formData.get("reason") as string
  if (!orderId) return

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { service: true, project: true }
  })

  if (!order || order.sellerId !== session.user.id) {
    throw new Error("Unauthorized")
  }

  await db.order.update({
    where: { id: orderId },
    data: {
      status: "REVISION_DENIED",
      revisionRequested: false,
      revisionDenialReason: reason
    }
  })

  const link = getOrderLink(order)

  await createNotification(
    order.buyerId,
    `Freelancer declined your revision for "${getOrderTitle(order)}"`,
    link
  )

  revalidatePath(link)
}

export async function raiseServiceDispute(formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) return

  const orderId = formData.get("orderId") as string
  const reason = formData.get("reason") as string

  if (!orderId || !reason) return

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { service: true, project: true }
  })

  if (!order || order.buyerId !== session.user.id) {
    throw new Error("Unauthorized")
  }

  // Update order status to DISPUTED
  await db.order.update({
    where: { id: orderId },
    data: {
      status: "DISPUTED"
    }
  })

  // Create dispute record
  await db.dispute.create({
    data: {
      reason: reason,
      orderId: orderId,
      raisedById: session.user.id,
      status: "OPEN"
    }
  })

  const link = getOrderLink(order)

  // Notify seller
  await createNotification(
    order.sellerId,
    `A dispute has been raised for "${getOrderTitle(order)}"`,
    link
  )

  revalidatePath(link)
}

export async function submitServiceReview(
  orderId: string,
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

  const order = await db.order.findUnique({
    where: { id: orderId },
    select: { buyerId: true, sellerId: true, status: true, id: true, project: { select: { id: true } }, serviceId: true, productId: true }
  })

  if (!order) throw new Error("Order not found")
  if (order.buyerId !== session.user.id) throw new Error("Only the client can submit this review")
  if (order.status === 'COMPLETED') throw new Error("Order is already completed")

  const existingReview = await db.review.findUnique({
    where: { orderId: orderId }
  })
  if (existingReview) throw new Error("Review already submitted")

  const overallRating = Math.round(
    (data.ratingProfessionalism +
      data.ratingTimeliness +
      data.ratingQualityOfWork +
      data.ratingCommunication) / 4
  )

  await db.review.create({
    data: {
      rating: overallRating,
      ratingProfessionalism: data.ratingProfessionalism,
      ratingTimeliness: data.ratingTimeliness,
      ratingQualityOfWork: data.ratingQualityOfWork,
      ratingCommunication: data.ratingCommunication,
      comment: data.comment,
      authorId: session.user.id,
      orderId: orderId,
    }
  })

  await db.order.update({
    where: { id: orderId },
    data: { status: 'COMPLETED' }
  })

  // getOrderLink helper replication
  let link = `/service-order/${order.id}`
  if (order.project?.id) link = `/dashboard/job-order/${order.id}`
  else if (order.productId) link = `/product-order/${order.id}`

  await createNotification(
    order.sellerId,
    `A client has completed your order and left you a review!`,
    link
  )

  revalidatePath(link)
  revalidatePath("/dashboard")
  return { success: true }
}

// Freelancer rates the client AFTER the order is completed
export async function submitClientReview(
  orderId: string,
  data: {
    ratingRequirements: number
    ratingPaymentPromptness: number
    ratingCommunication: number
    ratingCollaboration: number
    comment: string
  }
) {
  const session = await auth()
  if (!session?.user) throw new Error('Unauthorized')

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { service: true, project: true }
  })

  if (!order) throw new Error('Order not found')
  if (order.sellerId !== session.user.id) throw new Error('Only the freelancer can submit this review')
  if (order.status !== 'COMPLETED') throw new Error('Order must be completed before leaving a review')

  const existing = await db.clientReview.findUnique({ where: { orderId } })
  if (existing) throw new Error('You already reviewed this client')

  const overallRating = Math.round(
    (data.ratingRequirements + data.ratingPaymentPromptness + data.ratingCommunication + data.ratingCollaboration) / 4
  )

  await db.clientReview.create({
    data: {
      rating: overallRating,
      ratingRequirements: data.ratingRequirements,
      ratingPaymentPromptness: data.ratingPaymentPromptness,
      ratingCommunication: data.ratingCommunication,
      ratingCollaboration: data.ratingCollaboration,
      comment: data.comment,
      authorId: session.user.id,
      clientId: order.buyerId,
      orderId,
    }
  })

  const link = getOrderLink(order)

  await createNotification(
    order.buyerId,
    `The freelancer left you a review! Check your profile.`,
    link
  )

  revalidatePath(link)
  return { success: true }
}
