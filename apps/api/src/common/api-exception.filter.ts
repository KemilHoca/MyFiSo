import { type ArgumentsHost, Catch, HttpException, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { ThrottlerException } from '@nestjs/throttler';
import type { ApiErrorBody } from '@myfiso/domain';
import type { Response } from 'express';
import { ApiError } from './api-error.js';

/**
 * Maps rate-limit and unexpected errors to the API error shape. Unexpected errors are
 * logged by class name only: messages can contain personal data or connection details.
 */
@Catch()
export class ApiExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  override catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') {
      super.catch(exception, host);
      return;
    }
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof ApiError) {
      response.status(exception.getStatus()).json(exception.getResponse());
      return;
    }
    if (exception instanceof ThrottlerException) {
      response.status(429).json({ code: 'RATE_LIMITED' } satisfies ApiErrorBody);
      return;
    }
    if (exception instanceof HttpException) {
      super.catch(exception, host);
      return;
    }
    this.logger.error(
      `Unhandled ${exception instanceof Error ? exception.name : typeof exception}`,
      exception instanceof Error ? exception.stack : undefined,
    );
    response.status(500).json({ code: 'INTERNAL_ERROR' } satisfies ApiErrorBody);
  }
}
