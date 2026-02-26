import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { Shield, ShoppingBag, Package, Briefcase, Clock, ExternalLink } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Price } from "@/components/Price"
import Link from "next/link"

import { ModerateListingButton } from "@/components/admin/ModerateListingButton"

export default async function AdminModerationPage({
    searchParams
}: {
    searchParams: Promise<{ tab?: string }>
}) {
    const { tab } = await searchParams
    const session = await auth()
    if (!session?.user) redirect("/signin")

    const user = await db.user.findUnique({
        where: { id: session.user.id },
        select: { role: true }
    })

    if (user?.role !== "ADMIN") redirect("/dashboard")

    const activeTab = tab || "services"

    const [services, products, jobs] = await Promise.all([
        db.service.findMany({
            where: { isRemoved: false },
            orderBy: { createdAt: 'desc' },
            take: 20,
            include: {
                seller: { select: { username: true, avatarUrl: true } },
                _count: { select: { orders: true, reviews: true } }
            }
        }),
        db.product.findMany({
            where: { isRemoved: false },
            orderBy: { createdAt: 'desc' },
            take: 20,
            include: {
                seller: { select: { username: true, avatarUrl: true } },
                _count: { select: { orders: true, reviews: true } }
            }
        }),
        db.job.findMany({
            where: { isRemoved: false },
            orderBy: { createdAt: 'desc' },
            take: 20,
            include: {
                client: { select: { username: true, avatarUrl: true } },
                _count: { select: { applications: true } }
            }
        })
    ])

    const tabs = [
        { label: "Services", value: "services", count: services.length, icon: ShoppingBag },
        { label: "Products", value: "products", count: products.length, icon: Package },
        { label: "Jobs", value: "jobs", count: jobs.length, icon: Briefcase },
    ]

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-black text-slate-900 flex items-center gap-3">
                    <Shield className="w-6 h-6 text-purple-600" />
                    Content Moderation
                </h1>
                <p className="text-slate-500 text-sm mt-1">Review and moderate platform listings</p>
            </div>

            {/* TABS */}
            <div className="flex items-center bg-slate-100 p-1.5 rounded-2xl border border-slate-200 shadow-inner w-fit">
                {tabs.map((t) => {
                    const Icon = t.icon
                    return (
                        <Link key={t.value} href={`/admin/moderation${t.value === "services" ? "" : `?tab=${t.value}`}`}>
                            <Button
                                variant={activeTab === t.value ? "default" : "ghost"}
                                className={`rounded-xl font-bold text-xs px-4 h-9 ${activeTab === t.value
                                    ? "bg-white text-purple-600 shadow-sm hover:bg-white"
                                    : "text-slate-500 hover:text-slate-700 hover:bg-transparent"
                                    }`}
                            >
                                <Icon className="w-3.5 h-3.5 mr-1.5" />
                                {t.label} <span className="ml-1.5 text-[10px] opacity-70">({t.count})</span>
                            </Button>
                        </Link>
                    )
                })}
            </div>

            {/* CONTENT */}
            {activeTab === "services" && (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {services.length === 0 ? (
                        <Card className="col-span-full border-dashed border-2 border-slate-200">
                            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                                <ShoppingBag className="w-8 h-8 text-slate-300 mb-3" />
                                <p className="text-slate-500 font-bold">No services listed yet</p>
                            </CardContent>
                        </Card>
                    ) : services.map((service) => (
                        <Card key={service.id} className="border-slate-100 shadow-sm hover:shadow-md transition-shadow overflow-hidden">
                            {service.images[0] && (
                                <div className="h-32 bg-slate-100 overflow-hidden">
                                    <img src={service.images[0]} alt={service.title} className="w-full h-full object-cover" />
                                </div>
                            )}
                            <CardContent className="p-4 space-y-3">
                                <div className="flex items-start justify-between gap-2">
                                    <h3 className="font-bold text-sm text-slate-900 line-clamp-2">{service.title}</h3>
                                    <Badge className="bg-emerald-100 text-emerald-700 border-none text-[9px] font-bold shrink-0">
                                        <Price amount={service.price} />
                                    </Badge>
                                </div>
                                <div className="flex items-center gap-2 text-[10px] text-slate-500">
                                    <span className="font-bold">@{service.seller.username}</span>
                                    <span>•</span>
                                    <span>{service.category}</span>
                                </div>
                                <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
                                    <div className="flex gap-2 text-[10px] text-slate-400">
                                        <span className="font-bold">{service._count.orders} orders</span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <Link href={`/dashboard/explore/services/${service.id}`}>
                                            <Button variant="ghost" size="sm" className="h-7 text-xs text-blue-600 font-bold px-2">
                                                <ExternalLink className="w-3 h-3 mr-1" /> View
                                            </Button>
                                        </Link>
                                        <ModerateListingButton
                                            listingId={service.id}
                                            listingType="service"
                                            listingTitle={service.title}
                                        />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {activeTab === "products" && (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {products.length === 0 ? (
                        <Card className="col-span-full border-dashed border-2 border-slate-200">
                            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                                <Package className="w-8 h-8 text-slate-300 mb-3" />
                                <p className="text-slate-500 font-bold">No products listed yet</p>
                            </CardContent>
                        </Card>
                    ) : products.map((product) => (
                        <Card key={product.id} className="border-slate-100 shadow-sm hover:shadow-md transition-shadow overflow-hidden">
                            {product.images[0] && (
                                <div className="h-32 bg-slate-100 overflow-hidden">
                                    <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover" />
                                </div>
                            )}
                            <CardContent className="p-4 space-y-3">
                                <div className="flex items-start justify-between gap-2">
                                    <h3 className="font-bold text-sm text-slate-900 line-clamp-2">{product.name}</h3>
                                    <Badge className="bg-purple-100 text-purple-700 border-none text-[9px] font-bold shrink-0">
                                        <Price amount={product.price} />
                                    </Badge>
                                </div>
                                <div className="flex items-center gap-2 text-[10px] text-slate-500">
                                    <span className="font-bold">@{product.seller.username}</span>
                                    <span>•</span>
                                    <span>{product.category}</span>
                                    <span>•</span>
                                    <Badge variant="outline" className="text-[8px] h-4 border-slate-200">{product.license}</Badge>
                                </div>
                                <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
                                    <div className="flex gap-2 text-[10px] text-slate-400">
                                        <span className="font-bold">{product._count.orders} orders</span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <Link href={`/dashboard/explore/products/${product.id}`}>
                                            <Button variant="ghost" size="sm" className="h-7 text-xs text-purple-600 font-bold px-2">
                                                <ExternalLink className="w-3 h-3 mr-1" /> View
                                            </Button>
                                        </Link>
                                        <ModerateListingButton
                                            listingId={product.id}
                                            listingType="product"
                                            listingTitle={product.name}
                                        />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {activeTab === "jobs" && (
                <div className="grid gap-4">
                    {jobs.length === 0 ? (
                        <Card className="border-dashed border-2 border-slate-200">
                            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                                <Briefcase className="w-8 h-8 text-slate-300 mb-3" />
                                <p className="text-slate-500 font-bold">No jobs posted yet</p>
                            </CardContent>
                        </Card>
                    ) : jobs.map((job) => (
                        <Card key={job.id} className="border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                            <CardContent className="p-5">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="space-y-2 flex-1">
                                        <div className="flex items-center gap-2">
                                            <h3 className="font-bold text-slate-900">{job.title}</h3>
                                            <Badge className={`border-none font-bold text-[9px] uppercase ${job.status === "OPEN" ? "bg-emerald-100 text-emerald-700" :
                                                job.status === "COMPLETED" ? "bg-blue-100 text-blue-700" :
                                                    "bg-slate-100 text-slate-600"
                                                }`}>{job.status}</Badge>
                                        </div>
                                        <p className="text-sm text-slate-500 line-clamp-2">{job.description}</p>
                                        <div className="flex items-center gap-3 text-[10px] text-slate-400">
                                            <span className="font-bold">@{job.client.username}</span>
                                            <span>•</span>
                                            <span>{job.category}</span>
                                            <span>•</span>
                                            <span className="font-bold">{job._count.applications} applications</span>
                                            <span>•</span>
                                            <span className="flex items-center gap-1">
                                                <Clock className="w-2.5 h-2.5" />
                                                {new Date(job.createdAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Link href={`/dashboard/explore/jobs/${job.id}`}>
                                                <Button variant="ghost" size="sm" className="h-7 text-xs text-blue-600 font-bold px-2">
                                                    <ExternalLink className="w-3 h-3 mr-1" /> View
                                                </Button>
                                            </Link>
                                            <ModerateListingButton
                                                listingId={job.id}
                                                listingType="job"
                                                listingTitle={job.title}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex flex-col items-end gap-2 shrink-0">
                                        <span className="font-black text-slate-900">
                                            ₹{job.budget}{job.budgetType === "HOURLY" ? "/hr" : ""}
                                        </span>
                                        <Badge variant="outline" className="text-[8px] border-slate-200 font-bold">{job.budgetType}</Badge>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    )
}
