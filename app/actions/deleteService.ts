"use server"

import { auth } from "@/auth"
import { db } from "@/lib/db"
import { revalidatePath } from "next/cache"

export async function deleteService(formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) return

  const serviceId = formData.get("serviceId") as string
  if (!serviceId) return

  try {
    // 1. Security Check: Ensure the user actually owns this service
    const service = await db.service.findUnique({
      where: { id: serviceId },
    })

    // If service doesn't exist OR the current user isn't the owner, stop.
    if (!service || service.sellerId !== session.user.id) {
      throw new Error("Unauthorized")
    }

    // 2. Delete it
    await db.service.delete({
      where: { id: serviceId },
    })

    // 3. Refresh the dashboard so the service disappears immediately
    revalidatePath("/dashboard")

  } catch (error) {
    console.error("Delete Service Error:", error)
  }
}