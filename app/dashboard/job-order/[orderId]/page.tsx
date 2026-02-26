import { auth } from "@/auth"
import { db } from "@/lib/db"
import { notFound, redirect } from "next/navigation"
import { markServiceComplete, cancelService, requestRevision, acceptRevision, denyRevision, raiseServiceDispute } from "@/app/actions/manageService"
import { startConversation } from "@/app/actions/chat"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
    CheckCircle2,
    Clock,
    User,
    Briefcase,
    Download,
    ExternalLink,
    Star,
    MessageCircle,
    ArrowLeft,
    XCircle,
    RotateCcw,
    AlertCircle,
    CheckCircle,
    AlertTriangle,
    Shield,
    FileText,
    Flag
} from "lucide-react"
import Link from "next/link"
import { ServicePriceDisplay } from "@/components/ServicePriceDisplay"
import { formatDistanceToNow } from "date-fns"
import { CompleteProjectButton } from "./CompleteProjectButton"
import { ServiceSubmitDialog } from "@/app/service-order/[orderId]/ServiceSubmitDialog"
import { RateClientButton } from "@/app/service-order/[orderId]/RateClientButton"

interface PageProps {
    params: Promise<{ orderId: string }>
}

export default async function JobOrderPage({ params }: PageProps) {
    const session = await auth()
    if (!session?.user) return redirect("/signin")

    const { orderId } = await params

    const orderBase = await db.order.findUnique({
        where: { id: orderId }
    })

    if (!orderBase) return notFound()

    // Fetch relations - Focus on Project instead of Service
    const [project, buyer, seller, review, dispute, clientReview] = await Promise.all([
        db.project.findUnique({
            where: { orderId: orderBase.id },
            include: { milestones: true }
        }),
        db.user.findUnique({ where: { id: orderBase.buyerId } }),
        db.user.findUnique({ where: { id: orderBase.sellerId } }),
        db.review.findUnique({ where: { orderId: orderBase.id } }),
        db.dispute.findFirst({
            where: { orderId: orderBase.id },
            orderBy: { createdAt: 'desc' }
        }),
        db.clientReview.findUnique({ where: { orderId: orderBase.id } })
    ])

    // Fetch Job Timeline via Agreement Milestone (if exists)
    let jobTimeline = null
    if (project?.milestones) {
        const agreementMilestone = project.milestones.find(m => m.title === "Project Agreement")
        if (agreementMilestone?.description) {
            try {
                const meta = JSON.parse(agreementMilestone.description)
                if (meta.originalProposalId) {
                    const application = await db.jobApplication.findUnique({
                        where: { id: meta.originalProposalId },
                        select: { job: { select: { timeline: true } } }
                    })
                    jobTimeline = application?.job?.timeline
                }
            } catch (e) {
                // Ignore parsing errors
                console.error("Failed to parse milestone description for timeline", e)
            }
        }
    }

    const order = {
        ...orderBase,
        project,
        buyer, // Client
        seller, // Freelancer
        review,
        clientReview,
        dispute
    }

    // If no project found, this might be a service order
    if (!order.project) {
        if (orderBase.serviceId) return redirect(`/service-order/${orderId}`)
        if (orderBase.productId) return redirect(`/product-order/${orderId}`)
    }

    const isFreelancer = session.user.id === order.sellerId
    const isClient = session.user.id === order.buyerId

    // Allow admins to view any order
    const currentUser = await db.user.findUnique({ where: { id: session.user.id }, select: { role: true } })
    const isAdmin = currentUser?.role === "ADMIN"

    if (!isFreelancer && !isClient && !isAdmin) {
        return <div className="p-10 text-center">Unauthorized</div>
    }

    const isCompleted = order.status === "COMPLETED"
    const isCancelled = order.status === "CANCELLED"
    const isDenied = order.status === "REVISION_DENIED"
    const isDisputed = order.status === "DISPUTED"
    const isInReview = order.status === "IN_REVIEW"
    const revisionRequested = order.revisionRequested
    const inRevision = order.status === "IN_REVISION"

    return (
        <div className="min-h-screen bg-slate-50 py-10 px-4">
            <div className="max-w-4xl mx-auto space-y-8">

                {/* HEADER */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link href="/dashboard">
                            <Button variant="outline" size="icon" className="h-9 w-9">
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                        </Link>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900">Job Order #{order.id.slice(0, 8)}</h1>
                            <p className="text-slate-500">Started on {order.createdAt.toLocaleDateString()}</p>
                        </div>
                    </div>
                    <div className={`px-4 py-2 rounded-full font-bold text-sm ${isCompleted ? "bg-green-100 text-green-700"
                        : isCancelled || isDenied ? "bg-red-100 text-red-700"
                            : isDisputed ? "bg-amber-100 text-amber-700"
                                : isInReview ? "bg-violet-100 text-violet-700"
                                    : order.status === "REVISION_REQUESTED" ? "bg-purple-100 text-purple-700"
                                        : "bg-blue-100 text-blue-700"
                        }`}>
                        {order.status.replace("_", " ")}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

                    {/* MAIN CONTENT */}
                    <div className="md:col-span-2 space-y-6">

                        {/* PROJECT SUMMARY */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-lg">Project Details</CardTitle>
                            </CardHeader>
                            <CardContent className="flex gap-4">
                                <div className="w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center shrink-0">
                                    <Briefcase className="w-8 h-8 text-blue-600" />
                                </div>
                                <div>
                                    <h3 className="font-semibold text-slate-900 text-lg">{order.project?.title || "Job Order"}</h3>
                                    <p className="text-sm text-slate-500 mt-1 line-clamp-2">{order.project?.description}</p>

                                    <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500 mt-3">
                                        <span className="flex items-center gap-1">
                                            <Clock className="w-4 h-4" />
                                            Timeline: {jobTimeline || (order.deadline ? new Date(order.deadline).toLocaleDateString() : "Flexible")}
                                        </span>
                                    </div>


                                </div>
                            </CardContent>
                        </Card>

                        {/* MILESTONES (Job Specific) */}
                        {order.project?.milestones && order.project.milestones.length > 0 && (
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-lg flex items-center gap-2">
                                        <Flag className="w-5 h-5" /> Milestones
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {order.project.milestones.map((milestone) => (
                                        <div key={milestone.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                                            <div>
                                                <p className="font-medium text-slate-900">{milestone.title}</p>
                                                <p className="text-xs text-slate-500">Amount: <ServicePriceDisplay price={milestone.amount} /></p>
                                            </div>
                                            <Badge variant={milestone.status === 'APPROVED' ? 'default' : 'secondary'}>
                                                {milestone.status}
                                            </Badge>
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                        )}

                        {/* STATUS AND ACTIONS CARD */}
                        <Card className={
                            isCompleted ? "border-green-200 bg-green-50/50"
                                : isCancelled ? "border-red-200 bg-red-50/50"
                                    : isDisputed ? "border-amber-200 bg-amber-50/50"
                                        : revisionRequested ? "border-purple-200 bg-purple-50/50"
                                            : "border-blue-200 bg-blue-50/50"
                        }>
                            <CardContent className="p-8 space-y-4">

                                {/* ── IN REVIEW: freelancer submitted, client chooses ── */}
                                {isInReview ? (
                                    <div>
                                        {/* Freelancer view: just waiting */}
                                        {isFreelancer && (
                                            <div className="text-center">
                                                <div className="w-16 h-16 bg-violet-100 text-violet-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                                    <CheckCircle2 className="w-8 h-8" />
                                                </div>
                                                <h2 className="text-xl font-bold text-violet-800">Work Submitted!</h2>
                                                <p className="text-violet-600 max-w-md mx-auto mt-2 mb-6">
                                                    Your delivery has been sent. The client will review it and either accept or request a revision.
                                                </p>
                                                {order.deliveryUrl && (
                                                    <Link href={order.deliveryUrl} target="_blank" rel="noopener noreferrer">
                                                        <Button variant="outline" className="border-violet-300 text-violet-700 hover:bg-violet-50">
                                                            <Download className="w-4 h-4 mr-2" />
                                                            View Submitted Work
                                                        </Button>
                                                    </Link>
                                                )}
                                            </div>
                                        )}

                                        {/* Client view: two actions */}
                                        {isClient && order.project && (
                                            <div>
                                                <div className="text-center mb-8">
                                                    <div className="w-16 h-16 bg-violet-100 text-violet-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                                        <CheckCircle2 className="w-8 h-8" />
                                                    </div>
                                                    <h2 className="text-xl font-bold text-violet-800">Work Delivered — Your Turn!</h2>
                                                    <p className="text-violet-600 max-w-md mx-auto mt-2">
                                                        The freelancer has submitted their work. Review the delivery then choose an action below.
                                                    </p>
                                                    {order.deliveryUrl && (
                                                        <div className="mt-4">
                                                            <Link href={order.deliveryUrl} target="_blank" rel="noopener noreferrer">
                                                                <Button variant="outline" className="border-violet-300 text-violet-700 hover:bg-violet-50">
                                                                    <Download className="w-4 h-4 mr-2" />
                                                                    View Delivered Work
                                                                </Button>
                                                            </Link>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Two-option card */}
                                                <div className="flex flex-col gap-4 w-full">
                                                    {/* Option 1: Request Revision */}
                                                    <div className="bg-white rounded-2xl border border-purple-200 p-5 space-y-4">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-8 h-8 rounded-xl bg-purple-50 flex items-center justify-center shrink-0">
                                                                <RotateCcw className="w-4 h-4 text-purple-600" />
                                                            </div>
                                                            <div>
                                                                <p className="text-sm font-bold text-slate-900">Request Revision</p>
                                                                <p className="text-[11px] text-slate-400">Ask for changes if needed</p>
                                                            </div>
                                                        </div>
                                                        <form action={requestRevision} className="space-y-3">
                                                            <input type="hidden" name="orderId" value={order.id} />
                                                            <Textarea
                                                                name="description"
                                                                placeholder="Describe what needs to be changed…"
                                                                className="text-[13px] min-h-[80px] rounded-xl border-purple-200 focus:border-purple-400 resize-none"
                                                                required
                                                            />
                                                            <Button type="submit" variant="outline" className="w-full border-purple-300 text-purple-700 hover:bg-purple-50 font-semibold rounded-xl h-10">
                                                                <RotateCcw className="w-4 h-4 mr-2" />
                                                                Request Revision
                                                            </Button>
                                                        </form>
                                                    </div>

                                                    {/* Option 2: Accept & Rate */}
                                                    <div className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-4 flex flex-col">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                                                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                                            </div>
                                                            <div>
                                                                <p className="text-sm font-bold text-slate-900">Accept & Rate</p>
                                                                <p className="text-[11px] text-slate-400">Happy with the work? Close and review</p>
                                                            </div>
                                                        </div>
                                                        <p className="text-[13px] text-slate-500 leading-relaxed">
                                                            Accepting marks this order as complete. You'll rate the freelancer on quality, timeliness, and more.
                                                        </p>
                                                        <div className="mt-auto">
                                                            <CompleteProjectButton
                                                                projectId={order.project.id}
                                                                projectTitle={order.project.title}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ) : isDisputed ? (
                                    <div className="text-center">
                                        <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <AlertTriangle className="w-8 h-8" />
                                        </div>
                                        <h2 className="text-xl font-bold text-amber-800">Project Disputed</h2>
                                        <p className="text-amber-700 max-w-md mx-auto mb-6">
                                            This project is currently under review by our support team.
                                        </p>

                                        {dispute && (
                                            <div className="mt-6 space-y-4">
                                                <div className="p-6 bg-white rounded-2xl border border-amber-200 text-left shadow-sm">
                                                    <p className="text-[10px] text-amber-600 mb-2 uppercase tracking-widest font-black flex items-center gap-2">
                                                        <FileText className="w-3 h-3" /> Case #{dispute.id.slice(0, 8)}
                                                    </p>
                                                    <p className="text-sm text-slate-700 italic">"{dispute.reason}"</p>
                                                </div>

                                                <Link href={`/dashboard/projects/disputes/${dispute.id}`} className="block">
                                                    <Button className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold h-12 rounded-xl shadow-lg shadow-amber-200/50 transition-all active:scale-95 flex items-center justify-center gap-2">
                                                        <Shield className="w-4 h-4" />
                                                        Go to Dispute Resolution
                                                        <ExternalLink className="w-3 h-3 opacity-60" />
                                                    </Button>
                                                </Link>
                                            </div>
                                        )}
                                    </div>
                                ) : isCompleted ? (
                                    <div className="text-center">
                                        <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <CheckCircle2 className="w-8 h-8" />
                                        </div>
                                        <h2 className="text-xl font-bold text-green-800">
                                            {isFreelancer ? "Job Completed!" : "Project Completed!"}
                                        </h2>
                                        <p className="text-green-700 max-w-md mx-auto mb-6">
                                            {isFreelancer
                                                ? "Great job! This order has been marked as complete."
                                                : "The service has been completed. Thank you for your order!"
                                            }
                                        </p>

                                        {order.deliveryUrl && (
                                            <Link href={order.deliveryUrl} target="_blank" rel="noopener noreferrer">
                                                <Button className="bg-green-600 hover:bg-green-700 text-white">
                                                    <Download className="w-4 h-4 mr-2" />
                                                    {isFreelancer ? "Download Your Delivery" : "Download Delivered Work"}
                                                </Button>
                                            </Link>
                                        )}

                                        {/* Freelancer: rate the client if not yet done */}
                                        {isFreelancer && !order.clientReview && (
                                            <div className="mt-8 max-w-sm mx-auto space-y-2">
                                                <p className="text-sm font-semibold text-slate-700 mb-2">One last thing — rate your client!</p>
                                                <RateClientButton
                                                    orderId={order.id}
                                                    clientName={order.buyer?.username}
                                                />
                                                <p className="text-[11px] text-slate-400">
                                                    Your review helps build a trustworthy community.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                ) : isCancelled ? (
                                    <div className="text-center">
                                        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <XCircle className="w-8 h-8" />
                                        </div>
                                        <h2 className="text-xl font-bold text-red-800">Project Cancelled</h2>
                                        <p className="text-red-700 max-w-md mx-auto mt-2">
                                            {isFreelancer
                                                ? "You cancelled this project. The client has been notified."
                                                : "This project was cancelled by the freelancer."
                                            }
                                        </p>
                                        <Link href="/dashboard" className="inline-block mt-6">
                                            <Button variant="outline">
                                                Go to Dashboard
                                            </Button>
                                        </Link>
                                    </div>
                                ) : isDenied ? (
                                    <div className="text-center">
                                        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <XCircle className="w-8 h-8" />
                                        </div>
                                        <div className="space-y-1">
                                            <h2 className="text-xl font-bold text-red-800">Revision Declined</h2>
                                            <h3 className="text-sm font-bold text-red-600/80 uppercase tracking-widest">Job Completed!</h3>
                                        </div>
                                        <p className="text-slate-600 max-w-md mx-auto mb-8 mt-4">
                                            {isFreelancer
                                                ? "You have declined this revision request. Your previous delivery is still accessible to the client."
                                                : "The freelancer has declined your revision request. You can still access the original delivery below."
                                            }
                                        </p>
                                        {/* ... (existing revision denied UI) ... */}
                                    </div>
                                ) : (
                                    <div className="text-center">
                                        <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                            {order.status === "IN_REVISION" ? <RotateCcw className="w-8 h-8 animate-spin-slow" /> : <Clock className="w-8 h-8" />}
                                        </div>
                                        <h2 className="text-xl font-bold text-blue-800">
                                            {order.status === "IN_REVISION" ? "Revising Project" : "Project in Progress"}
                                        </h2>

                                        {isFreelancer ? (
                                            <div className="space-y-4 mt-6 text-left bg-white p-6 rounded-lg border shadow-sm">
                                                <h3 className="font-semibold text-slate-900">
                                                    {order.status === "IN_REVISION" ? "Deliver Revision" : "Deliver your work"}
                                                </h3>
                                                <p className="text-sm text-slate-500 mb-4">
                                                    Paste a link to your updated files to complete this milestone/project.
                                                </p>

                                                <ServiceSubmitDialog orderId={order.id} defaultUrl={order.deliveryUrl || ""} label="Submit Job Delivery" />

                                                {!inRevision && (
                                                    <div className="mt-6 pt-4 border-t">
                                                        <form action={cancelService}>
                                                            <input type="hidden" name="orderId" value={order.id} />
                                                            <Button
                                                                type="submit"
                                                                variant="outline"
                                                                className="w-full text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300"
                                                            >
                                                                <XCircle className="w-4 h-4 mr-2" />
                                                                Cancel Project
                                                            </Button>
                                                        </form>
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="mt-4 space-y-4">
                                                <p className="text-blue-700">
                                                    Freelancer <strong>{order.seller?.username || "Unknown"}</strong> is {order.status === "IN_REVISION" ? "working on your revision" : "working on your project"}.
                                                </p>
                                                {order.status === "IN_REVISION" && order.revisionDescription && (
                                                    <div className="mt-4 p-4 bg-white/50 rounded-lg border border-blue-100 text-left">
                                                        <p className="text-xs font-bold text-blue-800 mb-1 uppercase tracking-wider">Your Revision Request:</p>
                                                        <p className="text-sm text-slate-700 italic">"{order.revisionDescription}"</p>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* REVIEW CARD — compact vertical layout */}
                        {isCompleted && review && (() => {
                            const avgRating = (
                                ((review as any).ratingProfessionalism || 5) +
                                ((review as any).ratingTimeliness || 5) +
                                ((review as any).ratingQualityOfWork || 5) +
                                ((review as any).ratingCommunication || 5)
                            ) / 4;

                            return (
                                <Card className="bg-white border-slate-200 shadow-sm overflow-hidden max-w-2xl mx-auto">
                                    <CardHeader className="bg-slate-50/50 py-3 px-6">
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold text-sm text-slate-900">
                                                {isClient ? "Your Review" : "Client Review"}
                                            </span>
                                            <div className="flex items-center gap-0.5">
                                                {[1, 2, 3, 4, 5].map((star) => {
                                                    const isFull = star <= Math.floor(avgRating);
                                                    const isHalf = !isFull && star <= Math.ceil(avgRating) && (avgRating % 1 >= 0.25 && avgRating % 1 < 0.75);
                                                    const isPartiallyFull = !isFull && !isHalf && star <= Math.ceil(avgRating) && avgRating % 1 >= 0.75;

                                                    // Simpler logic for half stars:
                                                    const fillPercent = star <= avgRating ? 100 : (star - 1 < avgRating ? (avgRating % 1) * 100 : 0);

                                                    return (
                                                        <div key={star} className="relative">
                                                            <Star className="w-3.5 h-3.5 text-slate-200" />
                                                            {fillPercent > 0 && (
                                                                <div
                                                                    className="absolute inset-0 overflow-hidden"
                                                                    style={{ width: `${fillPercent}%` }}
                                                                >
                                                                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                                <span className="text-[11px] font-bold text-amber-600 ml-1">
                                                    {avgRating.toFixed(1)}
                                                </span>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="px-6 pt-0 pb-5 space-y-4">
                                        {/* Author & Date Section */}
                                        <div className="flex items-center gap-3">
                                            <Avatar className="w-10 h-10 border border-slate-100">
                                                <AvatarImage src={order.buyer?.avatarUrl || ""} />
                                                <AvatarFallback className="bg-slate-100 text-slate-400 font-bold text-xs">
                                                    {order.buyer?.username?.charAt(0).toUpperCase() || "U"}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 leading-none">
                                                    {order.buyer?.username || "Client"}
                                                </p>
                                                <p className="text-[14px] text-slate-500 mt-1.5">
                                                    {new Date(review.createdAt).toLocaleDateString('en-GB', {
                                                        day: 'numeric',
                                                        month: 'short',
                                                        year: 'numeric'
                                                    })}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Category bars Section — Vertical Stack, Full Width */}
                                        <div className="space-y-4 w-full">
                                            {[
                                                { label: "Professionalism", value: (review as any).ratingProfessionalism },
                                                { label: "Timeliness", value: (review as any).ratingTimeliness },
                                                { label: "Quality of Work", value: (review as any).ratingQualityOfWork },
                                                { label: "Communication", value: (review as any).ratingCommunication },
                                            ].map((cat) => (
                                                <div key={cat.label} className="space-y-1.5">
                                                    <div className="flex justify-between text-[12px] font-bold uppercase tracking-wider text-slate-400">
                                                        <span>{cat.label}</span>
                                                        <span className="text-slate-900">{cat.value || 5}/5</span>
                                                    </div>
                                                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                        <div
                                                            className="h-full bg-blue-500 rounded-full"
                                                            style={{ width: `${((cat.value || 5) / 5) * 100}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <Separator className="bg-slate-50" />

                                        {/* Comment Section */}
                                        <div className="space-y-2">
                                            <p className="text-[12px] font-bold uppercase tracking-wider text-slate-400">Review Description</p>
                                            <p className="text-slate-700 italic text-[17px] leading-relaxed">
                                                &quot;{review.comment}&quot;
                                            </p>
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })()}

                        {/* CLIENT REVIEW CARD (From Freelancer about Client) */}
                        {isCompleted && order.clientReview && (() => {
                            const rev = order.clientReview as any;
                            const avgRating = (
                                (rev.ratingRequirements || 5) +
                                (rev.ratingCommunication || 5) +
                                (rev.ratingCollaboration || 5) +
                                (rev.ratingPaymentPromptness || 5)
                            ) / 4;

                            return (
                                <Card className="bg-white border-slate-200 shadow-sm overflow-hidden max-w-2xl mx-auto mt-6">
                                    <CardHeader className="bg-slate-50/50 py-3 px-6">
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold text-sm text-slate-900">
                                                {isFreelancer ? "Your Review" : "Freelancer Review"}
                                            </span>
                                            <div className="flex items-center gap-0.5">
                                                {[1, 2, 3, 4, 5].map((star) => {
                                                    const isFull = star <= Math.floor(avgRating);
                                                    const isHalf = !isFull && star <= Math.ceil(avgRating) && (avgRating % 1 >= 0.25 && avgRating % 1 < 0.75);
                                                    const isPartiallyFull = !isFull && !isHalf && star <= Math.ceil(avgRating) && avgRating % 1 >= 0.75;

                                                    const fillPercent = star <= avgRating ? 100 : (star - 1 < avgRating ? (avgRating % 1) * 100 : 0);

                                                    return (
                                                        <div key={star} className="relative">
                                                            <Star className="w-3.5 h-3.5 text-slate-200" />
                                                            {fillPercent > 0 && (
                                                                <div
                                                                    className="absolute inset-0 overflow-hidden"
                                                                    style={{ width: `${fillPercent}%` }}
                                                                >
                                                                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                                <span className="text-[11px] font-bold text-amber-600 ml-1">
                                                    {avgRating.toFixed(1)}
                                                </span>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="px-6 pt-0 pb-5 space-y-4">
                                        {/* Author & Date Section */}
                                        <div className="flex items-center gap-3">
                                            <Avatar className="w-10 h-10 border border-slate-100">
                                                <AvatarImage src={order.seller?.avatarUrl || ""} />
                                                <AvatarFallback className="bg-slate-100 text-slate-400 font-bold text-xs">
                                                    {order.seller?.username?.charAt(0).toUpperCase() || "U"}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div>
                                                <p className="text-sm font-bold text-slate-900 leading-none">
                                                    {order.seller?.username || "Freelancer"}
                                                </p>
                                                <p className="text-[14px] text-slate-500 mt-1.5">
                                                    {new Date(rev.createdAt).toLocaleDateString('en-GB', {
                                                        day: 'numeric',
                                                        month: 'short',
                                                        year: 'numeric'
                                                    })}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Category bars Section */}
                                        <div className="space-y-4 w-full">
                                            {[
                                                { label: "Clarity of Requirements", value: rev.ratingRequirements },
                                                { label: "Payment Timeliness", value: rev.ratingPaymentPromptness },
                                                { label: "Communication", value: rev.ratingCommunication },
                                                { label: "Professionalism", value: rev.ratingCollaboration },
                                            ].map((cat) => (
                                                <div key={cat.label} className="space-y-1.5">
                                                    <div className="flex justify-between text-[12px] font-bold uppercase tracking-wider text-slate-400">
                                                        <span>{cat.label}</span>
                                                        <span className="text-slate-900">{cat.value || 5}/5</span>
                                                    </div>
                                                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                        <div
                                                            className="h-full bg-blue-500 rounded-full"
                                                            style={{ width: `${((cat.value || 5) / 5) * 100}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <Separator className="bg-slate-50" />

                                        {/* Comment Section */}
                                        <div className="space-y-2">
                                            <p className="text-[12px] font-bold uppercase tracking-wider text-slate-400">Review Description</p>
                                            <p className="text-slate-700 italic text-[17px] leading-relaxed">
                                                &quot;{rev.comment}&quot;
                                            </p>
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })()}

                    </div>

                    {/* SIDEBAR */}
                    <div className="space-y-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-sm uppercase tracking-wider text-slate-500">
                                    {isFreelancer ? "Client" : "Freelancer"}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center overflow-hidden font-bold text-slate-500">
                                    {(isFreelancer ? order.buyer?.avatarUrl : order.seller?.avatarUrl) ? (
                                        <img
                                            src={isFreelancer ? order.buyer?.avatarUrl! : order.seller?.avatarUrl!}
                                            className="w-full h-full object-cover"
                                            alt="User avatar"
                                        />
                                    ) : (
                                        <User className="w-5 h-5" />
                                    )}
                                </div>
                                <div>
                                    <p className="font-bold text-slate-900">
                                        {isFreelancer ? order.buyer?.username : order.seller?.username}
                                    </p>

                                    <form action={async () => {
                                        "use server"
                                        await startConversation(isFreelancer ? order.buyerId : order.sellerId)
                                    }}>
                                        <button
                                            type="submit"
                                            className="text-blue-600 hover:underline text-xs flex items-center gap-1 mt-1 font-medium bg-transparent border-none p-0 cursor-pointer"
                                        >
                                            <MessageCircle className="w-3 h-3" />
                                            Send Message
                                        </button>
                                    </form>

                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardContent className="p-6">
                                <div className="flex justify-between items-center text-sm mb-2">
                                    <span className="text-slate-500">Project Budget</span>
                                    <ServicePriceDisplay price={order.price} size="md" />
                                </div>
                                <Separator className="my-2" />
                                <div className="flex justify-between items-center text-lg font-bold">
                                    <span>Total</span>
                                    <ServicePriceDisplay price={order.price} size="lg" />
                                </div>
                            </CardContent>
                        </Card>

                        {/* Dispute section based on revisions only needed for Service orders with limits */
                            isClient && !order.project && (order.revisionsRemaining === 0 || (order.revisionsRemaining !== -1 && order.revisionsRemaining === 0)) && !isDisputed && !isCancelled && (
                                <Card className="border-red-200 bg-red-50/50">
                                    <CardHeader className="pb-3 text-red-800">
                                        <div className="flex items-center gap-2">
                                            <AlertTriangle className="w-4 h-4" />
                                            <CardTitle className="text-sm font-bold">Raise Dispute</CardTitle>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <p className="text-xs text-red-700 leading-relaxed">
                                            You have used all your revisions. If you are unsatisfied, you can open a dispute.
                                        </p>
                                        <form action={raiseServiceDispute} className="space-y-3">
                                            <input type="hidden" name="orderId" value={order.id} />
                                            <div className="space-y-1">
                                                <Label htmlFor="dispute-reason-sidebar" className="text-[10px] font-bold uppercase text-red-400">Reason</Label>
                                                <Textarea
                                                    id="dispute-reason-sidebar"
                                                    name="reason"
                                                    placeholder="Why are you disputing?"
                                                    className="min-h-[80px] text-sm bg-white border-red-200 focus:border-red-500 rounded-lg resize-none"
                                                    required
                                                />
                                            </div>
                                            <Button type="submit" className="w-full bg-red-600 hover:bg-red-700 text-white font-bold text-xs h-9 rounded-lg transition-all active:scale-95">
                                                Raise Formal Dispute
                                            </Button>
                                        </form>
                                    </CardContent>
                                </Card>
                            )}
                    </div>

                </div>
            </div>
        </div >
    )
}
