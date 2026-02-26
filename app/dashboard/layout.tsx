import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import DashboardClientLayout from "@/components/DashboardClientLayout"

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const session = await auth()
    if (!session?.user) redirect("/api/auth/signin")

    const user = await db.user.findUnique({ where: { id: session.user.id } })
    if (!user) redirect("/api/auth/signin")
    // Removed aggressive admin redirect to allow admins to view content (e.g. explore pages for moderation)
    if (user.onboardingComplete !== true && user.role !== "ADMIN") redirect("/onboarding")

    const notifications = await db.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 10
    })

    const negotiationCount = await db.jobApplication.count({
        where: {
            OR: [
                { freelancerId: user.id, status: 'SHORTLISTED' },
                { job: { clientId: user.id }, status: 'SHORTLISTED' }
            ]
        }
    })

    return (
        <DashboardClientLayout
            notifications={notifications}
            user={user}
            negotiationCount={negotiationCount}
        >
            {children}
        </DashboardClientLayout>
    )
}
