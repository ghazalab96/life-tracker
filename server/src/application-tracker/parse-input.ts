import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

/** Checks a body. Answers 400 with the messages of each field if it is wrong. */
export function parseInput<T extends z.ZodType>(
  schema: T,
  body: unknown,
): z.output<T> {
  const input = schema.safeParse(body);
  if (!input.success) {
    throw new BadRequestException({
      errors: z.flattenError(input.error).fieldErrors,
    });
  }
  return input.data;
}
