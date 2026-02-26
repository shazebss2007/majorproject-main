
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()
const { addDays } = require('date-fns')

async function main() {
    const projects = await prisma.project.findMany({
        where: { deadline: null },
        include: { milestones: true, order: true }
    })

    console.log(`Found ${projects.length} projects with null deadline.`)

    for (const project of projects) {
        const agreementMilestone = project.milestones.find(m => m.title === "Project Agreement")
        if (agreementMilestone && agreementMilestone.description) {
            try {
                const data = JSON.parse(agreementMilestone.description)
                const applicationId = data.originalProposalId

                if (applicationId) {
                    const application = await prisma.jobApplication.findUnique({
                        where: { id: applicationId },
                        include: { job: true }
                    })

                    if (application) {
                        const newDeadline = application.job.deadline || (
                            application.estimatedDays > 0
                                ? addDays(project.createdAt, application.estimatedDays)
                                : null
                        )

                        if (newDeadline) {
                            console.log(`Updating project "${project.title}" with deadline ${newDeadline}`)
                            await prisma.project.update({
                                where: { id: project.id },
                                data: { deadline: newDeadline }
                            })

                            if (project.orderId) {
                                await prisma.order.update({
                                    where: { id: project.orderId },
                                    data: { deadline: newDeadline }
                                })
                            }
                        }
                    }
                }
            } catch (e) {
                console.error(`Failed to parse milestone for project ${project.id}:`, e.message)
            }
        }
    }
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect())
