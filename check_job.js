
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
    const jobs = await prisma.job.findMany({
        where: {
            title: {
                contains: 'Frontend Web Developer'
            }
        },
        include: {
            applications: true
        }
    })
    console.log(JSON.stringify(jobs, null, 2))
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect())
