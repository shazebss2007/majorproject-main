import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function main() {
    const applications = await prisma.jobApplication.findMany({
        where: { status: 'SHORTLISTED' },
        include: { job: true, freelancer: true },
        take: 5
    })
    console.log(JSON.stringify(applications, null, 2))
}

main().catch(e => console.error(e)).finally(() => prisma.$disconnect())
