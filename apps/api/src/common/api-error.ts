import { HttpException } from '@nestjs/common';
import type { ApiErrorBody, ErrorCode } from '@myfiso/domain';

/** HTTP error with a stable machine-readable code (see `@myfiso/domain` ERROR_CODES). */
export class ApiError extends HttpException {
  constructor(status: number, code: ErrorCode, extra: Omit<ApiErrorBody, 'code'> = {}) {
    super({ code, ...extra } satisfies ApiErrorBody, status);
  }
}
