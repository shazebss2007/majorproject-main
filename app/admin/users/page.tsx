import { auth } from "@/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ImpersonateButton } from "@/components/ImpersonateButton"
import { UserSearch } from "@/components/user-search"

export default async function AdminUsersPage({
    searchParams
}: {
    searchParams: Promise<{ query?: string }>
}) {
    const { query } = await searchParams
    const session = await auth()

    // Safety check: Ensure user is actually an admin
    if (!session?.user) redirect("/signin")

    const currentUser = await db.user.findUnique({
        where: { id: session.user.id },
        select: { role: true, id: true }
    })

    if (currentUser?.role !== "ADMIN") {
        redirect("/dashboard")
    }

    const users = await db.user.findMany({
        where: query ? {
            OR: [
                { username: { contains: query, mode: 'insensitive' } },
                { email: { contains: query, mode: 'insensitive' } }
            ]
        } : {},
        orderBy: { createdAt: 'desc' },
        select: {
            id: true,
            username: true,
            email: true,
            avatarUrl: true,
            role: true,
            activeProfile: true,
            createdAt: true,
            isOnline: true
        }
    })

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight">User Management</h1>
                    <p className="text-slate-500 font-medium">View and manage all platform users</p>
                </div>
                <div className="flex items-center gap-4">
                    <UserSearch />
                    <div className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-bold whitespace-nowrap">
                        {users.length} Total Users
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <Table>
                    <TableHeader className="bg-slate-50">
                        <TableRow>
                            <TableHead className="font-bold text-slate-900">User</TableHead>
                            <TableHead className="font-bold text-slate-900">Email</TableHead>
                            <TableHead className="font-bold text-slate-900">Role</TableHead>
                            <TableHead className="font-bold text-slate-900">Profile</TableHead>
                            <TableHead className="font-bold text-slate-900">Joined</TableHead>
                            <TableHead className="font-bold text-slate-900">Status</TableHead>
                            <TableHead className="font-bold text-slate-900 text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {users.map((user) => (
                            <TableRow key={user.id} className="hover:bg-slate-50/50 transition-colors">
                                <TableCell>
                                    <div className="flex items-center gap-3">
                                        <Avatar className="w-9 h-9 border border-slate-200">
                                            <AvatarImage src={user.avatarUrl || ""} />
                                            <AvatarFallback className="bg-indigo-50 text-indigo-600 font-bold text-xs">
                                                {user.username.slice(0, 2).toUpperCase()}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="flex flex-col">
                                            <span className="font-bold text-slate-900">@{user.username}</span>
                                            <span className="text-[10px] text-slate-400 font-medium truncate max-w-[120px]">{user.id}</span>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell className="text-sm text-slate-600 font-medium">{user.email}</TableCell>
                                <TableCell>
                                    <Badge className={user.role === "ADMIN" ? "bg-slate-900" : "bg-slate-100 text-slate-600 hover:bg-slate-100 border-none"}>
                                        {user.role}
                                    </Badge>
                                </TableCell>
                                <TableCell>
                                    <Badge variant="outline" className="font-bold border-slate-200">
                                        {user.activeProfile}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-sm text-slate-500 font-medium">
                                    {new Date(user.createdAt).toLocaleDateString()}
                                </TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-1.5">
                                        <div className={`w-2 h-2 rounded-full ${user.isOnline ? "bg-emerald-500" : "bg-slate-300"}`} />
                                        <span className="text-xs font-bold text-slate-500">{user.isOnline ? "Online" : "Offline"}</span>
                                    </div>
                                </TableCell>
                                <TableCell className="text-right">
                                    {user.id !== currentUser?.id && (
                                        <ImpersonateButton userId={user.id} username={user.username} />
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    )
}

