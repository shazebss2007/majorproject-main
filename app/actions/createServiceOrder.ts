"use server"

import { auth } from "@/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import { createNotification } from "@/lib/notifications"

export async function createServiceOrder(formData: FormData) {
  const session = await auth()

  if (!session?.user?.id) return redirect("/api/auth/signin")

  const serviceId = formData.get("serviceId") as string
  if (!serviceId) return

  const service = await db.service.findUnique({
    where: { id: serviceId }
  })

  if (!service) {
    throw new Error("Service not found")
  }

  // 1. Create Order
  const deadline = service.deliveryTime
    ? new Date(Date.now() + service.deliveryTime * 60 * 60 * 1000)
    : null

  const order = await db.order.create({
    data: {
      price: service.price,
      status: "PAID",
      buyerId: session.user.id,
      sellerId: service.sellerId,
      serviceId: service.id,
      deadline: deadline,
      revisionsRemaining: service.revisions ? (isNaN(parseInt(service.revisions)) ? 10 : parseInt(service.revisions)) : 0
    }
  })

  // 2. Send Notification
  await createNotification(
    service.sellerId,
    `New service order for ${service.title}!`,
    `/service-order/${order.id}`
  )

  redirect(`/service-order/${order.id}`)
}