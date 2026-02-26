import { auth } from "@/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import { format } from "date-fns"
import Link from "next/link"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
    Search,
    Filter,
    CheckCircle2,
    Star,
    Calendar,
    ArrowUpRight,
    Download,
    Package
} from "lucide-react"
import { StatPrice } from "@/components/DashboardPrice"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

export const dynamic = 'force-dynamic'

export default async function CompletedProjectsPage() {
    const session = await auth()
    if (!session?.user) redirect("/api/auth/signin")

    const userId = session.user.id

    // Single source of truth: completed orders only
    // Job orders link to /dashboard/job-order/[orderId], service → /service-order, product → /product-order
    const completedOrders = await db.order.findMany({
        where: {
            AND: [
                {
                    OR: [
                        { sellerId: userId },
                        { buyerId: userId }
                    ]
                },
                {
                    OR: [
                        { status: 'COMPLETED' },
                        { status: 'PAID' }
                    ]
                }
            ]
        },
        include: {
            service: { select: { title: true } },
            product: { select: { name: true } },
            project: { select: { id: true, title: true } },
            buyer: { select: { username: true, avatarUrl: true } },
            seller: { select: { username: true, avatarUrl: true } },
            review: true
        },
        orderBy: { createdAt: 'desc' },
        take: 50
    })

    // Map to a unified shape — resolve title and link correctly
    const completedProjects = completedOrders.map((o) => {
        const isJobOrder = !!o.project
        const isServiceOrder = !!o.service
        const isProductOrder = !!o.product

        const title = isJobOrder
            ? (o.project!.title || `Job Order #${o.id.slice(0, 8)}`)
            : isServiceOrder
                ? o.service!.title
                : isProductOrder
                    ? o.product!.name
                    : `Order #${o.id.slice(0, 8)}`

        const detailsLink = isJobOrder
            ? `/dashboard/job-order/${o.id}`
            : isServiceOrder
                ? `/service-order/${o.id}`
                : isProductOrder
                    ? `/product-order/${o.id}`
                    : '#'

        const otherParty = o.sellerId === userId ? o.buyer : o.seller

        return {
            id: o.id,
            title,
            otherParty: otherParty ?? { username: 'Unknown', avatarUrl: null },
            budget: o.price,
            completedDate: o.createdAt,
            rating: o.review?.rating ?? null,
            ratingProfessionalism: o.review?.ratingProfessionalism ?? null,
            ratingTimeliness: o.review?.ratingTimeliness ?? null,
            ratingQualityOfWork: o.review?.ratingQualityOfWork ?? null,
            ratingCommunication: o.review?.ratingCommunication ?? null,
            review: o.review?.comment ?? null,
            deliveryUrl: o.deliveryUrl,
            detailsLink,
        }
    })

    const totalEarnings = completedProjects.reduce((sum, p) => sum + p.budget, 0)

    // avgOverall = avg of (avgProf + avgTime + avgQual + avgComm) / 4
    // matching the same formula used on the profile page
    const withReview = completedProjects.filter(p => p.rating !== null)
    let avgRating = 0
    if (withReview.length > 0) {
        const sumAvg = withReview.reduce((sum, p) => {
            const prof = p.ratingProfessionalism ?? p.rating!
            const time = p.ratingTimeliness ?? p.rating!
            const qual = p.ratingQualityOfWork ?? p.rating!
            const comm = p.ratingCommunication ?? p.rating!
            return sum + (prof + time + qual + comm) / 4
        }, 0)
        avgRating = sumAvg / withReview.length
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-lg font-semibold md:text-2xl">Completed Projects</h1>
                <p className="text-muted-foreground mt-1">
                    View your successfully delivered projects
                </p>
            </div>

            {/* Filters */}
            <div className="flex items-center gap-3">
                <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Search completed projects..." className="pl-9" />
                </div>
                <Button variant="outline" size="sm">
                    <Filter className="h-4 w-4 mr-2" />
                    Filter
                </Button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
                <Card>
                    <CardContent className="pt-4 p-3 sm:p-6 sm:pt-4">
                        <p className="text-xs sm:text-sm text-muted-foreground">Total Completed</p>
                        <p className="text-xl sm:text-2xl font-bold mt-1">{completedProjects.length}</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardContent className="pt-4 p-3 sm:p-6 sm:pt-4">
                        <p className="text-xs sm:text-sm text-muted-foreground">Total Earned</p>
                        <p className="text-xl sm:text-2xl font-bold mt-1 text-green-600">
                            <StatPrice amount={totalEarnings} />
                        </p>
                    </CardContent>
                </Card>
                <Card className="col-span-2 md:col-span-1">
                    <CardContent className="pt-4 p-3 sm:p-6 sm:pt-4">
                        <p className="text-xs sm:text-sm text-muted-foreground">Average Rating</p>
                        <div className="flex items-center gap-2 mt-1">
                            <p className="text-xl sm:text-2xl font-bold">
                                {avgRating > 0 ? avgRating.toFixed(1) : 'N/A'}
                            </p>
                            {avgRating > 0 && <Star className="h-4 w-4 sm:h-5 sm:w-5 text-yellow-400 fill-yellow-400" />}
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Projects Grid */}
            {completedProjects.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {completedProjects.map((project) => (
                        <CompletedProjectCard key={project.id} project={project} />
                    ))}
                </div>
            ) : (
                <Card>
                    <CardContent className="py-12 text-center">
                        <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <h3 className="font-semibold text-lg">No Completed Projects Yet</h3>
                        <p className="text-muted-foreground text-sm mt-1">
                            Complete your first project to see it here
                        </p>
                    </CardContent>
                </Card>
            )}
        </div>
    )
}

