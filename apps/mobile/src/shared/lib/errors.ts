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
  offline: { title: 'You’re offline', body: 'Check your connection.' },
  not_found: { title: 'Not found', body: 'Not on Solana.' },
  rate_limited: { title: 'Too many requests', body: 'Try again in a moment.' },
  server: { title: 'Something broke on our side', body: 'Try again.' },
  invalid_data: { title: 'Unexpected data', body: 'Try again.' },
  unknown: { title: 'Something went wrong', body: 'Try again.' },
};
