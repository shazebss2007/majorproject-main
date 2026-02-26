"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import { Sparkles, Clock, Tag, SlidersHorizontal } from "lucide-react"
import { Price } from "@/components/Price"
import { cn } from "@/lib/utils"
import { formatDistanceToNow } from "date-fns"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Heart } from "lucide-react"
import { LikeButton } from "@/components/LikeButton"

export type ItemType = 'ALL' | 'PROFILE' | 'SERVICE' | 'PRODUCT' | 'JOB'

export interface ExploreItem {
    id: string
    type: ItemType
    title: string
    description: string
    category: string
    price: number
    deliveryTime?: number | null
    images: string[]
    createdAt: string
    seller: {
        username: string | null
        avatarUrl: string | null
    }
    avgRating?: number
    reviewCount?: number
    skills?: string[]
    tools?: string[]
    license?: string
    budgetType?: string
    experienceLevel?: string
    likesCount?: number
    isLiked?: boolean
}

interface ExploreCardProps {
    item: ExploreItem
    index?: number
    showBadge?: boolean
}

export const ExploreCard = ({ item, index = 0, showBadge = true }: ExploreCardProps) => {
    const [mounted, setMounted] = useState(false)
    useEffect(() => { setMounted(true) }, [])

    const badge = item.type === 'SERVICE' ? 'Service' :
        item.type === 'PRODUCT' ? 'Product' :
            item.type === 'JOB' ? 'Job' : 'Profile'

    const href = item.type === 'SERVICE' ? `/dashboard/explore/services/${item.id}` :
        item.type === 'PRODUCT' ? `/dashboard/explore/products/${item.id}` :
            item.type === 'PROFILE' ? (item.seller?.username ? `/dashboard/user/${item.seller.username}` : '#') :
                `/dashboard/explore/jobs/${item.id}`

    // Profile Card
    if (item.type === 'PROFILE') {
        return (
            <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: index * 0.03 }}
                className="h-full"
            >
                <Link href={href} className="flex flex-col h-full bg-card border border-slate-200 rounded-2xl p-5 hover:shadow-lg transition-all duration-300 group overflow-hidden">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="w-16 h-16 rounded-full bg-slate-100 overflow-hidden border-2 border-white shadow-sm shrink-0">
                            {item.seller.avatarUrl ? (
                                <img src={item.seller.avatarUrl} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-xl font-bold text-slate-300 bg-slate-50">
                                    {item.seller.username?.charAt(0).toUpperCase()}
                                </div>
                            )}
                        </div>
                        <div className="min-w-0 flex-1">
                            <h3 className="text-lg font-bold text-slate-900 truncate">@{item.seller.username}</h3>
                            <p className="text-sm font-medium text-slate-500 truncate">{item.category}</p>
                        </div>
                    </div>

                    <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed mb-4 flex-1">
                        {item.description || "No bio provided yet."}
                    </p>

                    <div className="flex flex-wrap gap-1.5 mb-4 h-7 overflow-hidden">
                        {(item.skills || []).slice(0, 3).map((skill) => (
                            <span key={skill} className="px-3 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-bold uppercase tracking-tight whitespace-nowrap">
                                {skill}
                            </span>
                        ))}
                    </div>

                    <div className="mt-auto pt-3 border-t border-slate-50 flex items-center justify-between">
                        <div className="flex flex-col">
                            <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Starts at</span>
                            <span className="text-sm font-bold text-slate-900">
                                <Price amount={item.price} />/hr
                            </span>
                        </div>
                        <Button variant="ghost" size="sm" className="rounded-xl text-xs font-bold text-slate-600 group-hover:text-slate-900 group-hover:bg-slate-50 transition-all">
                            View Profile
                        </Button>
                    </div>
                </Link>
            </motion.div>
        )
    }

    // Job Card
    if (item.type === 'JOB') {
        return (
            <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: index * 0.03 }}
                className="h-full"
            >
                <div className="flex flex-col h-full bg-card border border-slate-200 rounded-3xl p-5 hover:border-slate-300 hover:shadow-md transition-all duration-200 group overflow-hidden relative">
                    <div className="absolute top-5 right-5 z-10">
                        <LikeButton
                            itemId={item.id}
                            itemType="JOB"
                            initialLiked={item.isLiked}
                            initialCount={item.likesCount}
                            showCount={false}
                            className="p-1.5 hover:bg-slate-50 rounded-xl"
                        />
                    </div>

                    <div className="space-y-1 mb-4 pr-10">
                        <h3 className="text-lg font-bold text-slate-900 leading-tight">
                            {item.title}
                        </h3>
                        <p className="text-[13px] text-slate-400 font-medium">
                            {mounted ? formatDistanceToNow(new Date(item.createdAt), { addSuffix: true }) : 'just now'}
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-x-6 gap-y-3 mb-5">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 border border-slate-100/50">
                                <Tag className="w-4 h-4 text-slate-400" />
                            </div>
                            <div className="flex flex-col">
                                <span className="text-[14px] font-bold text-slate-900 leading-none mb-1">
                                    <Price amount={item.price} />
                                </span>
                                <span className="text-[9px] uppercase tracking-wider font-black text-slate-300">
                                    {item.budgetType === 'HOURLY' ? 'Hourly' : 'Fixed'}
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 border border-slate-100/50">
                                <SlidersHorizontal className="w-4 h-4 text-slate-400" />
                            </div>
                            <div className="flex flex-col">
                                <span className="text-[14px] font-bold text-slate-900 leading-none mb-1">
                                    {item.experienceLevel || 'Intermediate'}
                                </span>
                                <span className="text-[10px] uppercase tracking-wider font-black text-slate-300">
                                    Experience
                                </span>
                            </div>
                        </div>
                    </div>

                    <p className="text-[14px] text-slate-500 line-clamp-3 leading-relaxed mb-4 flex-1">
                        {item.description}
                    </p>

                    <div className="flex flex-wrap gap-1.5 mb-6 h-7 overflow-hidden">
                        {(item.skills || []).slice(0, 3).map((skill) => (
                            <span key={skill} className="px-3 py-1 rounded-lg bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-tight whitespace-nowrap border border-slate-100/50">
                                {skill}
                            </span>
                        ))}
                    </div>

                    <div className="mt-auto">
                        <Link href={href}>
                            <Button className="px-8 bg-[#00a84d] hover:bg-[#008f41] text-white font-bold rounded-xl h-11 transition-all active:scale-[0.98]">
                                Send Proposal
                            </Button>
                        </Link>
                    </div>
                </div>
            </motion.div>
        )
    }

    // Default Card (Service / Product)
    const tools = item.skills || item.tools || []

    return (
        <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: index * 0.03 }}
            className="h-full"
        >
            <Link href={href} className="group block h-full">
                <div className="flex flex-col h-full bg-card border border-slate-200 rounded-3xl overflow-hidden hover:border-slate-300 hover:shadow-md transition-all duration-200">
                    <div className="p-3 pb-0">
                        {/* CARD SIZE: Change 'aspect-[16/10]' below to change image proportion/height (e.g. 4/3 for taller) */}
                        <div className="relative aspect-[16/10] w-full bg-slate-50 rounded-2xl overflow-hidden">
                            {item.images && item.images.length > 0 ? (
                                <img
                                    src={item.images[0]}
                                    alt={item.title}
                                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                />
                            ) : (
                                <div className="absolute inset-0 flex items-center justify-center bg-blue-50 text-blue-600">
                                    <Sparkles className="w-12 h-12 opacity-20" />
                                </div>
                            )}
                            {showBadge && (
                                <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                                    <span className="text-[10px] font-bold px-2 py-1 rounded-md bg-foreground/90 text-background backdrop-blur-sm uppercase tracking-wider">
                                        {badge}
                                    </span>
                                </div>
                            )}

                            <div className="absolute top-2.5 right-2.5">
                                <LikeButton
                                    itemId={item.id}
                                    itemType={item.type as any}
                                    initialLiked={item.isLiked}
                                    initialCount={item.likesCount}
                                    variant="filled"
                                    className="bg-white/80 backdrop-blur-md shadow-sm border-none w-9 h-9 rounded-2xl"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="p-4 flex flex-col flex-1 h-full">
                        {item.type === 'SERVICE' ? (
                            <>
                                <h3 className="font-semibold text-slate-900 text-[20px] mb-0.5 mt-2 leading-tight line-clamp-1">
                                    {item.title}
                                </h3>
                                <div className="flex items-center gap-1.5 mb-2 h-5">
                                    <Clock className="w-3 h-3 text-slate-400" />
                                    <span className="text-[12px] font-medium text-slate-500">
                                        {item.deliveryTime
                                            ? item.deliveryTime >= 24
                                                ? `${Math.round(item.deliveryTime / 24)} day${Math.round(item.deliveryTime / 24) > 1 ? 's' : ''}`
                                                : `${item.deliveryTime} hr${item.deliveryTime > 1 ? 's' : ''}`
                                            : 'Express delivery'}
                                    </span>
                                </div>
                                <p className="text-[14px] font-semibold text-slate-400 mt-auto tracking-tight">
                                    Starting at <Price amount={item.price} className="text-slate-900 font-bold" />
                                </p>
                            </>
                        ) : (
                            <>
                                <h3 className="font-semibold text-slate-900 text-[22px] mb-1.5 leading-tight line-clamp-1">
                                    {item.title}
                                </h3>
                                <p className="text-[16px] font-medium text-slate-400 mb-1">
                                    {item.license
                                        ? `${item.license.charAt(0).toUpperCase()}${item.license.slice(1).toLowerCase()} License`
                                        : "Commercial License"}
                                </p>
                                <div className="mt-auto flex items-center justify-between">
                                    <span className="text-[14px] font-bold text-slate-900">
                                        <Price amount={item.price} />
                                    </span>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </Link>
        </motion.div>
    )
}
