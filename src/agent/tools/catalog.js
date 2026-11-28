export const SERVICES = ['cleaning', 'cooking', 'childcare', 'elderly_care'];
export const STAY_TYPES = ['stay_in', 'stay_out'];
export const LANGUAGES = ['ar', 'en', 'fr'];
export const NATIONALITIES = ['EG', 'PH', 'ET', 'SD', 'NG'];
export const HANDOFF_REASONS = ['payment', 'contract', 'complaint', 'replacement', 'driver_request', 'client_asked', 'unclear_request', 'other'];

export const serviceParam = {
  type: 'string',
  enum: SERVICES,
  description: 'cleaning=نظافة, cooking=طبخ, childcare=رعاية أطفال, elderly_care=رعاية كبار السن',
};

export const stayTypeParam = {
  type: 'string',
  enum: STAY_TYPES,
  description: 'stay_in=إقامة كاملة (مبيت), stay_out=بدون مبيت',
};
