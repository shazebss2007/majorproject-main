"use client"

import { useState } from "react"
import { format } from "date-fns"
import {
    ArrowDownLeft,
    ArrowUpRight,
    Calendar,
    CreditCard,
    Download,
    ExternalLink,
    Filter,
    MoreHorizontal,
    Search,
    IndianRupee,
    Briefcase,
    ShoppingBag,
    Wrench,
    ArrowRight
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import Link from "next/link"

interface Transaction {
    id: string
    type: string
    amount: number
    paymentFor: string
    referenceId: string
    title: string
    paymentMode: string
    role: string
    status: string
    date: Date | string
}

interface HistoryClientProps {
    initialTransactions: Transaction[]
    userRole: 'client' | 'freelancer'
}

export default function HistoryClient({ initialTransactions, userRole }: HistoryClientProps) {
    const [timeFilter, setTimeFilter] = useState('all')
    const [typeFilter, setTypeFilter] = useState('all')
    const [forFilter, setForFilter] = useState('all')

    // Filter Logic
    const filteredTransactions = initialTransactions.filter(txn => {
        // Role is implicitly filtered by server-side fetching, but we can double check if needed.
        // The server fetches based on active profile, so all transactions passed here are relevant.

        if (typeFilter !== 'all' && txn.type !== typeFilter) return false
        if (forFilter !== 'all' && txn.paymentFor !== forFilter) return false

        // Time filter logic
        if (timeFilter !== 'all') {
            const txnDate = new Date(txn.date)
            const now = new Date()
            if (timeFilter === 'this_week') {
                const oneWeekAgo = new Date(now.setDate(now.getDate() - 7))
                if (txnDate < oneWeekAgo) return false
            }
            if (timeFilter === 'this_month') {
                const oneMonthAgo = new Date(now.setMonth(now.getMonth() - 1))
                if (txnDate < oneMonthAgo) return false
            }
            if (timeFilter === 'this_year') {
                const oneYearAgo = new Date(now.setFullYear(now.getFullYear() - 1))
                if (txnDate < oneYearAgo) return false
            }
        }
        return true
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

    // Metrics Calculation
    const metrics = {
        totalAmount: filteredTransactions
            .filter(t => t.status === 'success')
            .reduce((acc, curr) => acc + curr.amount, 0),
        count: filteredTransactions.length,
        completedWork: filteredTransactions.filter(t => t.status === 'success').length
    }

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
        }).format(amount)
    }

    const getStatusBadge = (status: string) => {
        const s = status.toLowerCase()
        switch (s) {
            case 'success':
                return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 hover:bg-green-50">Success</Badge>
            case 'pending':
                return <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-50">Pending</Badge>
            case 'failed':
                return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 hover:bg-red-50">Failed</Badge>
            default:
                return <Badge variant="outline">{status}</Badge>
        }
    }

    const getTypeIcon = (type: string) => {
        if (type === 'credit') {
            return <ArrowDownLeft className="h-4 w-4 text-green-600" />
        }
        return <ArrowUpRight className="h-4 w-4 text-red-600" />
    }

    const getPaymentForIcon = (paymentFor: string) => {
        switch (paymentFor) {
            case 'service': return <Wrench className="h-3 w-3 mr-1" />
            case 'product': return <ShoppingBag className="h-3 w-3 mr-1" />
            case 'job': return <Briefcase className="h-3 w-3 mr-1" />
            default: return null
        }
    }

    const downloadStatement = () => {
        // Dynamic import to avoid SSR issues
        import('jspdf').then(jsPDF => {
            import('jspdf-autotable').then(autoTable => {
                const doc = new jsPDF.default()

                doc.setFontSize(18)
                doc.text("Payment History Statement", 14, 22)

                doc.setFontSize(11)
                doc.setTextColor(100)
                doc.text(`Generated on: ${format(new Date(), "MMM d, yyyy, h:mm a")}`, 14, 30)

                const tableColumn = ["Transaction ID", "Date", "Type", "Amount", "For", "Title", "Mode", "Status"]
                const tableRows = filteredTransactions.map(txn => [
                    txn.id.slice(0, 8),
                    format(new Date(txn.date), "yyyy-MM-dd"),
                    txn.type,
                    formatCurrency(txn.amount),
                    txn.paymentFor,
                    txn.title,
                    txn.paymentMode,
                    txn.status
                ])

                // @ts-ignore
                autoTable.default(doc, {
                    head: [tableColumn],
                    body: tableRows,
                    startY: 40,
                    theme: 'grid',
                    headStyles: { fillColor: [15, 23, 42] },
                    styles: { fontSize: 8 },
                    columnStyles: {
                        0: { cellWidth: 20 }, // ID
                        1: { cellWidth: 25 }, // Date
                        2: { cellWidth: 15 }, // Type
                        3: { cellWidth: 25, halign: 'right' }, // Amount
                        4: { cellWidth: 20 }, // For
                        5: { cellWidth: 'auto' }, // Title (Takes remaining space)
                        6: { cellWidth: 20 }, // Mode
                        7: { cellWidth: 20 }, // Status
                    }
                })

                doc.save(`statement_${format(new Date(), "yyyy-MM-dd")}.pdf`)
            })
        })
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Payment History</h1>
                    <p className="text-muted-foreground">View your transaction statements and payment details.</p>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-3">
                <Card className="shadow-none border-slate-200">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            {userRole === 'client' ? 'Total Spent' : 'Total Earned'}
                        </CardTitle>
                        <IndianRupee className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatCurrency(metrics.totalAmount)}</div>
                        <p className="text-xs text-muted-foreground">
                            {userRole === 'client' ? 'Lifetime spend across all services' : 'Lifetime earnings'}
                        </p>
                    </CardContent>
                </Card>
                <Card className="shadow-none border-slate-200">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Transactions</CardTitle>
                        <CreditCard className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{metrics.count}</div>
                        <p className="text-xs text-muted-foreground">
                            {userRole === 'client' ? 'Processed payments' : 'Incoming payments'}
                        </p>
                    </CardContent>
                </Card>
                <Card className="shadow-none border-slate-200">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            {userRole === 'client' ? 'Jobs & Services' : 'Completed Work'}
                        </CardTitle>
                        <Briefcase className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{metrics.completedWork}</div>
                        <p className="text-xs text-muted-foreground">
                            {userRole === 'client' ? 'Paid engagements' : 'Successful deliveries'}
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3">
                <Select value={timeFilter} onValueChange={setTimeFilter}>
                    <SelectTrigger className="w-[140px] bg-white">
                        <SelectValue placeholder="Time Period" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Time</SelectItem>
                        <SelectItem value="this_week">This Week</SelectItem>
                        <SelectItem value="this_month">This Month</SelectItem>
                        <SelectItem value="this_year">This Year</SelectItem>
                    </SelectContent>
                </Select>

                <Select value={typeFilter} onValueChange={setTypeFilter}>
                    <SelectTrigger className="w-[140px] bg-white">
                        <SelectValue placeholder="Type" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Types</SelectItem>
                        <SelectItem value="credit">Credit (+)</SelectItem>
                        <SelectItem value="debit">Debit (-)</SelectItem>
                    </SelectContent>
                </Select>

                <Select value={forFilter} onValueChange={setForFilter}>
                    <SelectTrigger className="w-[140px] bg-white">
                        <SelectValue placeholder="Payment For" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Categories</SelectItem>
                        <SelectItem value="service">Service</SelectItem>
                        <SelectItem value="product">Product</SelectItem>
                        <SelectItem value="job">Job</SelectItem>
                    </SelectContent>
                </Select>

                <Button variant="outline" size="sm" className="ml-auto" onClick={downloadStatement}>
                    <Download className="h-4 w-4 mr-2" />
                    Download Statement
                </Button>
            </div>

            {/* Transaction Table */}
            <div className="rounded-md border bg-white shadow-sm overflow-hidden">
                <Table>
                    <TableHeader className="bg-slate-50 sticky top-0 z-10">
                        <TableRow>
                            <TableHead className="w-[120px]">Transaction ID</TableHead>
                            <TableHead className="w-[90px]">Type</TableHead>
                            <TableHead className="w-[100px]">Amount</TableHead>
                            <TableHead className="w-[110px]">Payment For</TableHead>
                            <TableHead className="min-w-[200px]">Title</TableHead>
                            <TableHead className="w-[100px]">Payment Mode</TableHead>
                            <TableHead className="w-[100px]">Status</TableHead>
                            <TableHead>Date & Time</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredTransactions.length > 0 ? (
                            filteredTransactions.map((txn) => (
                                <TableRow key={txn.id} className="hover:bg-slate-50/50">
                                    <TableCell className="font-mono text-xs text-muted-foreground">
                                        {txn.id.slice(0, 8)}...
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-1.5">
                                            {getTypeIcon(txn.type)}
                                            <span className={`text-xs font-medium ${txn.type === 'credit' ? 'text-green-700' : 'text-red-700'}`}>
                                                {txn.type === 'credit' ? 'Credit' : 'Debit'}
                                            </span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="font-medium">
                                        <span className={txn.type === 'credit' ? 'text-green-600' : 'text-slate-900'}>
                                            {txn.type === 'credit' ? '+' : '-'}
                                            {formatCurrency(txn.amount)}
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center text-xs font-medium text-slate-600 bg-slate-100 px-2 py-1 rounded-md w-fit capitalize">
                                            {getPaymentForIcon(txn.paymentFor)}
                                            {txn.paymentFor}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-col">
                                            <span className="text-sm font-medium text-slate-900" title={txn.title}>
                                                {txn.title}
                                            </span>
                                            <span className="text-xs text-muted-foreground font-mono">
                                                Ref: {txn.referenceId.slice(0, 8)}...
                                            </span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-sm text-slate-600">
                                        {txn.paymentMode}
                                    </TableCell>
                                    <TableCell>
                                        {getStatusBadge(txn.status)}
                                    </TableCell>
                                    <TableCell className="text-sm text-slate-600">
                                        <div className="flex flex-col">
                                            <span>{format(new Date(txn.date), "MMM d, yyyy")}</span>
                                            <span className="text-xs text-muted-foreground">{format(new Date(txn.date), "h:mm a")}</span>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={8} className="h-48 text-center">
                                    <div className="flex flex-col items-center justify-center text-muted-foreground">
                                        <HistoryIcon className="h-10 w-10 mb-2 opacity-20" />
                                        <p className="font-medium">No transactions found</p>
                                        <p className="text-xs">Your payment history will appear here.</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    )
}

function HistoryIcon(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
            <path d="M12 7v5l4 2" />
        </svg>
    )
}
