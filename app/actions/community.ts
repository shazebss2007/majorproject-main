"use server"

import { auth } from "@/auth"
import { db } from "@/lib/db"
import { revalidatePath } from "next/cache"
import { VoteType } from "@prisma/client"

export async function createPost(formData: FormData) {
    const session = await auth()
    if (!session?.user?.id) return

    const content = formData.get("content") as string
    if (!content || !content.trim()) return

    try {
        await db.post.create({
            data: {
                title: content.slice(0, 50) || "Untitled Post",
                content,
                authorId: session.user.id,
            }
        })

        revalidatePath("/dashboard/community")
    } catch (error) {
        console.error("Failed to create post:", error)
    }
}

export async function toggleLike(postId: string) {
    const session = await auth()
    if (!session?.user?.id) return

    const userId = session.user.id

    try {
        const existing = await db.vote.findUnique({
            where: {
                userId_postId: {
                    userId,
                    postId
                }
            }
        })

        if (existing) {
            await db.vote.delete({
                where: {
                    userId_postId: {
                        userId,
                        postId
                    }
                }
            })
        } else {
            await db.vote.create({
                data: {
                    userId,
                    postId,
                    type: "UP" as VoteType
                }
            })
        }

        revalidatePath("/dashboard/community")
    } catch (error) {
        console.error("Failed to toggle like:", error)
    }
}
