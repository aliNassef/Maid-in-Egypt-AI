export function createLeadsRepository(prisma) {
  return {
    async create({ conversationId, clientId, clientName, serviceCode, stayType, area, budgetEgp, notes }) {
      return prisma.$transaction(async (tx) => {
        if (clientName) {
          await tx.client.update({ where: { id: clientId }, data: { name: clientName } });
        }
        return tx.lead.create({
          data: { conversationId, clientId, serviceCode, stayType, area, budgetEgp: budgetEgp ?? null, notes: notes ?? null },
          select: { id: true, status: true },
        });
      });
    },

    async findLatestByConversation(conversationId) {
      return prisma.lead.findFirst({
        where: { conversationId },
        orderBy: { createdAt: 'desc' },
        select: { id: true, status: true },
      });
    },
  };
}
