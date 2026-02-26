import { auth } from "@/auth"
import { db } from "@/lib/db"
import { notFound, redirect } from "next/navigation"
import { markOrderComplete, cancelOrder } from "@/app/actions/manageOrder"
import { startConversation } from "@/app/actions/chat" // <--- Chat Action
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    CheckCircle2,
    Clock,
    User,
    Package,
    Download,
    ExternalLink,
    Star,
    MessageCircle, // <--- Chat Icon
    ArrowLeft,
    XCircle
} from "lucide-react"
import Link from "next/link"
import ReviewForm from "@/components/ReviewForm"
import { ServicePriceDisplay } from "@/components/ServicePriceDisplay"

interface PageProps {
    params: Promise<{ orderId: string }>
}

export default async function OrderPage({ params }: PageProps) {
    const session = await auth()
    if (!session?.user) return redirect("/signin")

    const { orderId } = await params

    const order = await db.order.findUnique({
        where: { id: orderId },
        include: {
            service: true,
            buyer: true,
            seller: true,
            review: true  // Include the review for THIS specific order
        }
    })

    if (!order) return notFound()

    // Review is now directly linked to the order
    const review = order.review

    const isSeller = session.user.id === order.sellerId
    const isBuyer = session.user.id === order.buyerId

    if (!isSeller && !isBuyer) {
        return <div className="p-10 text-center">Unauthorized</div>
    }

    const isCompleted = order.status === "COMPLETED"
    const isCancelled = order.status === "CANCELLED"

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
                            <h1 className="text-2xl font-bold text-slate-900">Order #{order.id.slice(0, 8)}</h1>
                            <p className="text-slate-500">Placed on {order.createdAt.toLocaleDateString()}</p>
                        </div>
                    </div>
                    <div className={`px-4 py-2 rounded-full font-bold text-sm ${isCompleted ? "bg-green-100 text-green-700"
                        : isCancelled ? "bg-red-100 text-red-700"
                            : "bg-yellow-100 text-yellow-700"
                        }`}>
                        {order.status}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

                    {/* MAIN CONTENT */}
                    <div className="md:col-span-2 space-y-6">

                        {/* GIG SUMMARY */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-lg">Order Details</CardTitle>
                            </CardHeader>
                            <CardContent className="flex gap-4">
                                <img
                                    src={order.service?.images[0] || "/placeholder.jpg"}
                                    className="w-24 h-16 object-cover rounded bg-slate-200"
                                    alt="Service thumbnail"
                                />
                                <div>
                                    <h3 className="font-semibold text-slate-900">{order.service?.title}</h3>
                                    <div className="flex items-center gap-4 text-sm text-slate-500 mt-1">
                                        <span className="flex items-center gap-1"><Package className="w-4 h-4" /> Standard Package</span>
                                        <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> {order.service?.deliveryTime} Days Delivery</span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* --- DELIVERY SECTION --- */}
                        <Card className={
                            isCompleted ? "border-green-200 bg-green-50/50"
                                : isCancelled ? "border-red-200 bg-red-50/50"
                                    : "border-blue-200 bg-blue-50/50"
                        }>
                            <CardContent className="p-8 space-y-4">

                                {isCompleted ? (
                                    // 1. COMPLETED VIEW
                                    <div className="text-center">
                                        <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <CheckCircle2 className="w-8 h-8" />
                                        </div>
                                        <h2 className="text-xl font-bold text-green-800">Order Completed!</h2>
                                        <p className="text-green-700 max-w-md mx-auto mb-6">
                                            The seller has delivered the work.
                                        </p>

                                        {order.deliveryUrl && (
                                            <Link href={order.deliveryUrl} target="_blank" rel="noopener noreferrer">
                                                <Button className="bg-green-600 hover:bg-green-700 text-white w-full md:w-auto">
                                                    <Download className="w-4 h-4 mr-2" />
                                                    Download Delivered Work
                                                </Button>
                                            </Link>
                                        )}
                                    </div>
                                ) : isCancelled ? (
                                    // 2. CANCELLED VIEW
                                    <div className="text-center">
                                        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <XCircle className="w-8 h-8" />
                                        </div>
                                        <h2 className="text-xl font-bold text-red-800">Order Cancelled</h2>
                                        <p className="text-red-700 max-w-md mx-auto mt-2">
                                            {isSeller
                                                ? "You cancelled this order. The buyer has been notified."
                                                : "This order was cancelled by the seller."
                                            }
                                        </p>
                                        <Link href="/" className="inline-block mt-6">
                                            <Button variant="outline">
                                                Browse Other Services
                                            </Button>
                                        </Link>
                                    </div>
                                ) : (
                                    // 3. PENDING VIEW
                                    <div className="text-center">
                                        <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <Clock className="w-8 h-8" />
                                        </div>
                                        <h2 className="text-xl font-bold text-blue-800">Order in Progress</h2>

                                        {isSeller ? (
                                            // SELLER FORM: PASTE LINK
                                            <div className="space-y-4 mt-6 text-left bg-white p-6 rounded-lg border shadow-sm">
                                                <h3 className="font-semibold text-slate-900">Deliver your work</h3>
                                                <p className="text-sm text-slate-500 mb-4">
                                                    Paste a link to your files (Google Drive, Dropbox, WeTransfer, etc.) to complete this order.
                                                </p>

                                                <form action={markOrderComplete} className="space-y-4">
                                                    <input type="hidden" name="orderId" value={order.id} />

                                                    <div className="space-y-2">
                                                        <Label htmlFor="url">File Link</Label>
                                                        <Input
                                                            id="url"
                                                            name="deliveryUrl"
                                                            placeholder="https://drive.google.com/..."
                                                            required
                                                            type="url"
                                                        />
                                                    </div>

                                                    <Button type="submit" size="lg" className="w-full bg-blue-600 hover:bg-blue-700">
                                                        Send & Complete Order
                                                    </Button>
                                                </form>

                                                {/* Cancel Order Option */}
                                                <div className="mt-6 pt-4 border-t">
                                                    <form action={cancelOrder}>
                                                        <input type="hidden" name="orderId" value={order.id} />
                                                        <Button
                                                            type="submit"
                                                            variant="outline"
                                                            className="w-full text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300"
                                                        >
                                                            <XCircle className="w-4 h-4 mr-2" />
                                                            Cancel Order
                                                        </Button>
                                                    </form>
                                                    <p className="text-xs text-slate-400 mt-2 text-center">
                                                        Cancelling will notify the buyer
                                                    </p>
                                                </div>
                                            </div>
                                        ) : (
                                            // BUYER VIEW
                                            <p className="text-blue-700 mt-2">
                                                The seller <strong>{order.seller.username}</strong> is working. You will receive a notification and a download link here once they finish.
                                            </p>
                                        )}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* --- REVIEW SECTION --- */}

                        {/* 1. Show Review Form: ONLY if Completed AND Current User is Buyer AND No Review exists */}
                        {isCompleted && isBuyer && !review && (
                            <ReviewForm serviceId={order.serviceId!} orderId={order.id} />
                        )}

                        {/* 2. Show Review Display: If Completed AND Review exists (Visible to both Buyer and Seller) */}
                        {isCompleted && review && (
                            <Card className="bg-white border-slate-200 shadow-sm">
                                <CardHeader className="border-b border-slate-100 pb-4">
                                    <CardTitle className="text-lg flex items-center justify-between">
                                        <span>{isBuyer ? "Your Review" : "Client Review"}</span>
                                        <div className="flex gap-1">
                                            {[1, 2, 3, 4, 5].map((star) => (
                                                <Star
                                                    key={star}
                                                    className={`w-5 h-5 ${star <= review.rating ? "fill-yellow-400 text-yellow-400" : "text-slate-200"}`}
                                                />
                                            ))}
                                        </div>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="pt-6">
                                    <p className="text-slate-700 italic text-lg">"{review.comment}"</p>
                                    <div className="mt-4 flex items-center gap-2">
                                        <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center font-bold text-xs text-slate-500 overflow-hidden">
                                            {order.buyer.avatarUrl ? (
                                                <img src={order.buyer.avatarUrl} className="w-full h-full object-cover" alt="" />
                                            ) : (
                                                order.buyer.username.charAt(0).toUpperCase()
                                            )}
                                        </div>
                                        <p className="text-sm font-medium text-slate-900">{order.buyer.username}</p>
                                        <p className="text-xs text-slate-400">• Verified Purchase</p>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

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
                                    {/* Display Avatar of the "Other Person" */}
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

                                    {/* --- SEND MESSAGE BUTTON (Starts Chat) --- */}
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
                                    <span className="text-slate-500">Item Price</span>
                                    <ServicePriceDisplay price={order.price} size="md" />
                                </div>
                                <Separator className="my-2" />
                                <div className="flex justify-between items-center text-lg font-bold">
                                    <span>Total</span>
                                    <ServicePriceDisplay price={order.price} size="lg" />
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                </div>
            </div>
        </div>
    )
}