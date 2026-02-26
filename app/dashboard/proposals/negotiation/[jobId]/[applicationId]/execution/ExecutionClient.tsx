"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
    ArrowLeft, Clock, CheckCircle2, AlertCircle, History,
    Plus, X, Loader2, PanelRightOpen, Calendar, DollarSign,
    Layers, Timer, FileCheck, Shield
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
    Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import { format } from "date-fns"
import {
    submitExecutionTerms,
    acceptExecutionTerms,
    finalConfirmNegotiation,
    rejectNegotiation,
    withdrawExecutionTerms,
} from "../../../actions"

interface Milestone {
    id?: string
    name: string
    amount: string
    deliveryDate: string
    releaseCondition: string
}

interface Phase {
    name: string
    date: string
}

interface ExecVersion {
    id: string
    versionNumber: number
    createdBy: string
    startDate: Date | null
    deadline: Date | null
    finalBudget: number
    paymentStructure: string
    advancePercent: number
    paymentTimeline: string
    hourlyRate: number | null
    maxHoursPerWeek: number | null
    estimatedHours: number | null
    paymentFrequency: string | null
    hourApprovalMethod: string | null
    milestones: any[]
    phases: any[]
    changeReason?: string | null
    isActive: boolean
    createdAt: Date
}

interface Props {
    negotiation: {
        id: string
        status: string
        execConfirmedByClient: boolean
        execConfirmedByFreelancer: boolean
        job: any
        client: { username: string; avatarUrl: string | null }
        freelancer: { username: string; avatarUrl: string | null }
        scopeVersions: any[]
        executionVersions: ExecVersion[]
    }
    role: "client" | "freelancer"
    userId: string
}

type PaymentStructure = "full" | "advance" | "milestone"

