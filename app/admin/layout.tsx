import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import AdminClientLayout from "@/components/AdminClientLayout"

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const session = await auth()
    if (!session?.user) redirect("/signin")

    const user = await db.user.findUnique({
        where: { id: session.user.id },
        select: {
            id: true,
            username: true,
            email: true,
            avatarUrl: true,
            role: true,
            activeProfile: true
        }
    })

    if (!user || user.role !== "ADMIN") {
        redirect("/dashboard")
    }

    // Admin-specific notifications (e.g., system alerts, reports) 
    // For now reusing user notifications or empty
    const notifications = await db.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 10
    })

    return (
        <AdminClientLayout notifications={notifications} user={user}>
            {children}
        </AdminClientLayout>
    )
}
