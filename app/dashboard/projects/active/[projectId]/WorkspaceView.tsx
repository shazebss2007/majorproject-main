"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { FileText, MessageSquare, Clock, Paperclip, Send, CheckCircle2, PlayCircle, Lock } from "lucide-react"
import { ReviewDialog } from "./ReviewDialog"

interface WorkspaceProps {
    project: {
        id: string
        title: string
        status: string
        milestones: any[]
        clientId: string
        freelancerId: string
        orderId: string | null
    }
    currentUserId: string
}

export function WorkspaceView({ project, currentUserId }: WorkspaceProps) {
    const [messages, setMessages] = useState([
        { id: 1, sender: "System", text: "Project started. Terms agreed by both parties.", time: "Just now" }
    ])
    const [reviewOpen, setReviewOpen] = useState(false)

    // true when the logged-in user is the client (buyer) of this project
    const isClient = currentUserId === project.clientId

    const handleSendMessage = () => {
        const newMsg = { id: messages.length + 1, sender: "You", text: "Hello! Ready to start.", time: "Just now" }
        setMessages([...messages, newMsg])
    }

    return (
        <div className="h-[calc(100vh-100px)] flex flex-col md:flex-row gap-6 p-6 bg-slate-50/50">

            {/* DEV DEBUG — remove before prod */}
            {process.env.NODE_ENV === "development" && (
                <div className="absolute top-0 left-0 right-0 z-50 bg-yellow-100 border-b border-yellow-300 text-yellow-800 text-[11px] font-mono px-4 py-1 flex gap-4">
                    <span>currentUserId: <strong>{currentUserId}</strong></span>
                    <span>clientId: <strong>{project.clientId}</strong></span>
                    <span>isClient: <strong>{String(isClient)}</strong></span>
                </div>
            )}

            {/* ── Sidebar ── */}
            <div className="md:w-1/3 flex flex-col gap-6">
                <Card className="border-none shadow-sm bg-white">
                    <CardHeader>
                        <CardTitle className="text-xl font-bold">{project.title}</CardTitle>
                        <div className="flex items-center gap-2 mt-2">
                            <Badge className="bg-emerald-500 hover:bg-emerald-600">Active</Badge>
                            <span className="text-xs text-muted-foreground">In Progress</span>
                        </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                        {/* Timeline */}
                        <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                            <div className="flex items-center gap-3">
                                <div className="h-8 w-8 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center">
                                    <Clock className="h-4 w-4" />
                                </div>
                                <div className="text-sm">
                                    <p className="font-medium">Timeline</p>
                                    <p className="text-xs text-muted-foreground">On Track</p>
                                </div>
                            </div>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                <PlayCircle className="h-4 w-4" />
                            </Button>
                        </div>

                        {/* Deliverables */}
                        <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                            <div className="flex items-center gap-3">
                                <div className="h-8 w-8 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center">
                                    <FileText className="h-4 w-4" />
                                </div>
                                <div className="text-sm">
                                    <p className="font-medium">Deliverables</p>
                                    <p className="text-xs text-muted-foreground">0/3 submitted</p>
                                </div>
                            </div>
                            <Button variant="ghost" size="sm" className="h-8 px-3 text-xs">View</Button>
                        </div>

                        {/* ── Complete Project — always visible, role-aware ── */}
                        <div className="pt-2 space-y-1">
                            {isClient ? (
                                <>
                                    <Button
                                        onClick={() => setReviewOpen(true)}
                                        className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-200/60 flex items-center justify-center gap-2 transition-all"
                                    >
                                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                                        Complete Project
                                    </Button>
                                    <p className="text-[11px] text-slate-400 text-center">
                                        Leave a review to mark this project as completed.
                                    </p>
                                </>
                            ) : (
                                <>
                                    <Button
                                        disabled
                                        className="w-full h-11 rounded-xl bg-slate-100 text-slate-400 font-bold flex items-center justify-center gap-2"
                                    >
                                        <Lock className="h-4 w-4 shrink-0" />
                                        Complete Project
                                    </Button>
                                    <p className="text-[11px] text-slate-400 text-center">
                                        Only the client can mark this project as completed.
                                    </p>
                                </>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Files */}
                <Card className="flex-1 flex flex-col border-none shadow-sm bg-white overflow-hidden">
                    <CardHeader className="pb-3 border-b">
                        <CardTitle className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                            Files &amp; Assets
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="flex-1 flex items-center justify-center p-6 text-center text-muted-foreground border-dashed border-2 m-4 rounded-xl border-slate-100 bg-slate-50/50 hover:bg-slate-100/50 transition-colors cursor-pointer">
                        <div>
                            <Paperclip className="h-8 w-8 mx-auto mb-2 opacity-40" />
                            <p className="text-sm font-medium">Upload files here</p>
                            <p className="text-xs opacity-60">Drag &amp; drop or click to browse</p>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* ── Chat / Activity Stream ── */}
            <Card className="flex-1 flex flex-col border-none shadow-md bg-white overflow-hidden">
                <CardHeader className="border-b bg-white">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-indigo-100 text-indigo-600 rounded-xl flex items-center justify-center">
                            <MessageSquare className="h-5 w-5" />
                        </div>
                        <div>
                            <CardTitle className="text-lg">Project Board</CardTitle>
                            <CardDescription>Chat, updates, and submissions</CardDescription>
                        </div>
                    </div>
                </CardHeader>

                <CardContent className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/30">
                    {messages.map((msg) => (
                        <div
                            key={msg.id}
                            className={`flex ${msg.sender === "You" ? "justify-end" : "justify-start"}`}
                        >
                            <div
                                className={`max-w-[80%] p-4 rounded-2xl text-sm ${msg.sender === "System"
                                    ? "bg-slate-100 text-slate-500 text-center w-full max-w-none text-xs font-semibold uppercase tracking-wide py-2"
                                    : msg.sender === "You"
                                        ? "bg-blue-600 text-white rounded-br-none shadow-md shadow-blue-200"
                                        : "bg-white border text-slate-800 rounded-bl-none shadow-sm"
                                    }`}
                            >
                                {msg.text}
                            </div>
                        </div>
                    ))}
                </CardContent>

                <div className="p-4 bg-white border-t flex gap-3 items-center">
                    <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl text-slate-400 hover:bg-slate-100">
                        <Paperclip className="h-5 w-5" />
                    </Button>
                    <input
                        className="flex-1 bg-slate-100 border-none rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
                        placeholder="Type a message…"
                    />
                    <Button
                        className="h-10 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200"
                        onClick={handleSendMessage}
                    >
                        <Send className="h-4 w-4" />
                    </Button>
                </div>
            </Card>

            {/* ── Review Dialog ── */}
            <ReviewDialog
                projectId={project.id}
                projectTitle={project.title}
                open={reviewOpen}
                onOpenChange={setReviewOpen}
            />
        </div>
    )
}
