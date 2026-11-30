import { type ApiErrorBody, isErrorCode } from '@myfiso/domain';

export type ClientErrorCode = ApiErrorBody['code'] | 'NETWORK_ERROR';

/** Error thrown by the API client; `code` is always a known, translatable code. */
export class ApiRequestError extends Error {
  readonly fields: Record<string, string>;
  readonly retryAfterSeconds: number | undefined;

  constructor(
    readonly status: number,
    readonly code: ClientErrorCode,
    details: Pick<ApiErrorBody, 'fields' | 'retryAfterSeconds'> = {},
  ) {
    super(code);
    this.name = 'ApiRequestError';
    this.fields = details.fields ?? {};
    this.retryAfterSeconds = details.retryAfterSeconds;
  }

  static fromResponse(status: number, body: unknown): ApiRequestError {
    if (typeof body === 'object' && body !== null && 'code' in body && isErrorCode(body.code)) {
      const typed = body as ApiErrorBody;
      return new ApiRequestError(status, typed.code, typed);
    }
    return new ApiRequestError(status, status === 401 ? 'UNAUTHENTICATED' : 'INTERNAL_ERROR');
  }

  static network(): ApiRequestError {
    return new ApiRequestError(0, 'NETWORK_ERROR');
  }
}
