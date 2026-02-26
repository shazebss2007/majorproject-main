const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    await prisma.order.update({
        where: { id: "82bc8281-36b6-4a32-b234-a77822d5bff8" },
        data: { status: "IN_PROGRESS" }
    });
    console.log("Order status reverted to IN_PROGRESS");
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
