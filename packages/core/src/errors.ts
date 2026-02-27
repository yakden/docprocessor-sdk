/** Base error class for all DocProcessor SDK errors. */
export class DocProcessorError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode?: number,
  ) {
    super(message);
    this.name = 'DocProcessorError';
  }
}

/** Network or fetch error — server unreachable, timeout, etc. */
export class NetworkError extends DocProcessorError {
  constructor(message: string, public readonly cause?: unknown) {
    super(message, 'NETWORK_ERROR');
    this.name = 'NetworkError';
  }
}

/** HTTP 4xx/5xx error from the API. */
export class ApiError extends DocProcessorError {
  constructor(
    message: string,
    statusCode: number,
    public readonly body?: unknown,
  ) {
    super(message, 'API_ERROR', statusCode);
    this.name = 'ApiError';
  }
}

/** Authentication failed (401/403). */
export class AuthError extends DocProcessorError {
  constructor(message = 'Authentication failed') {
    super(message, 'AUTH_ERROR', 401);
    this.name = 'AuthError';
  }
}

/** Rate limit exceeded (429). */
export class RateLimitError extends DocProcessorError {
  constructor(
    public readonly retryAfterSeconds?: number,
  ) {
    super('Rate limit exceeded', 'RATE_LIMIT', 429);
    this.name = 'RateLimitError';
  }
}

/** File validation error (wrong type, too large, etc.). */
export class ValidationError extends DocProcessorError {
  constructor(message: string) {
    super(message, 'VALIDATION_ERROR', 422);
    this.name = 'ValidationError';
  }
}

/** Upload was cancelled via AbortSignal. */
export class AbortError extends DocProcessorError {
  constructor() {
    super('Operation was aborted', 'ABORT_ERROR');
    this.name = 'AbortError';
  }
}

/** WebSocket connection error. */
export class WebSocketError extends DocProcessorError {
  constructor(message: string) {
    super(message, 'WEBSOCKET_ERROR');
    this.name = 'WebSocketError';
  }
}

/** Session not found or expired. */
export class SessionError extends DocProcessorError {
  constructor(message = 'Session not found or expired') {
    super(message, 'SESSION_ERROR', 404);
    this.name = 'SessionError';
  }
}
