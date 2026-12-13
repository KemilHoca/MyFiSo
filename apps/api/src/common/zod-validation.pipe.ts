import { type PipeTransform } from '@nestjs/common';
import { isErrorCode } from '@myfiso/domain';
import type { z } from 'zod';
import { ApiError } from './api-error.js';

/** Validates a request body against a shared `@myfiso/domain` schema. */
export class ZodValidationPipe<S extends z.ZodType> implements PipeTransform<unknown, z.output<S>> {
  constructor(private readonly schema: S) {}

  transform(value: unknown): z.output<S> {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const path = issue.path.map(String).join('.') || '_';
      fields[path] ??= isErrorCode(issue.message) ? issue.message : issue.code;
    }
    throw new ApiError(400, 'VALIDATION_FAILED', { fields });
  }
}
