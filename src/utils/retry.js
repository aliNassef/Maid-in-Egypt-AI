const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function withRetry(action, { maxAttempts = 3, baseDelayMs = 500, isRetryable = () => false } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await action();
    } catch (err) {
      if (attempt >= maxAttempts || !isRetryable(err)) throw err;
      await sleep(baseDelayMs * 2 ** attempt + Math.floor(Math.random() * 250));
    }
  }
}
