"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { ChevronRight, X, ImageIcon, Upload, PlusCircle, Plus, CheckCircle2, Clock, Mail, Loader2, Lock, AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"
import { useUploadThing } from "@/lib/uploadthing"
import { createService } from "@/app/actions/createService"

export default function CreateServicePage() {
    const router = useRouter()
    const [step, setStep] = useState(1)
    const [isPublishing, setIsPublishing] = useState(false)
    const [formData, setFormData] = useState({
        category: "",
        title: "",
        tools: [] as string[],
        image: null as File | null,
        imagePreview: null as string | null,
        revisions: "",
        tags: [] as string[],
        deliverables: [{ title: "", description: "" }],
        summary: "",
        faqs: [] as { question: string, answer: string }[],
        pricingMethod: "ongoing" as "ongoing" | "contact",
        paymentFrequency: "hourly" as "hourly" | "weekly" | "monthly",
        rate: "0",
        deliveryTime: "72", // Default 3 days in hours (3 * 24)
    })
    const [toolInput, setToolInput] = useState("")
    const [tagInput, setTagInput] = useState("")

    const { startUpload } = useUploadThing("serviceImage")

    const steps = [1, 2, 3, 4, 5]

    // Calculate progress percentage for the line
    const progress = ((step - 1) / (steps.length - 1)) * 100

    const nextStep = () => setStep((s) => Math.min(s + 1, steps.length))
    const prevStep = () => setStep((s) => Math.max(s - 1, 1))

    const addDeliverable = () => {
        setFormData({
            ...formData,
            deliverables: [...formData.deliverables, { title: "", description: "" }]
        })
    }

    const updateDeliverable = (index: number, field: 'title' | 'description', value: string) => {
        const newDeliverables = [...formData.deliverables]
        newDeliverables[index][field] = value
        setFormData({ ...formData, deliverables: newDeliverables })
    }

    const addFAQ = () => {
        setFormData({
            ...formData,
            faqs: [...formData.faqs, { question: "", answer: "" }]
        })
    }

    const updateFAQ = (index: number, field: 'question' | 'answer', value: string) => {
        const newFaqs = [...formData.faqs]
        newFaqs[index][field] = value
        setFormData({ ...formData, faqs: newFaqs })
    }

    const handleAddTool = () => {
        if (toolInput.trim()) {
            setFormData(prev => ({ ...prev, tools: [...prev.tools, toolInput.trim()] }))
            setToolInput("")
        }
    }

    const handleAddTag = () => {
        if (tagInput.trim()) {
            setFormData(prev => ({ ...prev, tags: [...prev.tags, tagInput.trim()] }))
            setTagInput("")
        }
    }

    const handlePublish = async () => {
        if (isPublishing) return

        try {
            setIsPublishing(true)

            let imageUrls: string[] = []

            // 1. Upload Image if exists
            if (formData.image) {
                toast.loading("Uploading image...", { id: "publish" })
                const uploadRes = await startUpload([formData.image])
                if (!uploadRes) {
                    toast.error("Failed to upload image", { id: "publish" })
                    setIsPublishing(false)
                    return
                }
                imageUrls = uploadRes.map((file: any) => file.url)
            } else {
                toast.error("Please upload a cover image", { id: "publish" })
                setIsPublishing(false)
                setStep(2)
                return
            }

            // 2. Create Service in DB (only pass serializable fields — do not pass File or blob URLs)
            toast.loading("Creating your service...", { id: "publish" })

            const result = await createService({
                category: formData.category,
                title: formData.title,
                tools: formData.tools,
                images: imageUrls,
                revisions: formData.revisions,
                tags: formData.tags,
                deliverables: formData.deliverables,
                summary: formData.summary,
                faqs: formData.faqs,
                pricingMethod: formData.pricingMethod,
                paymentFrequency: formData.paymentFrequency,
                rate: formData.rate,
                deliveryTime: formData.deliveryTime,
            })

            if (result.error) {
                toast.error(result.error, { id: "publish" })
                setIsPublishing(false)
                return
            }

            toast.success("Service published successfully!", {
                id: "publish",
                description: "Your service is now live on your profile.",
            })

            router.push(`/dashboard`)
            router.refresh()

        } catch (error: any) {
            console.error("Publish Error:", error)
            toast.error(error.message || "An unexpected error occurred", { id: "publish" })
            setIsPublishing(false)
        }
    }

    return (
        <div className="min-h-screen bg-slate-50/50 py-8 px-4 flex flex-col justify-center font-sans relative">
            <AnimatePresence>
                {isPublishing && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center"
                    >
                        <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                            className="w-12 h-12 border-4 border-slate-100 border-t-black rounded-full mb-6"
                        />
                        <h2 className="text-xl font-bold text-slate-900 mb-2">Publishing your service</h2>
                        <p className="text-sm text-slate-500 max-w-[280px]">
                            We're uploading your image and setting up your workspace. This might take a few seconds.
                        </p>
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="max-w-2xl mx-auto w-full">

                {/* Stepper */}
                <div className="flex items-center justify-center mb-10 relative max-w-sm mx-auto">
                    {/* Background Line */}
                    <div className="absolute top-1/2 left-0 w-full h-px bg-slate-200 -translate-y-1/2 z-0" />

                    {/* Animated Progress Line */}
                    <motion.div
                        className="absolute top-1/2 left-0 h-px bg-slate-400 -translate-y-1/2 z-10 origin-left"
                        initial={{ width: "0%" }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.5, ease: "easeInOut" }}
                    />

                    <div className="relative z-20 flex justify-between w-full">
                        {steps.map((s) => (
                            <div
                                key={s}
                                className={cn(
                                    "w-6 h-6 rounded-full border flex items-center justify-center transition-all bg-white shadow-sm",
                                    step >= s ? "border-slate-300 transition-colors duration-500" : "border-slate-200"
                                )}
                            >
                                <motion.div
                                    className="w-3.5 h-3.5 rounded-full"
                                    animate={{
                                        backgroundColor: step >= s ? "#64748b" : "transparent" // slate-500
                                    }}
                                    transition={{ duration: 0.3, delay: step >= s ? 0.2 : 0 }}
                                />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Form Card */}
                <div className="bg-white rounded-[24px] border border-slate-200 shadow-sm overflow-hidden">
                    <div className="p-6 sm:p-10 min-h-[500px] flex flex-col">
                        <h1 className="text-2xl font-bold text-slate-900 mb-6 shrink-0">Create a service</h1>

                        <div className="flex-1">
                            <AnimatePresence mode="wait">
                                {step === 1 && (
                                    <motion.div
                                        key="step1"
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -10 }}
                                        transition={{ duration: 0.2 }}
                                        className="space-y-6"
                                    >
                                        {/* Category */}
                                        <div className="space-y-2">
                                            <Label className="text-base font-bold text-slate-900">
                                                Category
                                            </Label>
                                            <p className="text-xs text-slate-400">
                                                Pick your service category to get started.
                                            </p>
                                            <Select
                                                value={formData.category}
                                                onValueChange={(value) => setFormData({ ...formData, category: value })}
                                            >
                                                <SelectTrigger className="w-full h-12 bg-white border-slate-200 rounded-lg text-slate-500 text-sm px-4 focus:ring-0 focus:ring-offset-0">
                                                    <SelectValue placeholder="Can't find your category? Choose &quot;Other&quot;." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="design">Design</SelectItem>
                                                    <SelectItem value="development">Development</SelectItem>
                                                    <SelectItem value="writing">Writing</SelectItem>
                                                    <SelectItem value="marketing">Marketing</SelectItem>
                                                    <SelectItem value="video">Video & Animation</SelectItem>
                                                    <SelectItem value="other">Other</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        {/* Title */}
                                        <div className="space-y-2">
                                            <Label className="text-base font-bold text-slate-900">
                                                Title
                                            </Label>
                                            <p className="text-xs text-slate-400">
                                                Pitch your service with an engaging, descriptive title.
                                            </p>
                                            <Input
                                                placeholder="Add a title...."
                                                className="h-12 bg-white border-slate-200 rounded-lg text-sm"
                                                value={formData.title}
                                                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                            />
                                        </div>

                                        {/* Tools */}
                                        <div className="space-y-2">
                                            <Label className="text-base font-bold text-slate-900">
                                                Tools
                                            </Label>
                                            <div className="flex gap-2">
                                                <Input
                                                    placeholder="Add Tools used"
                                                    className="h-12 bg-white border-slate-200 rounded-lg text-sm"
                                                    value={toolInput}
                                                    onChange={(e) => setToolInput(e.target.value)}
                                                    onKeyDown={(e) => e.key === 'Enter' && handleAddTool()}
                                                />
                                                <Button type="button" onClick={handleAddTool} className="h-12 bg-black text-white shrink-0 px-6">Add</Button>
                                            </div>
                                            {formData.tools.length > 0 && (
                                                <div className="flex flex-wrap gap-2 mt-2">
                                                    {formData.tools.map((tool, i) => (
                                                        <span key={i} className="text-xs font-semibold px-2.5 py-1.5 bg-slate-100 text-slate-700 rounded-md flex items-center gap-1.5">
                                                            {tool}
                                                            <X className="w-3.5 h-3.5 cursor-pointer hover:text-red-500" onClick={() => setFormData(prev => ({ ...prev, tools: prev.tools.filter((_, idx) => idx !== i) }))} />
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex justify-end gap-2 pt-4">
                                            <Button
                                                variant="outline"
                                                onClick={() => router.back()}
                                                className="h-10 px-6 rounded-full border-slate-200 font-bold text-slate-800 text-sm hover:bg-slate-50 outline-none"
                                            >
                                                Cancel
                                            </Button>
                                            <Button
                                                className="h-10 px-8 rounded-full bg-black hover:bg-black/90 text-white font-bold text-sm"
                                                onClick={nextStep}
                                                disabled={!formData.category || !formData.title}
                                            >
                                                Next
                                            </Button>
                                        </div>
                                    </motion.div>
                                )}

                                {step === 2 && (
                                    <motion.div
                                        key="step2"
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -10 }}
                                        transition={{ duration: 0.2 }}
                                        className="space-y-6"
                                    >
                                        <div className="space-y-1">
                                            <h2 className="text-base font-bold text-slate-900">
                                                Add an image to highlight your service
                                            </h2>
                                            <p className="text-xs text-slate-400">
                                                Attract clients with a custom image or use one from our resources.
                                            </p>
                                        </div>

                                        {/* Preview Box */}
                                        <div className="relative aspect-[16/10] max-h-[200px] w-full bg-slate-50 rounded-xl flex flex-col items-center justify-center border-2 border-dashed border-slate-200 overflow-hidden mx-auto shadow-inner">
                                            {formData.imagePreview ? (
                                                <img
                                                    src={formData.imagePreview}
                                                    alt="Preview"
                                                    className="absolute inset-0 w-full h-full object-cover"
                                                />
                                            ) : (
                                                <div className="flex flex-col items-center text-slate-300">
                                                    <ImageIcon className="w-12 h-12 mb-2 opacity-50" />
                                                    <span className="text-lg font-bold tracking-tight">Preview</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Upload Button */}
                                        <div className="space-y-3">
                                            <Button
                                                variant="outline"
                                                className={cn(
                                                    "w-full h-11 rounded-full border-slate-200 text-sm font-bold transition-all outline-none",
                                                    formData.imagePreview ? "border-emerald-200 bg-emerald-50/30 text-emerald-700 hover:bg-emerald-50" : "hover:bg-slate-50"
                                                )}
                                                onClick={() => document.getElementById('file-upload')?.click()}
                                            >
                                                {formData.imagePreview ? (
                                                    <span className="flex items-center justify-center gap-2">
                                                        <CheckCircle2 className="w-4 h-4" />
                                                        Change Image
                                                    </span>
                                                ) : "Select a file"}
                                            </Button>
                                            <input
                                                id="file-upload"
                                                type="file"
                                                className="hidden"
                                                accept="image/*"
                                                onChange={(e) => {
                                                    const file = e.target.files?.[0]
                                                    if (file) {
                                                        setFormData({
                                                            ...formData,
                                                            image: file,
                                                            imagePreview: URL.createObjectURL(file)
                                                        })
                                                    }
                                                }}
                                            />
                                            <p className="text-[10px] text-slate-400 text-center leading-normal max-w-sm mx-auto">
                                                Images at least 1600 x 1200 (4:3 aspect ratio) in PNG, JPG, or GIF formats work best. 10MB max file size.
                                            </p>
                                        </div>

                                        <div className="flex justify-end gap-2 pt-4">
                                            <Button
                                                variant="outline"
                                                onClick={prevStep}
                                                className="h-10 px-6 rounded-full border-slate-200 font-bold text-slate-800 text-sm hover:bg-slate-50 outline-none"
                                            >
                                                Previous
                                            </Button>
                                            <Button
                                                className="h-10 px-8 rounded-full bg-black hover:bg-black/90 text-white font-bold text-sm"
                                                onClick={nextStep}
                                            >
                                                Next
                                            </Button>
                                        </div>
                                    </motion.div>
                                )}

                                {step === 3 && (
                                    <motion.div
                                        key="step3"
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -10 }}
                                        transition={{ duration: 0.2 }}
                                        className="space-y-6"
                                    >
                                        {/* Revision Rounds */}
                                        <div className="space-y-2">
                                            <Label className="text-base font-bold text-slate-900">
                                                Number of revision rounds
                                            </Label>
                                            <p className="text-xs text-slate-400">
                                                Mention how many revisions you provide so clients know what to expect.
                                            </p>
                                            <Select
                                                value={formData.revisions}
                                                onValueChange={(val) => setFormData({ ...formData, revisions: val })}
                                            >
                                                <SelectTrigger className="h-12 bg-white border-slate-200 rounded-lg text-slate-500 text-sm focus:ring-0 focus:ring-offset-0">
                                                    <SelectValue placeholder="Eg. 10" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {[1, 2, 3, 4, 5, 10, "Unlimited"].map((num) => (
                                                        <SelectItem key={num} value={num.toString()}>
                                                            {num}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        {/* Search Tags */}
                                        <div className="space-y-2">
                                            <Label className="text-base font-bold text-slate-900">
                                                Search tags
                                            </Label>
                                            <p className="text-xs text-slate-400">
                                                Add tags to help clients find your service.
                                            </p>
                                            <div className="flex gap-2">
                                                <Input
                                                    placeholder="Eg . Graphics, Video editing, etc"
                                                    className="h-12 bg-white border-slate-200 rounded-lg text-sm focus:ring-0 focus-visible:ring-0"
                                                    value={tagInput}
                                                    onChange={(e) => setTagInput(e.target.value)}
                                                    onKeyDown={(e) => e.key === 'Enter' && handleAddTag()}
                                                />
                                                <Button type="button" onClick={handleAddTag} className="h-12 bg-black text-white shrink-0 px-6">Add</Button>
                                            </div>
                                            {formData.tags.length > 0 && (
                                                <div className="flex flex-wrap gap-2 mt-2">
                                                    {formData.tags.map((tag, i) => (
                                                        <span key={i} className="text-xs font-semibold px-2.5 py-1.5 bg-slate-100 text-slate-700 rounded-md flex items-center gap-1.5">
                                                            {tag}
                                                            <X className="w-3.5 h-3.5 cursor-pointer hover:text-red-500" onClick={() => setFormData(prev => ({ ...prev, tags: prev.tags.filter((_, idx) => idx !== i) }))} />
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {/* Deliverables */}
                                        <div className="space-y-3">
                                            <Label className="text-base font-bold text-slate-900 block">
                                                Deliverables
                                            </Label>
                                            <p className="text-xs text-slate-400">
                                                List the deliverables a client can expect at the end of the project.
                                            </p>

                                            <div className="space-y-4 max-h-[160px] overflow-y-auto pr-2 custom-scrollbar">
                                                {formData.deliverables.map((deliverable, index) => (
                                                    <div key={index} className="space-y-2 pb-2 border-b border-slate-100 last:border-0">
                                                        <Input
                                                            placeholder="Deliverable title"
                                                            className="h-10 border-slate-200 rounded-lg text-sm focus:ring-0 focus-visible:ring-0"
                                                            value={deliverable.title}
                                                            onChange={(e) => updateDeliverable(index, 'title', e.target.value)}
                                                        />
                                                        <textarea
                                                            placeholder="A clear and short description"
                                                            className="w-full min-h-[60px] p-3 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:border-slate-400 transition-all resize-none"
                                                            value={deliverable.description}
                                                            onChange={(e) => updateDeliverable(index, 'description', e.target.value)}
                                                        />
                                                    </div>
                                                ))}
                                            </div>

                                            <button
                                                type="button"
                                                onClick={addDeliverable}
                                                className="flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors py-2 group outline-none"
                                            >
                                                <div className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center group-hover:border-slate-400 group-hover:bg-slate-50 transition-all">
                                                    <Plus className="w-4 h-4" />
                                                </div>
                                                <span className="text-sm font-medium">Add another deliverable</span>
                                            </button>
                                        </div>

                                        <div className="flex justify-end gap-2 pt-2">
                                            <Button
                                                variant="outline"
                                                onClick={prevStep}
                                                className="h-10 px-6 rounded-full border-slate-200 font-bold text-slate-800 text-sm hover:bg-slate-50 outline-none"
                                            >
                                                Previous
                                            </Button>
                                            <Button
                                                className="h-10 px-8 rounded-full bg-black hover:bg-black/90 text-white font-bold text-sm"
                                                onClick={nextStep}
                                            >
                                                Next
                                            </Button>
                                        </div>
                                    </motion.div>
                                )}

                                {step === 4 && (
                                    <motion.div
                                        key="step4"
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -10 }}
                                        transition={{ duration: 0.2 }}
                                        className="space-y-6"
                                    >
                                        {/* Summary */}
                                        <div className="space-y-2">
                                            <Label className="text-base font-bold text-slate-900">
                                                Summary
                                            </Label>
                                            <p className="text-xs text-slate-400">
                                                Explain in 2-3 sentences what you&apos;re offering and highlight what makes you unique.
                                            </p>
                                            <textarea
                                                placeholder="Short summary about your service"
                                                className="w-full min-h-[100px] p-4 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-slate-400 transition-all resize-none"
                                                value={formData.summary}
                                                onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                                            />
                                        </div>

                                        {/* Additional Details Section */}
                                        <div className="space-y-4">
                                            <div className="space-y-1">
                                                <h3 className="text-base font-bold text-slate-900">
                                                    Additional details <span className="text-slate-400 font-normal">(optional)</span>
                                                </h3>
                                                <p className="text-xs text-slate-400">
                                                    Providing more information increases your chance of getting booked.
                                                </p>
                                            </div>

                                            {/* FAQs */}
                                            <div className="rounded-xl border border-slate-100 bg-slate-50/30 overflow-hidden">
                                                <div className="p-4 flex items-center justify-between border-b border-slate-100 bg-white">
                                                    <div className="space-y-0.5">
                                                        <h4 className="text-sm font-bold text-slate-900">FAQs</h4>
                                                        <p className="text-[10px] text-slate-400 font-medium">Answer common questions.</p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={addFAQ}
                                                        className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-all outline-none"
                                                    >
                                                        <Plus className="w-4 h-4 text-slate-500" />
                                                    </button>
                                                </div>

                                                {formData.faqs.length > 0 && (
                                                    <div className="p-4 space-y-4 bg-slate-50/50 max-h-[160px] overflow-y-auto custom-scrollbar">
                                                        {formData.faqs.map((faq, index) => (
                                                            <div key={index} className="space-y-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm relative group">
                                                                <button
                                                                    onClick={() => {
                                                                        const newFaqs = formData.faqs.filter((_, i) => i !== index)
                                                                        setFormData({ ...formData, faqs: newFaqs })
                                                                    }}
                                                                    className="absolute top-2 right-2 p-1 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all shrink-0"
                                                                >
                                                                    <X className="w-3 h-3" />
                                                                </button>
                                                                <Input
                                                                    placeholder="Question"
                                                                    className="h-10 bg-slate-50/50 border-slate-200 rounded-lg text-sm focus:bg-white transition-all shadow-none"
                                                                    value={faq.question}
                                                                    onChange={(e) => updateFAQ(index, 'question', e.target.value)}
                                                                />
                                                                <textarea
                                                                    placeholder="Answer"
                                                                    className="w-full min-h-[60px] p-3 border border-slate-200 rounded-lg text-sm bg-slate-50/50 focus:outline-none focus:border-slate-400 focus:bg-white transition-all resize-none shadow-none"
                                                                    value={faq.answer}
                                                                    onChange={(e) => updateFAQ(index, 'answer', e.target.value)}
                                                                />
                                                            </div>
                                                        ))}

                                                        <button
                                                            type="button"
                                                            onClick={addFAQ}
                                                            className="flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors py-1 group outline-none"
                                                        >
                                                            <div className="w-6 h-6 rounded-full border border-slate-200 flex items-center justify-center group-hover:border-slate-400 group-hover:bg-slate-100 transition-all">
                                                                <Plus className="w-3 h-3 text-slate-400" />
                                                            </div>
                                                            <span className="text-[11px] font-bold">Add another question</span>
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex justify-end gap-2 pt-2">
                                            <Button
                                                variant="outline"
                                                onClick={prevStep}
                                                className="h-10 px-6 rounded-full border-slate-200 font-bold text-slate-800 text-sm hover:bg-slate-50 outline-none"
                                            >
                                                Previous
                                            </Button>
                                            <Button
                                                className="h-10 px-8 rounded-full bg-black hover:bg-black/90 text-white font-bold text-sm"
                                                onClick={nextStep}
                                            >
                                                Next
                                            </Button>
                                        </div>
                                    </motion.div>
                                )}

                                {step === 5 && (
                                    <motion.div
                                        key="step5"
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -10 }}
                                        transition={{ duration: 0.2 }}
                                        className="space-y-8"
                                    >
                                        {/* Pricing Method */}
                                        <div className="space-y-4">
                                            <Label className="text-base font-bold text-slate-900">
                                                How do you want to set up your pricing?
                                            </Label>
                                            <div className="grid grid-cols-2 gap-4">
                                                <button
                                                    type="button"
                                                    onClick={() => setFormData({ ...formData, pricingMethod: 'ongoing' })}
                                                    className={cn(
                                                        "h-14 flex items-center justify-center gap-3 rounded-xl border-2 transition-all font-bold text-sm outline-none px-4 text-center",
                                                        formData.pricingMethod === 'ongoing'
                                                            ? "border-slate-900 bg-white text-slate-900 shadow-sm"
                                                            : "border-slate-100 bg-white text-slate-400 hover:border-slate-200"
                                                    )}
                                                >
                                                    <Clock className={cn("w-5 h-5", formData.pricingMethod === 'ongoing' ? "text-slate-900" : "text-slate-300")} />
                                                    Ongoing rate
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setFormData({ ...formData, pricingMethod: 'contact' })}
                                                    className={cn(
                                                        "h-14 flex items-center justify-center gap-3 rounded-xl border-2 transition-all font-bold text-sm outline-none px-4 text-center",
                                                        formData.pricingMethod === 'contact'
                                                            ? "border-slate-900 bg-white text-slate-900 shadow-sm"
                                                            : "border-slate-100 bg-white text-slate-400 hover:border-slate-200"
                                                    )}
                                                >
                                                    <Mail className={cn("w-5 h-5", formData.pricingMethod === 'contact' ? "text-slate-900" : "text-slate-300")} />
                                                    Contact for pricing
                                                </button>
                                            </div>
                                        </div>

                                        {formData.pricingMethod === 'ongoing' && (
                                            <motion.div
                                                initial={{ opacity: 0, height: 0 }}
                                                animate={{ opacity: 1, height: 'auto' }}
                                                className="space-y-8"
                                            >
                                                {/* Payment Frequency */}
                                                <div className="space-y-4">
                                                    <Label className="text-base font-bold text-slate-900">
                                                        How often would you like to get paid?
                                                    </Label>
                                                    <div className="p-1 bg-slate-50/50 border border-slate-100 rounded-xl flex gap-1 relative overflow-hidden">
                                                        {['hourly', 'weekly', 'monthly'].map((freq) => {
                                                            const hours = parseInt(formData.deliveryTime) || 0;
                                                            const isWeeklyDisabled = hours < 168 && freq === 'weekly'; // Less than 7 days
                                                            const isMonthlyDisabled = hours < 720 && freq === 'monthly'; // Less than 30 days
                                                            const isDisabled = isWeeklyDisabled || isMonthlyDisabled;

                                                            return (
                                                                <button
                                                                    key={freq}
                                                                    type="button"
                                                                    disabled={isDisabled}
                                                                    onClick={() => setFormData({ ...formData, paymentFrequency: freq as any })}
                                                                    className={cn(
                                                                        "flex-1 py-3 text-sm font-bold rounded-lg transition-all relative z-10 capitalize outline-none flex items-center justify-center gap-2",
                                                                        formData.paymentFrequency === freq ? "text-slate-900" : "text-slate-400 hover:text-slate-500",
                                                                        isDisabled && "opacity-50 cursor-not-allowed hover:text-slate-400 bg-slate-100/50"
                                                                    )}
                                                                >
                                                                    {freq}
                                                                    {isDisabled && <Lock className="w-3 h-3" />}
                                                                    {formData.paymentFrequency === freq && (
                                                                        <motion.div
                                                                            layoutId="freq-pill"
                                                                            className="absolute inset-0 bg-white rounded-lg shadow-[0_2px_8px_-2px_rgba(0,0,0,0.06)] -z-10"
                                                                            transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                                                        />
                                                                    )}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                    {['weekly', 'monthly'].includes(formData.paymentFrequency) && (parseInt(formData.deliveryTime) < (formData.paymentFrequency === 'weekly' ? 168 : 720)) && (
                                                        <p className="text-xs text-red-500 font-medium flex items-center gap-1.5 bg-red-50 p-3 rounded-lg border border-red-100">
                                                            <AlertCircle className="w-3.5 h-3.5" />
                                                            Delivery time is too short for {formData.paymentFrequency} payment. Please increase delivery time or switch to hourly.
                                                        </p>
                                                    )}
                                                </div>

                                                {/* Rate Input */}
                                                <div className="space-y-3">
                                                    <Label className="text-base font-bold text-slate-900">
                                                        Rate
                                                    </Label>
                                                    <div className="relative group">
                                                        <div className="absolute inset-y-0 left-0 pl-1 flex items-center pointer-events-none">
                                                            <span className="text-4xl font-bold text-slate-900 ml-4">₹</span>
                                                        </div>
                                                        <input
                                                            type="text"
                                                            value={formData.rate}
                                                            onChange={(e) => {
                                                                const val = e.target.value.replace(/[^0-9]/g, '');
                                                                setFormData({ ...formData, rate: val || "0" });
                                                            }}
                                                            className="w-full h-32 text-center text-6xl font-bold text-slate-900 bg-white border border-slate-200 rounded-2xl focus:outline-none focus:border-slate-900 transition-all shadow-sm selection:bg-slate-100"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Max Delivery Time */}
                                                <div className="space-y-4 pt-4">
                                                    <Label className="text-base font-bold text-slate-900">
                                                        Max Delivery Time (Days)
                                                    </Label>
                                                    <p className="text-xs text-slate-400">
                                                        The maximum amount of time you have to deliver the final work.
                                                        <span className="text-red-500 font-medium ml-1">Orders will be auto-cancelled after this time.</span>
                                                    </p>
                                                    <div className="grid grid-cols-4 gap-2">
                                                        {[
                                                            { label: '1h', value: 1 },
                                                            { label: '6h', value: 6 },
                                                            { label: '12h', value: 12 },
                                                            { label: '1 Day', value: 24 },
                                                            { label: '3 Days', value: 72 },
                                                            { label: '7 Days', value: 168 },
                                                            { label: '14 Days', value: 336 },
                                                            { label: '30 Days', value: 720 },
                                                        ].map((opt) => (
                                                            <button
                                                                key={opt.value}
                                                                type="button"
                                                                onClick={() => setFormData({ ...formData, deliveryTime: opt.value.toString() })}
                                                                className={cn(
                                                                    "py-3 rounded-xl border-2 transition-all font-bold text-xs outline-none px-2",
                                                                    formData.deliveryTime === opt.value.toString()
                                                                        ? "border-slate-900 bg-white text-slate-900"
                                                                        : "border-slate-100 bg-white text-slate-400 hover:border-slate-200"
                                                                )}
                                                            >
                                                                {opt.label}
                                                            </button>
                                                        ))}
                                                    </div>
                                                    <div className="pt-2">
                                                        <Label className="text-[11px] text-slate-400 font-bold uppercase mb-2 block">Or enter custom hours</Label>
                                                        <Input
                                                            type="text"
                                                            placeholder="Custom hours"
                                                            value={formData.deliveryTime}
                                                            onChange={(e) => {
                                                                const val = e.target.value.replace(/[^0-9]/g, '');
                                                                setFormData({ ...formData, deliveryTime: val });
                                                            }}
                                                            className="h-12 bg-white border-slate-200 rounded-lg text-sm focus:ring-0 focus-visible:ring-0"
                                                        />
                                                    </div>
                                                </div>
                                            </motion.div>
                                        )}

                                        {formData.pricingMethod === 'contact' && (
                                            <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
                                                <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center">
                                                    <Mail className="w-8 h-8 text-slate-400" />
                                                </div>
                                                <div className="space-y-1">
                                                    <h3 className="font-bold text-slate-900">Contact for Pricing</h3>
                                                    <p className="text-xs text-slate-400 max-w-xs">Clients will reach out to you directly to discuss the cost based on their specific needs.</p>
                                                </div>
                                            </div>
                                        )}

                                        <div className="flex justify-end gap-2 pt-4">
                                            <Button
                                                variant="outline"
                                                onClick={prevStep}
                                                className="h-10 px-6 rounded-full border-slate-200 font-bold text-slate-800 text-sm hover:bg-slate-50 outline-none"
                                            >
                                                Previous
                                            </Button>
                                            <Button
                                                className="h-10 px-10 rounded-full bg-black hover:bg-black/90 text-white font-bold text-sm min-w-[140px] flex items-center justify-center gap-2"
                                                onClick={handlePublish}
                                                disabled={isPublishing}
                                            >
                                                {isPublishing ? (
                                                    <>
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                        <span>Please wait...</span>
                                                    </>
                                                ) : "Publish"}
                                            </Button>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>
            </div>

            <style jsx global>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: #e2e8f0;
                    border-radius: 10px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: #cbd5e1;
                }
            `}</style>
        </div>
    )
}
