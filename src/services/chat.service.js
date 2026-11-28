export const HANDOFF_REPLY = 'تمام يا فندم، حد من فريقنا هيتواصل مع حضرتك في أقرب وقت.';

export function createChatService({ agent, conversationsRepository, historyLimit = 40 }) {
  return {
    async handleMessage({ clientPhone, channel, text }) {
      const conversation = await conversationsRepository.findOrCreateOpen(clientPhone, channel);

      if (conversation.status === 'handoff') {
        await conversationsRepository.appendContents(conversation.id, [
          { role: 'user', parts: [{ text }] },
          { role: 'model', parts: [{ text: HANDOFF_REPLY }] },
        ]);
        return { conversationId: conversation.id, reply: HANDOFF_REPLY, handedOff: true };
      }

      const history = await conversationsRepository.loadRecentContents(conversation.id, historyLimit);
      const context = {
        conversationId: conversation.id,
        clientId: conversation.clientId,
        clientPhone,
        state: { handedOff: false },
      };

      const result = await agent.run({ history, userText: text, context });
      await conversationsRepository.appendContents(conversation.id, result.newContents);

      if (result.exhausted && !context.state.handedOff) {
        await conversationsRepository.markHandoff(conversation.id, 'agent_max_steps: the agent could not finish the turn');
        context.state.handedOff = true;
      }

      return { conversationId: conversation.id, reply: result.reply, handedOff: context.state.handedOff };
    },
  };
}
