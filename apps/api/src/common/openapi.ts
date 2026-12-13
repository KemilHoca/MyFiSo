import { ApiBody } from '@nestjs/swagger';
import { z } from 'zod';

type ApiBodySchema = NonNullable<
  Extract<Parameters<typeof ApiBody>[0], { schema?: unknown }>['schema']
>;

/** Documents a request body in OpenAPI straight from its shared zod schema. */
export function ZodBody(schema: z.ZodType): MethodDecorator {
  return ApiBody({ schema: z.toJSONSchema(schema, { io: 'input' }) as ApiBodySchema });
}
