import { PrismaClient } from "@prisma/client"
const db = new PrismaClient()

async function checkAdmin() {
    const admin = await db.user.findUnique({
        where: { email: "admin@truework.com" }
    })
    console.log("Admin User:", admin)
}

checkAdmin()
