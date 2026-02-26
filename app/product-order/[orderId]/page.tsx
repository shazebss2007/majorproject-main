import { auth } from "@/auth"
import { db } from "@/lib/db"
import { notFound, redirect } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
    CheckCircle2,
    Clock,
    Package,
    Download,
    ArrowLeft,
    User,
    MessageCircle,
    AlertTriangle,
    ExternalLink
} from "lucide-react"
import Link from "next/link"
import { ServicePriceDisplay } from "@/components/ServicePriceDisplay"
import { startConversation } from "@/app/actions/chat"
import { Separator } from "@/components/ui/separator"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { raiseProductDispute } from "@/app/actions/manageProduct"

interface PageProps {
    params: Promise<{ orderId: string }>
}

export default async function ProductOrderPage({ params }: PageProps) {
    const session = await auth()
    if (!session?.user) return redirect("/signin")

    const { orderId } = await params

    const orders: any[] = await db.$queryRaw`
        SELECT * FROM "Order" WHERE "id" = ${orderId} LIMIT 1
    `
    const orderBase = orders[0]

    if (!orderBase) return notFound()

    // Fetch relations
    const [product, buyer, seller] = await Promise.all([
        orderBase.productId ? db.product.findUnique({ where: { id: orderBase.productId } }) : null,
        db.user.findUnique({ where: { id: orderBase.buyerId } }),
        db.user.findUnique({ where: { id: orderBase.sellerId } }),
    ])

    const order = {
        ...orderBase,
        product,
        buyer,
        seller,
    }

    if (!order.product) {
        // Not a product order, redirect to service order
        return redirect(`/service-order/${orderId}`)
    }

    const isSeller = session.user.id === order.sellerId
    const isBuyer = session.user.id === order.buyerId

    // Allow admins to view any order
    const currentUser = await db.user.findUnique({ where: { id: session.user.id }, select: { role: true } })
    const isAdmin = currentUser?.role === "ADMIN"

    if (!isSeller && !isBuyer && !isAdmin) {
        return <div className="p-10 text-center">Unauthorized</div>
    }

    const isDisputed = order.status === "DISPUTED"
    const isCancelled = order.status === "CANCELLED"

    // Fetch dispute info if it exists
    let dispute = null
    if (isDisputed) {
        dispute = await db.dispute.findFirst({
            where: { orderId: orderId },
            orderBy: { createdAt: 'desc' }
        })
    }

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
                            <h1 className="text-2xl font-bold text-slate-900">Product Order #{order.id.slice(0, 8)}</h1>
                            <p className="text-slate-500">Placed on {order.createdAt.toLocaleDateString()}</p>
                        </div>
                    </div>
                    <div className={`px-4 py-2 rounded-full font-bold text-sm ${order.status === "COMPLETED" ? "bg-green-100 text-green-700" :
                        isDisputed ? "bg-amber-100 text-amber-700" :
                            isCancelled ? "bg-red-100 text-red-700" :
                                "bg-blue-100 text-blue-700"
                        }`}>
                        {order.status}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

                    {/* MAIN CONTENT */}
                    <div className="md:col-span-2 space-y-6">

                        {order.product?.isRemoved && (
                            <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
                                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-sm font-bold text-red-800">Original Listing Removed</p>
                                    <p className="text-xs text-red-700 mt-0.5">
                                        This product has been removed by platform administrators. Your order remains active and you can still download your files, but the original listing details are no longer public.
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* SUMMARY */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-lg">Order Details</CardTitle>
                            </CardHeader>
                            <CardContent className="flex gap-4">
                                <img
                                    src={order.product?.images[0] || "/placeholder.jpg"}
                                    className="w-24 h-16 object-cover rounded bg-slate-200"
                                    alt="Thumbnail"
                                />
                                <div>
                                    <h3 className="font-semibold text-slate-900">{order.product?.name}</h3>
                                    <div className="flex items-center gap-4 text-sm text-slate-500 mt-1">
                                        <span className="flex items-center gap-1"><Package className="w-4 h-4" /> Digital Asset</span>
                                        <span className="flex items-center gap-1">
                                            <Clock className="w-4 h-4" />
                                            Instant Delivery
                                        </span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* PRODUCT DOWNLOAD CARD */}
                        <Card className={
                            isDisputed ? "border-amber-200 bg-amber-50/50" :
                                isCancelled ? "border-red-200 bg-red-50/50" :
                                    "border-green-200 bg-green-50/50"
                        }>
                            <CardContent className="p-8 space-y-4">
                                {isDisputed ? (
                                    <div className="text-center">
                                        <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <AlertTriangle className="w-8 h-8" />
                                        </div>
                                        <h2 className="text-xl font-bold text-amber-800">Order Disputed</h2>
                                        <p className="text-amber-700 max-w-md mx-auto mb-6">
                                            This order is currently under review by our safety team. No funds will be released until a resolution is reached.
                                        </p>
                                        <div className="flex flex-col gap-3 max-w-sm mx-auto">
                                            {dispute && (
                                                <Link href={`/dashboard/projects/disputes/${dispute.id}`}>
                                                    <Button className="w-full bg-amber-600 hover:bg-amber-700 text-white h-12">
                                                        <ExternalLink className="w-4 h-4 mr-2" />
                                                        Go to Dispute Resolution
                                                    </Button>
                                                </Link>
                                            )}
                                        </div>
                                    </div>
                                ) : isCancelled ? (
                                    <div className="text-center">
                                        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <AlertTriangle className="w-8 h-8" />
                                        </div>
                                        <h2 className="text-xl font-bold text-red-800">Order Cancelled</h2>
                                        <p className="text-red-700 max-w-md mx-auto mb-6">
                                            This order has been cancelled and is no longer active.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="text-center">
                                        <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <CheckCircle2 className="w-8 h-8" />
                                        </div>
                                        <h2 className="text-xl font-bold text-green-800">
                                            Product Ready!
                                        </h2>
                                        <p className="text-green-700 max-w-md mx-auto mb-6">
                                            Thank you for your purchase. Your files are ready for download below.
                                        </p>

                                        {/* Product Files */}
                                        <div className="space-y-3 max-w-sm mx-auto">
                                            {order.product.fileUrls && order.product.fileUrls.length > 0 ? (
                                                order.product.fileUrls.map((url: string, idx: number) => (
                                                    <Link key={idx} href={url} target="_blank" rel="noopener noreferrer" className="block">
                                                        <Button className="w-full bg-green-600 hover:bg-green-700 text-white h-12 text-base">
                                                            <Download className="w-4 h-4 mr-2" />
                                                            Download File {order.product.fileUrls.length > 1 ? idx + 1 : ""}
                                                        </Button>
                                                    </Link>
                                                ))
                                            ) : (
                                                <div className="bg-white/50 p-4 rounded-lg border border-green-200 text-green-800 text-sm">
                                                    No file links found. Please contact the seller.
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* SIDEBAR */}
                    <div className="space-y-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-sm uppercase tracking-wider text-slate-500">
                                    {isSeller ? "Buyer" : "Seller"}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center overflow-hidden font-bold text-slate-500">
                                    {(isSeller ? order.buyer.avatarUrl : order.seller.avatarUrl) ? (
                                        <img
                                            src={isSeller ? order.buyer.avatarUrl! : order.seller.avatarUrl!}
                                            className="w-full h-full object-cover"
                                            alt="User avatar"
                                        />
                                    ) : (
                                        <User className="w-5 h-5" />
                                    )}
                                </div>
                                <div>
                                    <p className="font-bold text-slate-900">
                                        {isSeller ? order.buyer.username : order.seller.username}
                                    </p>

                                    <form action={async () => {
                                        "use server"
                                        await startConversation(isSeller ? order.buyerId : order.sellerId)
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
                                    <span className="text-slate-500">Product Price</span>
                                    <ServicePriceDisplay price={order.price} size="md" />
                                </div>
                                <Separator className="my-2" />
                                <div className="flex justify-between items-center text-lg font-bold">
                                    <span>Total</span>
                                    <ServicePriceDisplay price={order.price} size="lg" />
                                </div>
                            </CardContent>
                        </Card>

                        {isBuyer && !isDisputed && !isCancelled && (
                            <Card className="border-red-200 bg-red-50/50">
                                <CardHeader className="pb-3 text-red-800">
                                    <div className="flex items-center gap-2">
                                        <AlertTriangle className="w-4 h-4" />
                                        <CardTitle className="text-sm font-bold">Raise Dispute</CardTitle>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <p className="text-xs text-red-700 leading-relaxed">
                                        If there is an issue with the product or its files, you can open a dispute. Our team will review the case.
                                    </p>
                                    <form action={raiseProductDispute} className="space-y-3">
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
        </div>
    )
}
