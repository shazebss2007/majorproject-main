import { PrismaClient } from "@prisma/client"
import { compare } from "bcryptjs"

const db = new PrismaClient()

async function testLogin() {
    const email = "admin@truework.com"
    const password = "admin1234"

    const user = await db.user.findUnique({ where: { email } })
    if (!user) {
        console.log("User not found")
        return
    }

    const isMatch = await compare(password, user.password)
    console.log("Password match:", isMatch)
    console.log("User Role:", user.role)
}

testLogin()