export default function ExecutionClient({ negotiation, role }: Props) {
    const router = useRouter()
    const [isPending, startTransition] = useTransition()

    const versions = negotiation.executionVersions
    const activeVersion = versions.find(v => v.isActive) ?? versions[0]
    const [selectedVersionId, setSelectedVersionId] = useState(activeVersion?.id ?? '')
    const [showVersionPanel, setShowVersionPanel] = useState(false)
    const [showAgreement, setShowAgreement] = useState(false)
    const [agreedToTerms, setAgreedToTerms] = useState(false)
    const [editMode, setEditMode] = useState(false)
    const [showRejectDialog, setShowRejectDialog] = useState(false)
    const [rejectionReason, setRejectionReason] = useState('')
    const [reasonForChange, setReasonForChange] = useState('')

    const currentVersion = versions.find(v => v.id === selectedVersionId) ?? activeVersion
    const isViewingOld = currentVersion && currentVersion.id !== activeVersion?.id

    const budgetType: "FIXED" | "HOURLY" = negotiation.job.budgetType ?? 'FIXED'
    const isConfirmed = negotiation.status === 'CONFIRMED'
    const isRejected = negotiation.status === 'REJECTED'
    const isWaiting = negotiation.status === 'EXEC_WAITING_CONFIRMATION'

    const myConfirmed = role === 'client'
        ? negotiation.execConfirmedByClient
        : negotiation.execConfirmedByFreelancer

    const IAmRequester = currentVersion?.createdBy === role
    const waitingOn = (() => {
        if (isWaiting) return "Both"
        if (isConfirmed || isRejected) return "—"
        if (myConfirmed) return role === 'client' ? 'Freelancer' : 'Client'
        return IAmRequester ? (role === 'client' ? 'Freelancer' : 'Client') : 'You'
    })()

    // ── Form Fields ──
    const [finalBudget, setFinalBudget] = useState(String(currentVersion?.finalBudget ?? negotiation.job.budget))
    const [paymentStructure, setPaymentStructure] = useState<PaymentStructure>((currentVersion?.paymentStructure as PaymentStructure) ?? 'full')
    const [advancePercent, setAdvancePercent] = useState(String(currentVersion?.advancePercent ?? 0))
    const [startDate, setStartDate] = useState(currentVersion?.startDate ? format(new Date(currentVersion.startDate), 'yyyy-MM-dd') : '')
    const [deadline, setDeadline] = useState(currentVersion?.deadline ? format(new Date(currentVersion.deadline), 'yyyy-MM-dd') : '')
    const [paymentTimeline, setPaymentTimeline] = useState(currentVersion?.paymentTimeline ?? '7days')
    const [hourlyRate, setHourlyRate] = useState(String(currentVersion?.hourlyRate ?? ''))
    const [maxHours, setMaxHours] = useState(String(currentVersion?.maxHoursPerWeek ?? ''))
    const [totalHours, setTotalHours] = useState(String(currentVersion?.estimatedHours ?? ''))
    const [payFrequency, setPayFrequency] = useState(currentVersion?.paymentFrequency ?? 'weekly')
    const [approvalMethod, setApprovalMethod] = useState(currentVersion?.hourApprovalMethod ?? 'timesheet')

    const [milestones, setMilestones] = useState<Milestone[]>(
        currentVersion?.milestones.map(m => ({
            id: m.id, name: m.name, amount: String(m.amount),
            deliveryDate: m.deliveryDate ? format(new Date(m.deliveryDate), 'yyyy-MM-dd') : '',
            releaseCondition: m.releaseCondition ?? ''
        })) ?? []
    )
    const [phases, setPhases] = useState<Phase[]>(
        Array.isArray(currentVersion?.phases) ? currentVersion.phases : []
    )

    const budget = parseFloat(finalBudget) || 0
    const advPct = parseFloat(advancePercent) || 0
    const advanceAmount = ((advPct / 100) * budget).toFixed(2)
    const finalAmount = (budget - parseFloat(advanceAmount)).toFixed(2)
    const milestoneTotal = milestones.reduce((s, m) => s + (parseFloat(m.amount) || 0), 0)
    const milestoneValid = milestones.length === 0 || Math.abs(milestoneTotal - budget) < 0.01

    const scopeVersion = negotiation.scopeVersions?.[0]
    const revisionLimit = scopeVersion?.revisions ?? 3

    // ── Status Display ──
    const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
        SCOPE_PENDING: { label: "Scope Pending", color: "bg-blue-50 text-blue-700 border-blue-200", icon: <Clock className="h-3 w-3" /> },
        SCOPE_CONFIRMED: { label: "Awaiting Terms", color: "bg-amber-50 text-amber-700 border-amber-200", icon: <Clock className="h-3 w-3" /> },
        EXEC_PENDING: { label: "Awaiting Terms", color: "bg-amber-50 text-amber-700 border-amber-200", icon: <Clock className="h-3 w-3" /> },
        EXEC_COUNTER_SENT: { label: "Counter Offer Sent", color: "bg-blue-50 text-blue-700 border-blue-200", icon: <AlertCircle className="h-3 w-3" /> },
        EXEC_WAITING_CONFIRMATION: { label: "Waiting Final Confirmation", color: "bg-purple-50 text-purple-700 border-purple-200", icon: <Clock className="h-3 w-3" /> },
        CONFIRMED: { label: "Confirmed ✓", color: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: <CheckCircle2 className="h-3 w-3" /> },
        REJECTED: { label: "Rejected", color: "bg-red-50 text-red-700 border-red-200", icon: <X className="h-3 w-3" /> },
    }
    const cfg = statusConfig[negotiation.status] ?? statusConfig['EXEC_PENDING']

    // ── Handlers ──
    const handleSubmitCounter = () => {
        startTransition(async () => {
            try {
                await submitExecutionTerms(negotiation.id, {
                    startDate: startDate || undefined,
                    deadline: deadline || undefined,
                    finalBudget: budget,
                    paymentStructure,
                    advancePercent: advPct,
                    paymentTimeline,
                    hourlyRate: hourlyRate ? parseFloat(hourlyRate) : undefined,
                    maxHoursPerWeek: maxHours ? parseInt(maxHours) : undefined,
                    estimatedHours: totalHours ? parseInt(totalHours) : undefined,
                    paymentFrequency: payFrequency,
                    hourApprovalMethod: approvalMethod,
                    changeReason: reasonForChange,
                    milestones: milestones.map(m => ({
                        name: m.name, amount: parseFloat(m.amount) || 0,
                        deliveryDate: m.deliveryDate || undefined,
                        releaseCondition: m.releaseCondition || undefined,
                    })),
                    phases,
                })
                setEditMode(false)
                setReasonForChange('')
                toast.success("Counter offer submitted.")
                router.refresh()
            } catch (e: any) { toast.error(e.message) }
        })
    }

    const handleAccept = () => {
        startTransition(async () => {
            try {
                const result = await acceptExecutionTerms(negotiation.id)
                if (result.bothConfirmed) {
                    setShowAgreement(true)
                    toast.success("Both parties accepted. Review the agreement summary.")
                } else {
                    toast.success("Terms accepted. Waiting for the other party.")
                    router.refresh()
                }
            } catch (e: any) { toast.error(e.message) }
        })
    }

    const handleFinalConfirm = () => {
        startTransition(async () => {
            try { await finalConfirmNegotiation(negotiation.id) }
            catch (e: any) { toast.error(e.message) }
        })
    }

    const handleReject = () => setShowRejectDialog(true)

    const handleConfirmReject = () => {
        if (!rejectionReason) { toast.error("Please provide a reason"); return }
        startTransition(async () => {
            try {
                await rejectNegotiation(negotiation.id, rejectionReason)
                toast.success(role === 'client' ? "Candidate rejected" : "Negotiation withdrawn")
                router.push(`/dashboard/proposals/negotiation/${negotiation.job.id}`)
            } catch (e: any) { toast.error(e.message) }
        })
    }

    const handleWithdraw = () => {
        startTransition(async () => {
            try {
                await withdrawExecutionTerms(negotiation.id)
                toast.success("Terms withdrawn")
                setEditMode(false)
                router.refresh()
            } catch (e: any) { toast.error(e.message) }
        })
    }

    const isEditable = editMode && !isConfirmed && !isRejected && !myConfirmed

    const payStructureLabel = (s: string) =>
        s === 'full' ? '100% on Completion' : s === 'advance' ? `${advancePercent}% Advance + Final` : 'Milestone-Based'

    return (
        <div className="min-h-screen bg-slate-50/60 pb-28">
            {/* ═══ 1️⃣ HEADER ═══ */}
            <div className="bg-white border-b border-slate-200 sticky top-0 z-40">
                <div className="max-w-5xl mx-auto px-6 py-4 flex items-center gap-4">
                    <Link href={`../scope`} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors">
                        <ArrowLeft className="h-4 w-4" />
                        Back to Scope
                    </Link>
                    <div className="h-5 w-px bg-slate-200" />
                    <div className="flex-1 min-w-0">
                        <h1 className="font-bold text-slate-900 text-lg truncate">{negotiation.job.title}</h1>
                        <p className="text-sm text-slate-500">
                            with <span className="font-semibold text-slate-700">{role === 'client' ? negotiation.freelancer.username : negotiation.client.username}</span>
                        </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                        <Badge variant="outline" className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ${cfg.color}`}>
                            {cfg.icon}{cfg.label}
                        </Badge>
                        <Badge variant="outline" className="px-2.5 py-1 text-[11px] font-bold text-slate-600 uppercase">
                            v{currentVersion?.versionNumber ?? 1}
                        </Badge>
                        <Badge variant="outline" className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${waitingOn === 'You' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>
                            Waiting: {waitingOn}
                        </Badge>
                    </div>
                </div>
            </div>

            {/* ── Step Indicator ── */}
            <div className="max-w-5xl mx-auto px-6 pt-6 pb-2">
                <div className="flex items-center gap-2">
                    <span className="flex items-center gap-2 text-sm font-semibold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full">
                        <CheckCircle2 className="h-4 w-4" />Scope Confirmed
                    </span>
                    <div className="h-px flex-1 bg-slate-200" />
                    <span className="flex items-center gap-2 text-sm font-semibold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-full">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white text-[10px] font-black">2</span>
                        Execution & Payment — HOW & WHEN
                    </span>
                </div>
            </div>

            {/* ═══ MAIN CONTENT ═══ */}
            <div className="max-w-5xl mx-auto px-6 py-4 flex gap-5">
                {/* Left Content */}
                <div className={`flex-1 space-y-5 transition-all ${showVersionPanel ? 'mr-0' : ''}`}>

                    {/* Read-only warning for old versions */}
                    {isViewingOld && (
                        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-3">
                            <History className="h-4 w-4 text-amber-500 flex-shrink-0" />
                            <p className="text-sm text-amber-700 font-medium">Viewing version {currentVersion?.versionNumber} (read-only). <button onClick={() => setSelectedVersionId(activeVersion?.id ?? '')} className="underline font-bold hover:text-amber-900">Return to active version</button></p>
                        </div>
                    )}

                    {/* My confirmation status */}
                    {!isConfirmed && !isRejected && myConfirmed && (
                        <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl flex items-center gap-3">
                            <CheckCircle2 className="h-4 w-4 text-blue-500 flex-shrink-0" />
                            <p className="text-sm text-blue-700 font-medium">You have accepted the terms. Waiting for the other party.</p>
                        </div>
                    )}

                    {/* Change reason banner */}
                    {!editMode && currentVersion?.changeReason && (
                        <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-xl flex items-start gap-3">
                            <AlertCircle className="h-5 w-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                            <div>
                                <p className="text-[11px] font-black text-indigo-800 uppercase tracking-widest">Clarification from {currentVersion.createdBy}</p>
                                <p className="text-sm text-indigo-700 mt-1 italic font-medium leading-relaxed">"{currentVersion.changeReason}"</p>
                            </div>
                        </div>
                    )}

                    {/* ═══ 2️⃣ TIMELINE ═══ */}
                    <Card className="shadow-sm border-slate-200">
                        <CardHeader className="py-3 px-5">
                            <CardTitle className="text-base font-semibold text-slate-800 flex items-center gap-2">
                                <Calendar className="h-4 w-4 text-slate-400" />Timeline
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pb-4 px-5 pt-0">
                            <div className="grid grid-cols-2 gap-5">
                                <div className="space-y-1.5">
                                    <Label className="text-[12px] text-slate-500 uppercase tracking-wider font-semibold">Project Start Date</Label>
                                    <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} disabled={!isEditable} className="h-10 text-sm border-slate-200 bg-slate-50 focus:bg-white" />
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-[12px] text-slate-500 uppercase tracking-wider font-semibold">Final Deadline</Label>
                                    <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} disabled={!isEditable} className="h-10 text-sm border-slate-200 bg-slate-50 focus:bg-white" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* ═══ 3️⃣ FINANCIAL TERMS ═══ */}
                    <Card className="shadow-sm border-slate-200">
                        <CardHeader className="py-3 px-5">
                            <CardTitle className="text-base font-semibold text-slate-800 flex items-center gap-2">
                                <DollarSign className="h-4 w-4 text-slate-400" />Financial Terms
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pb-4 px-5 pt-0 space-y-6">
                            {budgetType === 'FIXED' ? (
                                <>
                                    {/* Final Budget */}
                                    <div className="space-y-1.5">
                                        <Label className="text-[12px] text-slate-500 uppercase tracking-wider font-semibold">Final Budget</Label>
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-sm">₹</span>
                                            <Input type="number" value={finalBudget} onChange={(e) => setFinalBudget(e.target.value)} disabled={!isEditable} className="h-10 pl-7 text-sm border-slate-200 bg-slate-50 focus:bg-white font-semibold" />
                                        </div>
                                    </div>

                                    {/* Payment Structure Cards */}
                                    <div className="space-y-2">
                                        <Label className="text-[12px] text-slate-500 uppercase tracking-wider font-semibold">Payment Structure</Label>
                                        <div className="grid grid-cols-3 gap-3">
                                            {([
                                                { key: "full" as const, title: "100% After Completion", desc: "Pay after all work is delivered", icon: <FileCheck className="h-5 w-5" /> },
                                                { key: "advance" as const, title: "Advance + Final", desc: "Split upfront & final payment", icon: <Layers className="h-5 w-5" /> },
                                                { key: "milestone" as const, title: "Milestone-Based", desc: "Pay per completed milestone", icon: <Shield className="h-5 w-5" /> },
                                            ]).map((opt) => (
                                                <div key={opt.key}
                                                    onClick={() => { if (isEditable) setPaymentStructure(opt.key) }}
                                                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${paymentStructure === opt.key
                                                        ? "border-indigo-500 bg-indigo-50 shadow-sm shadow-indigo-100"
                                                        : "border-slate-200 bg-white hover:border-slate-300"
                                                        } ${!isEditable ? "cursor-not-allowed opacity-70" : ""}`}>
                                                    <div className={`mb-2 ${paymentStructure === opt.key ? 'text-indigo-600' : 'text-slate-400'}`}>{opt.icon}</div>
                                                    <p className="font-bold text-sm text-slate-800">{opt.title}</p>
                                                    <p className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Advance + Final */}
                                    {paymentStructure === 'advance' && (
                                        <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                                            <div className="space-y-1.5">
                                                <Label className="text-[12px] text-slate-500 uppercase tracking-wider font-semibold">Advance Percentage</Label>
                                                <Input type="number" min={0} max={100} value={advancePercent} onChange={(e) => setAdvancePercent(e.target.value)} disabled={!isEditable} className="h-9 text-sm border-slate-200 bg-white w-36" />
                                            </div>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                                    <p className="text-[11px] text-amber-600 font-semibold uppercase tracking-wider">Advance Amount</p>
                                                    <p className="text-lg font-black text-amber-800">₹{advanceAmount}</p>
                                                </div>
                                                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                                                    <p className="text-[11px] text-emerald-600 font-semibold uppercase tracking-wider">Final Amount</p>
                                                    <p className="text-lg font-black text-emerald-800">₹{finalAmount}</p>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Milestone Table */}
                                    {paymentStructure === 'milestone' && (
                                        <div className="space-y-3">
                                            <div className="overflow-x-auto rounded-xl border border-slate-200">
                                                <table className="w-full text-sm">
                                                    <thead>
                                                        <tr className="bg-slate-50 border-b border-slate-200">
                                                            {["Milestone Name", "Amount", "Delivery Date", "Release Condition"].map(h => (
                                                                <th key={h} className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-semibold">{h}</th>
                                                            ))}
                                                            {isEditable && <th className="px-4 py-3 w-10" />}
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {milestones.map((m, i) => (
                                                            <tr key={i} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                                                                <td className="px-4 py-2.5"><Input value={m.name} onChange={(e) => setMilestones(p => p.map((x, idx) => idx === i ? { ...x, name: e.target.value } : x))} disabled={!isEditable} className="h-8 text-[13px] border-slate-200 bg-transparent" placeholder={`Milestone ${i + 1}`} /></td>
                                                                <td className="px-4 py-2.5"><div className="relative"><span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-semibold">₹</span><Input type="number" value={m.amount} onChange={(e) => setMilestones(p => p.map((x, idx) => idx === i ? { ...x, amount: e.target.value } : x))} disabled={!isEditable} className="h-8 pl-5 text-[13px] border-slate-200 bg-transparent w-28" /></div></td>
                                                                <td className="px-4 py-2.5"><Input type="date" value={m.deliveryDate} onChange={(e) => setMilestones(p => p.map((x, idx) => idx === i ? { ...x, deliveryDate: e.target.value } : x))} disabled={!isEditable} className="h-8 text-[13px] border-slate-200 bg-transparent w-36" /></td>
                                                                <td className="px-4 py-2.5"><Input value={m.releaseCondition} onChange={(e) => setMilestones(p => p.map((x, idx) => idx === i ? { ...x, releaseCondition: e.target.value } : x))} disabled={!isEditable} className="h-8 text-[13px] border-slate-200 bg-transparent" /></td>
                                                                {isEditable && <td className="px-4 py-2.5"><button onClick={() => setMilestones(p => p.filter((_, idx) => idx !== i))} className="p-1 rounded text-slate-400 hover:text-red-500 hover:bg-red-50"><X className="h-4 w-4" /></button></td>}
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                {isEditable && (
                                                    <Button size="sm" variant="ghost" className="h-8 px-3 text-[12px] text-indigo-600 hover:bg-indigo-50 gap-1.5" onClick={() => setMilestones(p => [...p, { name: '', amount: '', deliveryDate: '', releaseCondition: '' }])}>
                                                        <Plus className="h-3.5 w-3.5" />Add Milestone
                                                    </Button>
                                                )}
                                                <div className={`text-sm font-bold ml-auto ${milestoneValid ? "text-emerald-600" : "text-red-500"}`}>
                                                    ₹{milestoneTotal.toLocaleString()} / ₹{budget.toLocaleString()} {!milestoneValid && "⚠ Must match budget"}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </>
                            ) : (
                                /* ── Hourly ── */
                                <div className="grid grid-cols-2 gap-5">
                                    {[
                                        { label: "Hourly Rate", value: hourlyRate, setter: setHourlyRate, prefix: "₹" },
                                        { label: "Max Hours / Week", value: maxHours, setter: setMaxHours },
                                        { label: "Estimated Total Hours", value: totalHours, setter: setTotalHours },
                                    ].map(({ label, value, setter, prefix }) => (
                                        <div key={label} className="space-y-1.5">
                                            <Label className="text-[12px] text-slate-500 uppercase tracking-wider font-semibold">{label}</Label>
                                            <div className="relative">
                                                {prefix && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-sm">{prefix}</span>}
                                                <Input type="number" value={value} onChange={(e) => setter(e.target.value)} disabled={!isEditable} className={`h-10 text-sm border-slate-200 bg-slate-50 focus:bg-white ${prefix ? 'pl-7' : ''}`} />
                                            </div>
                                        </div>
                                    ))}
                                    <div className="space-y-1.5">
                                        <Label className="text-[12px] text-slate-500 uppercase tracking-wider font-semibold">Payment Frequency</Label>
                                        <Select value={payFrequency} onValueChange={setPayFrequency} disabled={!isEditable}>
                                            <SelectTrigger className="h-10 text-sm border-slate-200 bg-slate-50"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="weekly">Weekly</SelectItem>
                                                <SelectItem value="biweekly">Bi-Weekly</SelectItem>
                                                <SelectItem value="monthly">Monthly</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-[12px] text-slate-500 uppercase tracking-wider font-semibold">Hour Approval Method</Label>
                                        <Select value={approvalMethod} onValueChange={setApprovalMethod} disabled={!isEditable}>
                                            <SelectTrigger className="h-10 text-sm border-slate-200 bg-slate-50"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="timesheet">Timesheet</SelectItem>
                                                <SelectItem value="screenshot">Screenshots</SelectItem>
                                                <SelectItem value="manual">Manual Approval</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Counter Reason (if editing) */}
                    {editMode && (
                        <Card className="shadow-sm border-indigo-200 bg-indigo-50/30">
                            <CardHeader className="py-3 px-5">
                                <CardTitle className="text-sm font-bold text-indigo-900 uppercase tracking-tight">Clarify your changes (Optional)</CardTitle>
                            </CardHeader>
                            <CardContent className="pb-4 px-5 pt-0">
                                <Textarea className="resize-none min-h-[80px] text-sm bg-white border-indigo-100 focus:border-indigo-300 ring-indigo-50" placeholder="Explain why you are requesting these execution terms..." value={reasonForChange} onChange={(e) => setReasonForChange(e.target.value)} />
                            </CardContent>
                        </Card>
                    )}

                    {/* ═══ 4️⃣ DEVELOPMENT PLAN ═══ */}
                    {budgetType === 'FIXED' && paymentStructure === 'milestone' ? (
                        <Card className="shadow-sm border-slate-200">
                            <CardHeader className="py-3 px-5">
                                <CardTitle className="text-base font-semibold text-slate-800 flex items-center gap-2">
                                    <Layers className="h-4 w-4 text-slate-400" />Development Plan
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pb-4 px-5 pt-0">
                                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                                    <p className="text-sm text-emerald-700 font-medium">Milestones act as your development plan automatically. No separate phase table needed.</p>
                                </div>
                            </CardContent>
                        </Card>
                    ) : (
                        <Card className="shadow-sm border-slate-200">
                            <CardHeader className="py-3 px-5">
                                <CardTitle className="text-base font-semibold text-slate-800 flex items-center gap-2">
                                    <Layers className="h-4 w-4 text-slate-400" />
                                    {budgetType === 'HOURLY' ? 'Optional Checkpoints' : 'Development Plan'}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pb-4 px-5 pt-0 space-y-3">
                                <div className="overflow-x-auto rounded-xl border border-slate-200">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="bg-slate-50 border-b border-slate-200">
                                                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-semibold">{budgetType === 'HOURLY' ? 'Checkpoint Name' : 'Phase Name'}</th>
                                                <th className="text-left px-4 py-3 text-[11px] text-slate-500 uppercase tracking-wider font-semibold">{budgetType === 'HOURLY' ? 'Expected Date' : 'Submission Date'}</th>
                                                {isEditable && <th className="px-4 py-3 w-10" />}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {phases.map((ph, i) => (
                                                <tr key={i} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                                                    <td className="px-4 py-2.5"><Input value={ph.name} onChange={(e) => setPhases(p => p.map((x, idx) => idx === i ? { ...x, name: e.target.value } : x))} disabled={!isEditable} className="h-8 text-[13px] border-slate-200 bg-transparent" placeholder={`${budgetType === 'HOURLY' ? 'Checkpoint' : 'Phase'} ${i + 1}`} /></td>
                                                    <td className="px-4 py-2.5"><Input type="date" value={ph.date} onChange={(e) => setPhases(p => p.map((x, idx) => idx === i ? { ...x, date: e.target.value } : x))} disabled={!isEditable} className="h-8 text-[13px] border-slate-200 bg-transparent w-40" /></td>
                                                    {isEditable && <td className="px-4 py-2.5"><button onClick={() => setPhases(p => p.filter((_, idx) => idx !== i))} className="p-1 rounded text-slate-400 hover:text-red-500 hover:bg-red-50"><X className="h-4 w-4" /></button></td>}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                {isEditable && (
                                    <Button size="sm" variant="ghost" className="h-8 px-3 text-[12px] text-indigo-600 hover:bg-indigo-50 gap-1.5" onClick={() => setPhases(p => [...p, { name: '', date: '' }])}>
                                        <Plus className="h-3.5 w-3.5" />Add {budgetType === 'HOURLY' ? 'Checkpoint' : 'Phase'}
                                    </Button>
                                )}
                            </CardContent>
                        </Card>
                    )}

                    {/* ═══ 5️⃣ PAYMENT TIMELINE ═══ */}
                    <Card className="shadow-sm border-slate-200">
                        <CardHeader className="py-3 px-5">
                            <CardTitle className="text-base font-semibold text-slate-800 flex items-center gap-2">
                                <Timer className="h-4 w-4 text-slate-400" />Payment Release Timeline
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pb-4 px-5 pt-0">
                            <Select value={paymentTimeline} onValueChange={setPaymentTimeline} disabled={!isEditable}>
                                <SelectTrigger className="h-10 w-[220px] text-sm border-slate-200 bg-slate-50"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="24h">Within 24 Hours</SelectItem>
                                    <SelectItem value="3days">Within 3 Days</SelectItem>
                                    <SelectItem value="7days">Within 7 Days</SelectItem>
                                </SelectContent>
                            </Select>
                        </CardContent>
                    </Card>

                    {/* Confirmed Banner */}
                    {isConfirmed && (
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0" />
                            <div>
                                <p className="font-bold text-emerald-800">Agreement Confirmed — Project workspace created!</p>
                                <p className="text-xs text-emerald-600 mt-0.5">All negotiation versions are locked. The project is now active.</p>
                            </div>
                            <Button className="ml-auto bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-9 px-5 text-sm rounded-lg flex-shrink-0" asChild>
                                <Link href="/dashboard/projects/active">View Project →</Link>
                            </Button>
                        </div>
                    )}
                </div>

                {/* ═══ 6️⃣ VERSION PANEL (Side Panel) ═══ */}
                {showVersionPanel && (
                    <div className="w-72 flex-shrink-0 sticky top-20 self-start">
                        <Card className="shadow-sm border-slate-200">
                            <CardHeader className="py-3 px-4 flex flex-row items-center justify-between">
                                <CardTitle className="text-sm font-bold text-slate-800">Version History</CardTitle>
                                <button onClick={() => setShowVersionPanel(false)} className="p-1 rounded hover:bg-slate-100"><X className="h-4 w-4 text-slate-400" /></button>
                            </CardHeader>
                            <CardContent className="px-4 pb-4 pt-0 space-y-2">
                                {versions.map((v) => (
                                    <div key={v.id}
                                        className={`p-3 rounded-xl border cursor-pointer transition-all ${selectedVersionId === v.id ? "border-indigo-300 bg-indigo-50" : "border-slate-200 hover:border-slate-300"}`}
                                        onClick={() => setSelectedVersionId(v.id)}>
                                        <div className="flex items-center justify-between mb-1">
                                            <Badge variant="outline" className="font-bold text-slate-700 text-[11px] px-1.5 py-0.5">v{v.versionNumber}</Badge>
                                            {v.isActive && <Badge className="bg-indigo-600 text-white text-[9px] px-1.5 py-0.5 rounded-full">Active</Badge>}
                                        </div>
                                        <p className="text-[12px] font-medium text-slate-700">By {v.createdBy} · {format(new Date(v.createdAt), "MMM d, hh:mm a")}</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">₹{v.finalBudget.toLocaleString()} — {v.paymentStructure}</p>
                                        {v.startDate && <p className="text-[10px] text-slate-400 mt-0.5">{format(new Date(v.startDate), "MMM d")} → {v.deadline ? format(new Date(v.deadline), "MMM d") : 'TBD'}</p>}
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>

            {/* ═══ 7️⃣ STICKY ACTION BAR ═══ */}
            {!isConfirmed && !isRejected && (
                <div className="fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur border-t border-slate-200 shadow-2xl">
                    <div className="max-w-5xl mx-auto px-6 py-3 flex items-center justify-between gap-3">
                        <div className="flex flex-col">
                            <p className="text-[12px] text-slate-400 font-medium flex items-center gap-1.5">
                                <Clock className="h-3.5 w-3.5" />v{currentVersion?.versionNumber} by {currentVersion?.createdBy}
                            </p>
                            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-tight mt-0.5">
                                {isWaiting ? "Ready for Final Confirmation" : myConfirmed ? "Waiting on Other Party" : IAmRequester ? "Waiting on Other Party" : "Waiting on You"}
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            {/* Version Panel Toggle */}
                            <Button size="sm" variant="outline" className="h-9 px-3 text-[12px] border-slate-200 gap-1.5" onClick={() => setShowVersionPanel(v => !v)}>
                                <PanelRightOpen className="h-3.5 w-3.5" />
                                {showVersionPanel ? 'Hide' : 'Versions'}
                            </Button>

                            <div className="h-5 w-px bg-slate-200" />

                            {editMode ? (
                                <>
                                    <Button size="sm" variant="outline" className="h-9 px-4 text-sm" onClick={() => setEditMode(false)} disabled={isPending}>Cancel</Button>
                                    <Button size="sm" className="h-9 px-5 text-sm bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg border-none" onClick={handleSubmitCounter} disabled={isPending}>
                                        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit Counter Offer →"}
                                    </Button>
                                </>
                            ) : isWaiting ? (
                                /* Agreement Ready */
                                <>
                                    <Button size="sm" variant="outline" className="h-9 px-4 text-sm font-bold" onClick={() => setEditMode(true)} disabled={isPending}>
                                        Modify Terms
                                    </Button>
                                    <Button size="sm" className="h-9 px-6 text-sm font-bold bg-slate-900 hover:bg-black text-white rounded-lg border-none" onClick={() => setShowAgreement(true)} disabled={isPending}>
                                        Confirm & Start Project →
                                    </Button>
                                </>
                            ) : IAmRequester ? (
                                /* You Sent Changes */
                                <>
                                    <Button size="sm" variant="outline" className="h-9 px-4 text-sm font-bold text-amber-600 border-amber-200 hover:bg-amber-50" onClick={handleWithdraw} disabled={isPending}>
                                        Withdraw Changes
                                    </Button>
                                    <Button size="sm" variant="destructive" className="h-9 px-4 text-sm font-bold rounded-lg" onClick={handleReject} disabled={isPending}>
                                        Reject
                                    </Button>
                                </>
                            ) : !myConfirmed ? (
                                /* Waiting on You */
                                <>
                                    <Button size="sm" className="h-9 px-4 text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg border-none" onClick={handleAccept} disabled={isPending}>
                                        Accept Terms
                                    </Button>
                                    <Button size="sm" className="h-9 px-4 text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg border-none" onClick={() => setEditMode(true)} disabled={isPending}>
                                        Counter Terms
                                    </Button>
                                    <Button size="sm" variant="destructive" className="h-9 px-4 text-sm font-bold rounded-lg" onClick={handleReject} disabled={isPending}>
                                        Reject
                                    </Button>
                                </>
                            ) : (
                                <Button size="sm" variant="destructive" className="h-9 px-4 text-sm font-bold rounded-lg" onClick={handleReject} disabled={isPending}>
                                    Reject
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ═══ Reject Dialog ═══ */}
            <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold">{role === 'client' ? 'Reject Candidate' : 'Withdraw Proposal'}</DialogTitle>
                    </DialogHeader>
                    <div className="py-4 space-y-4">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Reason for {role === 'client' ? 'rejection' : 'withdrawal'}</label>
                            <Textarea className="resize-none min-h-[100px] text-sm border-slate-200" placeholder={`Please explain why you are ${role === 'client' ? 'rejecting this candidate' : 'withdrawing your proposal'}...`} value={rejectionReason} onChange={(e: any) => setRejectionReason(e.target.value)} />
                            <p className="text-[10px] text-slate-400 italic">This reason will be shared with the {role === 'client' ? 'freelancer' : 'client'}.</p>
                        </div>
                        <div className="flex gap-2 justify-end pt-2">
                            <Button variant="outline" size="sm" className="h-9" onClick={() => setShowRejectDialog(false)}>Cancel</Button>
                            <Button variant="destructive" size="sm" className="h-9 font-bold px-5" onClick={handleConfirmReject} disabled={isPending}>
                                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : (role === 'client' ? 'Confirm Rejection' : 'Withdraw Proposal')}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* ═══ 8️⃣ AGREEMENT CONFIRMATION ═══ */}
            <Dialog open={showAgreement} onOpenChange={setShowAgreement}>
                <DialogContent className="sm:max-w-[600px] p-0 overflow-hidden">
                    <DialogHeader className="px-6 py-4 bg-slate-900 text-white">
                        <DialogTitle className="text-base font-bold tracking-tight text-white">Agreement Summary</DialogTitle>
                        <p className="text-[12px] text-slate-400 mt-0.5">Review all terms and confirm to create the project workspace.</p>
                    </DialogHeader>
                    <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
                        {/* Scope Snapshot */}
                        {scopeVersion && (
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-black">Scope Snapshot</p>
                                <p className="text-sm font-bold text-slate-800">{scopeVersion.objective}</p>
                                {scopeVersion.deliverables?.length > 0 && (
                                    <ul className="text-xs text-slate-600 list-disc ml-4 mt-1 space-y-0.5">
                                        {scopeVersion.deliverables.map((d: string, i: number) => <li key={i}>{d}</li>)}
                                    </ul>
                                )}
                            </div>
                        )}
                        {/* Timeline */}
                        <div className="grid grid-cols-2 gap-3">
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-black">Start Date</p>
                                <p className="text-sm font-bold text-slate-800 mt-0.5">{startDate || 'TBD'}</p>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-black">Deadline</p>
                                <p className="text-sm font-bold text-slate-800 mt-0.5">{deadline || 'TBD'}</p>
                            </div>
                        </div>
                        {/* Payment Structure */}
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                            <p className="text-[10px] text-slate-400 uppercase tracking-widest font-black">Payment Structure</p>
                            <p className="text-sm font-bold text-slate-800 mt-1">₹{budget.toLocaleString()} — {payStructureLabel(paymentStructure)}</p>
                        </div>
                        {/* Development Plan */}
                        {(phases.length > 0 || milestones.length > 0) && (
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-black">Development Plan</p>
                                <ul className="text-xs text-slate-600 space-y-0.5 mt-1">
                                    {paymentStructure === 'milestone'
                                        ? milestones.map((m, i) => <li key={i} className="flex justify-between"><span>{m.name || `Milestone ${i + 1}`}</span><span className="font-bold">₹{parseFloat(m.amount || '0').toLocaleString()}</span></li>)
                                        : phases.map((ph, i) => <li key={i} className="flex justify-between"><span>{ph.name || `Phase ${i + 1}`}</span><span className="text-slate-400">{ph.date || 'TBD'}</span></li>)
                                    }
                                </ul>
                            </div>
                        )}
                        {/* Revision Limit */}
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                            <p className="text-[10px] text-slate-400 uppercase tracking-widest font-black">Revision Limit</p>
                            <p className="text-sm font-bold text-slate-800 mt-0.5">{revisionLimit} revisions included</p>
                        </div>
                        {/* Checkbox */}
                        <div className="flex items-start gap-3 pt-2">
                            <Checkbox id="agree" checked={agreedToTerms} onCheckedChange={(v) => setAgreedToTerms(!!v)} className="mt-0.5" />
                            <label htmlFor="agree" className="text-sm text-slate-700 cursor-pointer leading-relaxed">
                                I agree to all scope and execution terms. I understand this will create a project workspace and auto-reject other proposals.
                            </label>
                        </div>
                    </div>
                    <div className="px-6 pb-6 flex gap-2 justify-end">
                        <Button variant="outline" className="h-9 px-4 text-sm" onClick={() => setShowAgreement(false)}>Cancel</Button>
                        <Button className="h-9 px-6 text-sm font-bold bg-slate-900 hover:bg-black text-white rounded-lg" disabled={!agreedToTerms || isPending} onClick={handleFinalConfirm}>
                            {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                            Confirm & Start Project
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    )
}