function CompletedProjectCard({ project }: {
    project: {
        id: string
        title: string
        otherParty: { username: string; avatarUrl?: string | null }
        budget: number
        completedDate: Date
        rating: number | null
        review: string | null
        deliveryUrl: string | null
        detailsLink: string
    }
}) {
    return (
        <Card className="hover:shadow-md transition-shadow">
            <CardContent className="pt-5">
                <div className="flex items-start justify-between mb-3">
                    <div>
                        <h3 className="font-semibold text-foreground">{project.title}</h3>
                        <div className="flex items-center gap-2 mt-2">
                            <Avatar className="h-6 w-6 border border-border rounded-sm">
                                <AvatarImage src={project.otherParty.avatarUrl || ""} alt={project.otherParty.username} />
                                <AvatarFallback className="bg-blue-600 text-white text-[10px]">
                                    {project.otherParty.username.slice(0, 2).toUpperCase()}
                                </AvatarFallback>
                            </Avatar>
                            <span className="text-sm text-muted-foreground">{project.otherParty.username}</span>
                        </div>
                    </div>
                    <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50 shrink-0">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        Completed
                    </Badge>
                </div>

                <div className="grid grid-cols-2 gap-3 my-4">
                    <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">
                            <StatPrice amount={project.budget} />
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">
                            {format(project.completedDate, 'MMM dd, yyyy')}
                        </span>
                    </div>
                </div>

                {/* Rating */}
                {project.rating !== null && (
                    <div className="flex items-center gap-1 mb-3">
                        {[...Array(5)].map((_, i) => (
                            <Star
                                key={i}
                                className={`h-4 w-4 ${i < project.rating! ? "text-yellow-400 fill-yellow-400" : "text-muted"}`}
                            />
                        ))}
                        <span className="text-sm text-muted-foreground ml-2">({project.rating}/5)</span>
                    </div>
                )}

                {/* Review */}
                {project.review && (
                    <p className="text-sm text-muted-foreground italic border-l-2 border-border pl-3 line-clamp-2">
                        "{project.review}"
                    </p>
                )}

                <div className="flex items-center gap-2 mt-4 pt-4 border-t border-border">
                    {project.deliveryUrl ? (
                        <Link href={project.deliveryUrl} target="_blank" className="flex-1">
                            <Button variant="outline" size="sm" className="w-full">
                                <Download className="h-3.5 w-3.5 mr-1" />
                                Files
                            </Button>
                        </Link>
                    ) : (
                        <Button variant="outline" size="sm" className="flex-1 opacity-50 cursor-not-allowed" disabled>
                            <Download className="h-3.5 w-3.5 mr-1" />
                            Files
                        </Button>
                    )}

                    <Link href={project.detailsLink} className="flex-1">
                        <Button variant="ghost" size="sm" className="w-full text-blue-600">
                            Details
                            <ArrowUpRight className="h-3.5 w-3.5 ml-1" />
                        </Button>
                    </Link>
                </div>
            </CardContent>
        </Card>
    )
}
