import { createHash, timingSafeEqual } from 'node:crypto';
import { AppError } from '../utils/errors.js';

const digest = (value) => createHash('sha256').update(value).digest();

export function requireApiKey(expectedKey) {
  const expected = digest(expectedKey);
  return (req, res, next) => {
    const provided = req.get('x-api-key');
    if (!provided || !timingSafeEqual(digest(provided), expected)) {
      return next(new AppError(401, 'unauthorized', 'Missing or invalid API key'));
    }
    next();
  };
}
