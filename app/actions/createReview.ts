"use server"

import { auth } from "@/auth"
import { db } from "@/lib/db"
import { revalidatePath } from "next/cache"

export async function createReview(formData: FormData) {
  const session = await auth()
  if (!session?.user) return

  const serviceId = formData.get("serviceId") as string
  const orderId = formData.get("orderId") as string
  const rating = parseInt(formData.get("rating") as string) || 5
  const prof = parseInt(formData.get("ratingProfessionalism") as string) || 5
  const time = parseInt(formData.get("ratingTimeliness") as string) || 5
  const qual = parseInt(formData.get("ratingQualityOfWork") as string) || 5
  const comm = parseInt(formData.get("ratingCommunication") as string) || 5
  const comment = formData.get("comment") as string

  if (!orderId || !rating || !comment) {
    throw new Error("Missing required fields")
  }

  // Security Check: Ensure user actually bought this service via this order
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { review: true }
  })

  if (!order || order.buyerId !== session.user.id || order.status !== "COMPLETED") {
    throw new Error("Unauthorized review attempt")
  }

  // Check if order already has a review
  if (order.review) {
    throw new Error("You have already reviewed this order")
  }

  // Create Review linked to the order
  await db.review.create({
    data: {
      rating,
      ratingProfessionalism: prof,
      ratingTimeliness: time,
      ratingQualityOfWork: qual,
      ratingCommunication: comm,
      comment,
      orderId,
      serviceId: serviceId || undefined,
      authorId: session.user.id,
    }
  })

  // Update Credibility Score based on rating
  // 5 stars: +2, 4 stars: +1, 3 stars: 0, <3 stars: -15
  let points = 0
  if (rating >= 5) points = 2
  else if (rating >= 4) points = 1
  else if (rating >= 3) points = 0
  else points = -15

  if (points !== 0) {
    await db.credibilityScore.upsert({
      where: { userId: order.sellerId },
      create: { userId: order.sellerId, score: 50 + points },
      update: { score: { increment: points } }
    })
  }

  revalidatePath(`/service-order/${orderId}`)
  if (serviceId) {
    revalidatePath(`/services/${serviceId}`)
  }
  revalidatePath(`/dashboard/job-order/${orderId}`)
  revalidatePath(`/dashboard`)
}
