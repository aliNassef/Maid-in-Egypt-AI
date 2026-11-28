export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class LlmError extends Error {
  constructor(status, body, { retryable = status === 429 || status >= 500 } = {}) {
    super(`LLM request failed with status ${status}`);
    this.status = status;
    this.body = body;
    this.retryable = retryable;
  }
}

/** A business-rule failure inside a tool. Its message is safe to show to the model. */
export class ToolError extends Error {}
