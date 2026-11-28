const isUserText = (content) =>
  content.role === 'user' && content.parts.some((p) => typeof p.text === 'string');

export function createConversationsRepository(prisma) {
  return {
    /** Locks the client row so two messages arriving together cannot open two conversations. */
    async findOrCreateOpen(clientPhone, channel) {
      return prisma.$transaction(async (tx) => {
        const client = await tx.client.upsert({
          where: { phone: clientPhone },
          create: { phone: clientPhone },
          update: {},
          select: { id: true },
        });
        await tx.$queryRaw`SELECT id FROM clients WHERE id = ${client.id}::uuid FOR UPDATE`;

        const open = await tx.conversation.findFirst({
          where: { clientId: client.id, status: { not: 'closed' } },
          orderBy: { createdAt: 'desc' },
          select: { id: true, status: true, clientId: true },
        });
        return open ?? tx.conversation.create({
          data: { clientId: client.id, channel },
          select: { id: true, status: true, clientId: true },
        });
      });
    },

    async loadRecentContents(conversationId, limit) {
      const rows = await prisma.message.findMany({
        where: { conversationId },
        orderBy: { id: 'desc' },
        take: limit,
        select: { content: true },
      });
      const contents = rows.map((r) => r.content).reverse();
      // Never start the window in the middle of a tool exchange: a functionResponse without its functionCall is rejected.
      const start = contents.findIndex(isUserText);
      return start === -1 ? [] : contents.slice(start);
    },

    async appendContents(conversationId, contents) {
      if (contents.length === 0) return;
      await prisma.$transaction(async (tx) => {
        for (const content of contents) {
          await tx.message.create({ data: { conversationId, role: content.role, content } });
        }
        await tx.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
      });
    },

    async markHandoff(conversationId, reason) {
      await prisma.$transaction([
        prisma.conversation.update({ where: { id: conversationId }, data: { status: 'handoff' } }),
        prisma.handoff.create({ data: { conversationId, reason } }),
      ]);
    },
  };
}
