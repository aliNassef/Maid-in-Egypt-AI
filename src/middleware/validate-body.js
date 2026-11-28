import { AppError } from '../utils/errors.js';

export const validateBody = (schema) => (req, res, next) => {
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(new AppError(400, 'validation_error', 'Invalid request body', details));
  }
  req.body = parsed.data;
  next();
};
