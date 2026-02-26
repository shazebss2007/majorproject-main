
import { auth } from "@/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import Link from "next/link"
import { format } from "date-fns"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ArrowLeft, User } from "lucide-react"
import { Price } from "@/components/Price"

export const dynamic = 'force-dynamic'

const NEGOTIATION_STATUS_DISPLAY: Record<string, { label: string; color: string }> = {
    SCOPE_PENDING: { label: "Scope Pending", color: "bg-amber-50 text-amber-700 border-amber-200" },
    SCOPE_CHANGE_REQUESTED: { label: "Scope In Review", color: "bg-blue-50 text-blue-700 border-blue-200" },
    SCOPE_CONFIRMED: { label: "Scope Confirmed", color: "bg-teal-50 text-teal-700 border-teal-200" },
    EXEC_PENDING: { label: "Terms Pending", color: "bg-amber-50 text-amber-700 border-amber-200" },
    EXEC_COUNTER_SENT: { label: "Counter Sent", color: "bg-blue-50 text-blue-700 border-blue-200" },
    EXEC_WAITING_CONFIRMATION: { label: "Awaiting Confirm", color: "bg-purple-50 text-purple-700 border-purple-200" },
    CONFIRMED: { label: "Confirmed ✓", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    REJECTED: { label: "Rejected", color: "bg-red-50 text-red-700 border-red-200" },
}

export default async function NegotiationDetailsPage({ params }: { params: Promise<{ jobId: string }> }) {
    const session = await auth()
    if (!session?.user) redirect("/api/auth/signin")

    const { jobId } = await params

    const job = await db.job.findUnique({
        where: { id: jobId },
    })

    const applications = job ? await db.jobApplication.findMany({
        where: {
            jobId,
            status: { in: ['SHORTLISTED', 'ACCEPTED'] }
        },
        include: { freelancer: true },
        orderBy: { updatedAt: 'desc' }
    }) : []

    const negotiations = applications.length > 0 ? await db.negotiation.findMany({
        where: { applicationId: { in: applications.map(a => a.id) } },
        include: {
            scopeVersions: { where: { isActive: true }, take: 1 },
            executionVersions: { where: { isActive: true }, take: 1 }
        }
    }) : []

    // Map negotiation by applicationId for quick lookup
    const negByAppId = Object.fromEntries(negotiations.map((n: typeof negotiations[number]) => [n.applicationId, n]))

    if (!job) {
        return (
            <div className="flex flex-col items-center justify-center p-10">
                <h2 className="text-xl font-semibold text-slate-900 tracking-tight">Job Not Found</h2>
                <Button asChild variant="link" className="mt-4 text-indigo-600 hover:text-indigo-700">
                    <Link href="/dashboard/proposals/negotiation">Back to Negotiation</Link>
                </Button>
            </div>
        )
    }

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <div className="flex flex-col gap-4">
                <Link
                    href="/dashboard/proposals/negotiation"
                    className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-2 w-fit"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Negotiations
                </Link>

                <div className="flex items-start justify-between border-b pb-4">
                    <div className="space-y-1">
                        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{job.title}</h1>
                        <p className="text-muted-foreground">Detailed view of shortlisted candidates and negotiation status.</p>
                    </div>
                </div>
            </div>

            <Card className="border-none bg-white/50 backdrop-blur-sm overflow-hidden ring-1 ring-slate-200/50 shadow-sm">
                <CardHeader className="px-6 py-5 border-b bg-white">
                    <CardTitle className="text-lg font-semibold text-slate-800">Negotiation Pipeline</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    {applications.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
                            <p className="text-lg font-medium text-slate-900">No active negotiations</p>
                            <p>No proposals are currently in the negotiation phase for this job.</p>
                        </div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50/50 hover:bg-slate-50/50 border-b">
                                    <TableHead className="py-4 px-6 font-medium text-slate-600 uppercase tracking-wider text-[11px]">Freelancer</TableHead>
                                    <TableHead className="py-4 text-slate-600 uppercase tracking-wider text-[11px]">Current Offer</TableHead>
                                    <TableHead className="py-4 text-slate-600 uppercase tracking-wider text-[11px]">Payment Structure</TableHead>
                                    <TableHead className="py-4 text-slate-600 uppercase tracking-wider text-[11px]">Timeline</TableHead>
                                    <TableHead className="py-4 text-slate-600 uppercase tracking-wider text-[11px]">Status</TableHead>
                                    <TableHead className="py-4 text-slate-600 uppercase tracking-wider text-[11px]">Waiting On</TableHead>
                                    <TableHead className="py-4 text-slate-600 uppercase tracking-wider text-[11px]">Last Updated</TableHead>
                                    <TableHead className="py-4 text-slate-600 uppercase tracking-wider text-[11px]">Version</TableHead>
                                    <TableHead className="text-center py-4 px-6 text-slate-600 uppercase tracking-wider text-[11px]">Action</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {applications.map((app) => {
                                    const neg = negByAppId[app.id]
                                    const negStatus = neg?.status ?? 'SCOPE_PENDING'
                                    const statusDisplay = NEGOTIATION_STATUS_DISPLAY[negStatus] ?? NEGOTIATION_STATUS_DISPLAY['SCOPE_PENDING']

                                    // Determine active version number
                                    const scopeV = neg?.scopeVersions?.[0]?.versionNumber
                                    const execV = neg?.executionVersions?.[0]?.versionNumber
                                    const versionLabel = execV ? `S${scopeV ?? 1}/E${execV}` : `S${scopeV ?? '—'}`

                                    // Determine waiting on
                                    const waitingOn = negStatus.includes('FREELANCER') || negStatus === 'SCOPE_PENDING' || negStatus === 'EXEC_PENDING'
                                        ? 'Freelancer'
                                        : negStatus === 'SCOPE_CHANGE_REQUESTED' || negStatus === 'EXEC_COUNTER_SENT'
                                            ? 'Client'
                                            : 'Both'

                                    return (
                                        <TableRow key={app.id} className="group hover:bg-slate-50/40 transition-colors border-b last:border-0 text-[14px]">
                                            <TableCell className="py-5 px-6">
                                                <div className="flex items-center gap-3">
                                                    <Avatar className="h-9 w-9 border border-slate-100 shadow-sm overflow-hidden rounded-full">
                                                        <AvatarImage src={app.freelancer.avatarUrl || ""} className="object-cover rounded-full" />
                                                        <AvatarFallback className="bg-slate-100 text-slate-600 text-[10px] rounded-full">
                                                            {app.freelancer.username.slice(0, 2).toUpperCase()}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <span className="font-semibold text-slate-900">{app.freelancer.username}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="py-5">
                                                <div className="flex flex-col">
                                                    <Price amount={neg?.executionVersions?.[0]?.finalBudget ?? app.proposedBudget} className="font-bold text-slate-900" />
                                                    <span className="text-[10px] text-slate-400 font-medium">{job.budgetType === 'HOURLY' ? '/hr' : 'Total'}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="py-5">
                                                <Badge variant="secondary" className="bg-slate-100 text-slate-600 border-none font-medium px-2 py-0.5 rounded-full text-[12px]">
                                                    {neg?.executionVersions?.[0]?.paymentStructure ?? job.paymentStructure ?? '100%'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="py-5">
                                                <span className="font-medium text-slate-700">{app.estimatedDays} Days</span>
                                            </TableCell>
                                            <TableCell className="py-5">
                                                <Badge variant="outline" className={`font-semibold px-2 py-0.5 rounded-full text-[11px] uppercase tracking-wider ${statusDisplay.color}`}>
                                                    {statusDisplay.label}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="py-5">
                                                <div className="flex items-center gap-1.5 text-blue-600 font-semibold uppercase text-[11px]">
                                                    <User className="h-3 w-3" />
                                                    {waitingOn}
                                                </div>
                                            </TableCell>
                                            <TableCell className="py-5 text-slate-500 font-medium">
                                                {format(new Date(neg?.updatedAt ?? app.updatedAt), "MMM d, HH:mm")}
                                            </TableCell>
                                            <TableCell className="py-5 font-mono text-slate-400 font-bold text-[12px]">
                                                {versionLabel}
                                            </TableCell>
                                            <TableCell className="py-5 px-6">
                                                <div className="flex justify-center">
                                                    <Button
                                                        size="sm"
                                                        className={`font-bold h-8 px-4 rounded-lg text-[13px] border-none shadow-sm ${negStatus === 'CONFIRMED' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : negStatus === 'REJECTED' ? 'bg-slate-400 hover:bg-slate-500 text-white cursor-not-allowed' : 'bg-slate-900 hover:bg-black text-white'}`}
                                                        asChild
                                                        disabled={negStatus === 'REJECTED'}
                                                    >
                                                        <Link href={
                                                            negStatus === 'CONFIRMED'
                                                                ? '/dashboard/projects/active'
                                                                : ['SCOPE_CONFIRMED', 'EXEC_PENDING', 'EXEC_COUNTER_SENT', 'EXEC_WAITING_CONFIRMATION'].includes(negStatus)
                                                                    ? `/dashboard/proposals/negotiation/${app.jobId}/${app.id}/execution`
                                                                    : `/dashboard/proposals/negotiation/${app.jobId}/${app.id}/scope`
                                                        }>
                                                            {negStatus === 'CONFIRMED' ? 'View Project' : negStatus === 'REJECTED' ? 'Rejected' : 'Open Negotiation'}
                                                        </Link>
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    )
                                })}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
