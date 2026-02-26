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
import { CheckCircle, CheckCircle2, Loader2, Upload } from "lucide-react"
import { markServiceComplete } from "@/app/actions/manageService"
import { toast } from "sonner"

interface ServiceSubmitDialogProps {
    orderId: string
    defaultUrl?: string
    label?: string
}

export function ServiceSubmitDialog({ orderId, defaultUrl = "", label = "Submit Delivery" }: ServiceSubmitDialogProps) {
    const [open, setOpen] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [deliveryUrl, setDeliveryUrl] = useState(defaultUrl)

    const handleSubmit = async () => {
        if (!deliveryUrl.trim()) {
            toast.error("Please provide a file link before submitting.")
            return
        }

        setIsSubmitting(true)
        try {
            const formData = new FormData()
            formData.append("orderId", orderId)
            formData.append("deliveryUrl", deliveryUrl)
            // No rating fields — freelancer rates client separately after order completes

            await markServiceComplete(formData)
            setSubmitted(true)
            toast.success("Work submitted! The client will review it shortly.")
            setTimeout(() => {
                setOpen(false)
                window.location.reload()
            }, 1800)
        } catch (err: any) {
            toast.error(err?.message || "Failed to submit work. Please try again.")
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <div className="space-y-3">
            {/* Inline URL input always visible */}
            <div className="space-y-2">
                <Label htmlFor="service-delivery-url" className="text-sm font-semibold text-slate-700">
                    Delivery File Link
                </Label>
                <Input
                    id="service-delivery-url"
                    value={deliveryUrl}
                    onChange={(e) => setDeliveryUrl(e.target.value)}
                    placeholder="https://drive.google.com/... or any cloud link"
                    disabled={isSubmitting}
                    className="bg-white"
                />
            </div>

            {/* Trigger Dialog */}
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                    <Button
                        size="lg"
                        disabled={!deliveryUrl.trim() || isSubmitting}
                        className="w-full bg-blue-600 hover:bg-blue-700 font-bold transition-all shadow-lg shadow-blue-600/20 active:scale-95 text-white h-12 rounded-xl flex items-center justify-center gap-2"
                    >
                        <Upload className="w-5 h-5 shrink-0" />
                        {label}
                    </Button>
                </DialogTrigger>

                <DialogContent className="sm:max-w-[420px] p-0 rounded-2xl overflow-hidden border-0 shadow-xl">
                    {submitted ? (
                        <div className="flex flex-col items-center justify-center py-14 px-8 text-center bg-white">
                            <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mb-4">
                                <CheckCircle2 className="w-8 h-8 text-blue-500" />
                            </div>
                            <h2 className="text-xl font-bold text-slate-900 mb-2">Work Submitted!</h2>
                            <p className="text-sm text-slate-500">
                                The client has been notified and will review your delivery.
                            </p>
                        </div>
                    ) : (
                        <div className="bg-[#f8f9fb] flex flex-col w-full overflow-hidden">
                            {/* Header */}
                            <div className="bg-white px-7 pt-7 pb-5 border-b border-slate-100">
                                <div className="flex items-center gap-3 mb-1">
                                    <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                                        <Upload className="w-4 h-4 text-blue-600" />
                                    </div>
                                    <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
                                        Submit Delivery
                                    </p>
                                </div>
                                <DialogHeader>
                                    <DialogTitle className="text-[20px] font-bold text-slate-900 leading-snug mt-1">
                                        Ready to submit your work?
                                    </DialogTitle>
                                </DialogHeader>
                                <p className="text-[13px] text-slate-500 mt-2 leading-relaxed">
                                    Once submitted, the client will review your work and either accept it or request a revision.
                                </p>
                            </div>

                            {/* URL Preview */}
                            <div className="px-6 pt-5 pb-2 min-w-0 w-full overflow-hidden">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Delivery Link</p>
                                <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 text-[13px] text-blue-600 font-medium break-all line-clamp-2 shadow-sm min-w-0">
                                    {deliveryUrl || "—"}
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="px-6 py-5 flex gap-3">
                                <Button
                                    variant="outline"
                                    onClick={() => setOpen(false)}
                                    disabled={isSubmitting}
                                    className="flex-1 h-11 rounded-xl font-semibold"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    onClick={handleSubmit}
                                    disabled={isSubmitting}
                                    className="flex-1 h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-200"
                                >
                                    {isSubmitting ? (
                                        <span className="flex items-center gap-2">
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            Submitting…
                                        </span>
                                    ) : (
                                        <span className="flex items-center gap-2">
                                            <CheckCircle className="w-4 h-4" />
                                            Confirm Submit
                                        </span>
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
