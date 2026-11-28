export function createOrdersRepository(prisma) {
  return {
    async createPending({ leadId, maidIds }) {
      return prisma.order.create({
        data: {
          leadId,
          choices: { create: maidIds.map((maidId, index) => ({ maidId, preference: index + 1 })) },
        },
        select: { id: true, status: true },
      });
    },
  };
}
