"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Trash2, AlertTriangle } from "lucide-react"
import { moderateListing } from "@/app/actions/adminActions"
import { toast } from "sonner"

interface ModerateListingButtonProps {
    listingId: string
    listingType: "service" | "product" | "job"
    listingTitle: string
}

export function ModerateListingButton({ listingId, listingType, listingTitle }: ModerateListingButtonProps) {
    const [open, setOpen] = useState(false)
    const [reason, setReason] = useState("")
    const [loading, setLoading] = useState(false)

    const handleModerate = async () => {
        if (!reason.trim()) {
            toast.error("Please provide a reason for removal")
            return
        }

        setLoading(true)
        try {
            const formData = new FormData()
            formData.append("listingId", listingId)
            formData.append("listingType", listingType)
            formData.append("reason", reason)

            await moderateListing(formData)
            toast.success("Listing removed successfully")
            setOpen(false)
        } catch (error) {
            toast.error("Failed to remove listing")
            console.error(error)
        } finally {
            setLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="h-7 text-xs text-red-600 font-bold hover:bg-red-50 hover:text-red-700">
                    <Trash2 className="w-3 h-3 mr-1" /> Delete
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-red-600">
                        <AlertTriangle className="w-5 h-5" />
                        Remove Listing
                    </DialogTitle>
                    <DialogDescription>
                        You are about to remove <strong>{listingTitle}</strong>. This action will hide the listing from search and new buyers, but existing orders will remain.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="space-y-2">
                        <label htmlFor="reason" className="text-sm font-bold text-slate-700">
                            Reason for removal
                        </label>
                        <Textarea
                            id="reason"
                            placeholder="e.g. Terms of service violation, inappropriate content..."
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className="min-h-[100px]"
                        />
                        <p className="text-[10px] text-slate-500">
                            This reason will be shared with the owner of the listing.
                        </p>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setOpen(false)} disabled={loading}>
                        Cancel
                    </Button>
                    <Button variant="destructive" onClick={handleModerate} disabled={loading}>
                        {loading ? "Removing..." : "Confirm Removal"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
