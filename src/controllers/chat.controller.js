export function createChatController({ chatService }) {
  return {
    async postMessage(req, res) {
      const { phone, channel, message } = req.body;
      const result = await chatService.handleMessage({ clientPhone: phone, channel, text: message });
      res.json(result);
    },
  };
}
