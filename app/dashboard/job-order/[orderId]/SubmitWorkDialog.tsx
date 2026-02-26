"use client"

import { useState } from "react"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { CheckCircle, CheckCircle2, Loader2, Star } from "lucide-react"
import { markServiceComplete } from "@/app/actions/manageService"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

// ─── Interactive Star Rating ─────────────────────────────────────────────────
function StarRating({
    value,
    onChange,
    disabled,
}: {
    value: number
    onChange: (v: number) => void
    disabled?: boolean
}) {
    const [hovered, setHovered] = useState(0)

    return (
        <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
                <button
                    key={star}
                    type="button"
                    disabled={disabled}
                    onClick={() => onChange(star)}
                    onMouseEnter={() => setHovered(star)}
                    onMouseLeave={() => setHovered(0)}
                    className="transition-transform hover:scale-110 disabled:cursor-default"
                >
                    <Star
                        className={cn(
                            "w-6 h-6 transition-colors duration-150",
                            star <= (hovered || value)
                                ? "fill-amber-400 text-amber-400"
                                : "fill-transparent text-slate-200"
                        )}
                    />
                </button>
            ))}
        </div>
    )
}

// ─── Circular Progress ───────────────────────────────────────────────────────
function CircularRating({ value }: { value: number }) {
    const r = 40
    const circumference = 2 * Math.PI * r
    const filled = (value / 5) * circumference
    const offset = circumference - filled

    return (
        <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
            <svg
                className="absolute w-full h-full -rotate-90"
                viewBox="0 0 100 100"
            >
                {/* Track */}
                <circle
                    cx="50" cy="50" r={r}
                    fill="none"
                    stroke="#f1f5f9"
                    strokeWidth="9"
                />
                {/* Fill */}
                <circle
                    cx="50" cy="50" r={r}
                    fill="none"
                    stroke="#eab308"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={`${circumference}`}
                    strokeDashoffset={offset}
                    className="transition-all duration-700 ease-out"
                />
            </svg>
            <div className="z-10 text-center">
                <p className="text-[22px] font-black text-slate-900 leading-none">
                    {value > 0 ? value.toFixed(1) : "—"}
                </p>
            </div>
        </div>
    )
}

// ─── Rating Row ──────────────────────────────────────────────────────────────
function RatingRow({
    label,
    value,
    onChange,
    disabled,
}: {
    label: string
    value: number
    onChange: (v: number) => void
    disabled?: boolean
}) {
    return (
        <div className="flex items-center justify-between gap-4 py-3 border-b border-slate-100 last:border-0">
            <span className="text-[14px] font-medium text-slate-700 whitespace-nowrap">
                {label}
            </span>
            <StarRating value={value} onChange={onChange} disabled={disabled} />
        </div>
    )
}

interface SubmitWorkDialogProps {
    orderId: string
    defaultUrl: string
}

