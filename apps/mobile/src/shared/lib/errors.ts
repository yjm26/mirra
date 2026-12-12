// Every failure the UI can show maps to one of these kinds.
export type ApiErrorKind = 'offline' | 'not_found' | 'rate_limited' | 'server' | 'invalid_data' | 'unknown';

export class ApiError extends Error {
  constructor(
    public kind: ApiErrorKind,
    message?: string,
    public retryAfterSec?: number,
  ) {
    super(message ?? kind);
    this.name = 'ApiError';
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

export const errorCopy: Record<ApiErrorKind, { title: string; body: string }> = {
  offline: { title: 'You’re offline', body: 'Check your connection and try again.' },
  not_found: { title: 'Not found', body: 'This wallet or token doesn’t exist on Solana.' },
  rate_limited: { title: 'Too many requests', body: 'Market data is busy. Try again in a moment.' },
  server: { title: 'Something broke on our side', body: 'We couldn’t load this. Try again.' },
  invalid_data: { title: 'Unexpected data', body: 'We got data we couldn’t read. Try again.' },
  unknown: { title: 'Something went wrong', body: 'Try again.' },
};
