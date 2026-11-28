import { AppError, LlmError } from '../utils/errors.js';

export function notFound(req, res) {
  res.status(404).json({ error: 'not_found' });
}

const upstreamReason = (err) => {
  if (err.name === 'TimeoutError') return 'timeout';
  try {
    const { error } = JSON.parse(err.body);
    return `${err.status} ${error?.status ?? ''} ${error?.message ?? ''}`.trim();
  } catch {
    return `${err.status} ${err.body ?? ''}`.slice(0, 300);
  }
};

export function createErrorHandler(logger = console, { exposeDetails = false } = {}) {
  // Express recognises error handlers by their 4 parameters, so `next` must stay in the signature.
  // eslint-disable-next-line no-unused-vars
  return (err, req, res, next) => {
    if (err instanceof AppError) {
      return res.status(err.status).json({ error: err.code, message: err.message, details: err.details });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'invalid_json' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'payload_too_large' });
    }
    if (err instanceof LlmError || err.name === 'TimeoutError') {
      const reason = upstreamReason(err);
      logger.error(`LLM unavailable: ${reason}`);
      return res.status(503).json({
        error: 'assistant_unavailable',
        message: 'الخدمة مشغولة حاليًا، جرّب تاني بعد شوية.',
        ...(exposeDetails && { upstream: reason }),
      });
    }
    logger.error(err);
    res.status(500).json({ error: 'internal_error' });
  };
}