export function SubmitWorkDialog({ orderId, defaultUrl }: SubmitWorkDialogProps) {
    const [open, setOpen] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [deliveryUrl, setDeliveryUrl] = useState(defaultUrl)
    const [comment, setComment] = useState("")

    const [ratings, setRatings] = useState({
        requirements: 0,
        timeliness: 0,
        communication: 0,
        professionalism: 0,
    })

    const filled = Object.values(ratings).filter((v) => v > 0).length
    const allFilled = filled === 4 && deliveryUrl.trim() !== ""

    const overallRating =
        filled === 4
            ? (ratings.requirements + ratings.timeliness + ratings.communication + ratings.professionalism) / 4
            : 0

    const handleSubmit = async () => {
        if (!allFilled) {
            toast.error("Please provide a file link and rate all categories.")
            return
        }

        setIsSubmitting(true)
        try {
            const formData = new FormData()
            formData.append("orderId", orderId)
            formData.append("deliveryUrl", deliveryUrl)
            formData.append("ratingRequirements", ratings.requirements.toString())
            formData.append("ratingPaymentPromptness", ratings.timeliness.toString())
            formData.append("ratingCommunication", ratings.communication.toString())
            formData.append("ratingCollaboration", ratings.professionalism.toString())
            formData.append("comment", comment.trim() || "Great client to work with!")

            await markServiceComplete(formData)
            setSubmitted(true)
            toast.success("Work submitted and review posted!")
            setTimeout(() => {
                setOpen(false)
            }, 1800)
        } catch (err: any) {
            toast.error("Failed to submit work. Please try again.")
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <div className="space-y-4">
            <div className="space-y-2">
                <Label htmlFor="url">File Link</Label>
                <Input
                    id="url"
                    value={deliveryUrl}
                    onChange={(e) => setDeliveryUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    disabled={isSubmitting || submitted}
                    className="bg-white"
                />
            </div>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                    <Button
                        size="lg"
                        disabled={!deliveryUrl.trim() || submitted}
                        className="w-full bg-blue-600 hover:bg-blue-700 font-bold transition-all shadow-lg shadow-blue-600/20 active:scale-95 text-white h-12 rounded-xl flex items-center justify-center gap-2"
                    >
                        <CheckCircle className="w-5 h-5 shrink-0" />
                        Submit Delivery & Review
                    </Button>
                </DialogTrigger>
                <DialogContent
                    className="sm:max-w-[500px] p-0 rounded-2xl overflow-hidden border-0 shadow-xl"
                    onInteractOutside={(e) => {
                        // Prevent closing by clicking outside while submitting
                        if (isSubmitting) e.preventDefault()
                    }}
                >
                    {submitted ? (
                        /* ─── Success State ─── */
                        <div className="flex flex-col items-center justify-center py-16 px-8 text-center bg-white">
                            <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mb-4">
                                <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                            </div>
                            <h2 className="text-xl font-bold text-slate-900 mb-2">
                                Work Submitted & Review Posted!
                            </h2>
                            <p className="text-sm text-slate-500">
                                Your delivery has been recorded.
                            </p>
                        </div>
                    ) : (
                        /* ─── Review Form ─── */
                        <div className="bg-[#f8f9fb]">
                            {/* Header */}
                            <div className="bg-white px-7 pt-7 pb-5 border-b border-slate-100">
                                <div className="flex items-center gap-3 mb-1">
                                    <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                                        <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                                    </div>
                                    <p className="text-xs font-bold uppercase tracking-widest text-amber-500">
                                        Project Delivery
                                    </p>
                                </div>
                                <DialogHeader>
                                    <DialogTitle className="text-[22px] font-bold text-slate-900 leading-snug mt-1">
                                        Rate Your Client
                                    </DialogTitle>
                                </DialogHeader>
                                <p className="text-[13px] text-slate-500 mt-2 leading-relaxed">
                                    Before delivering your work, please share your experience working with this client. Your feedback is very valuable!
                                </p>
                            </div>

                            <div className="overflow-y-auto max-h-[70vh]">
                                {/* Rating Sections */}
                                <div className="bg-white mx-4 mt-4 rounded-2xl shadow-sm border border-slate-100 px-5 py-1">
                                    <RatingRow
                                        label="Clarity of Requirements"
                                        value={ratings.requirements}
                                        onChange={(v) => setRatings((r) => ({ ...r, requirements: v }))}
                                        disabled={isSubmitting}
                                    />
                                    <RatingRow
                                        label="Payment Timeliness"
                                        value={ratings.timeliness}
                                        onChange={(v) => setRatings((r) => ({ ...r, timeliness: v }))}
                                        disabled={isSubmitting}
                                    />
                                    <RatingRow
                                        label="Communication"
                                        value={ratings.communication}
                                        onChange={(v) => setRatings((r) => ({ ...r, communication: v }))}
                                        disabled={isSubmitting}
                                    />
                                    <RatingRow
                                        label="Professionalism"
                                        value={ratings.professionalism}
                                        onChange={(v) => setRatings((r) => ({ ...r, professionalism: v }))}
                                        disabled={isSubmitting}
                                    />
                                </div>

                                {/* Overall Rating Preview */}
                                <div className="bg-white mx-4 mt-3 rounded-2xl shadow-sm border border-slate-100 px-5 py-4 flex items-center gap-5">
                                    <CircularRating value={overallRating} />
                                    <div>
                                        <p className="text-[13px] font-bold text-slate-900 mb-0.5">
                                            Overall Rating
                                        </p>
                                        <p className="text-[12px] text-slate-400 leading-snug">
                                            {filled === 4
                                                ? "Based on this review"
                                                : `${4 - filled} rating${4 - filled !== 1 ? "s" : ""} remaining`}
                                        </p>
                                        <div className="flex gap-1 mt-2">
                                            {[1, 2, 3, 4, 5].map((s) => (
                                                <Star
                                                    key={s}
                                                    className={cn(
                                                        "w-3.5 h-3.5 transition-colors",
                                                        s <= Math.round(overallRating)
                                                            ? "fill-amber-400 text-amber-400"
                                                            : "fill-slate-100 text-slate-100"
                                                    )}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Written Review */}
                                <div className="px-4 mt-3 mb-4">
                                    <Textarea
                                        value={comment}
                                        onChange={(e) => setComment(e.target.value)}
                                        placeholder="Share your experience working with this client…"
                                        disabled={isSubmitting}
                                        rows={4}
                                        className="rounded-2xl border-slate-200 bg-white text-[13px] text-slate-700 placeholder:text-slate-400 focus:ring-2 focus:ring-slate-900/10 resize-none shadow-sm"
                                    />
                                </div>
                            </div>

                            {/* Footer / Submit */}
                            <div className="px-4 pb-5">
                                <Button
                                    onClick={handleSubmit}
                                    disabled={isSubmitting || filled < 4}
                                    className={cn(
                                        "w-full h-12 rounded-2xl font-bold text-[15px] transition-all",
                                        filled === 4
                                            ? "bg-slate-900 hover:bg-slate-800 text-white shadow-lg shadow-slate-900/20"
                                            : "bg-slate-200 text-slate-400 cursor-not-allowed"
                                    )}
                                >
                                    {isSubmitting ? (
                                        <span className="flex items-center gap-2">
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            Submitting…
                                        </span>
                                    ) : (
                                        "Submit Review & Delivery"
                                    )}
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    )
}
