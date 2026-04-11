import { ValidationError } from '../utils/errors.js'

/**
 * Returns middleware that reads the request body, runs the validator function,
 * and throws a ValidationError if validation fails.
 *
 * @param {(body: any) => string[]} validatorFn — returns an array of error strings (empty = valid)
 * @returns {import('h3').EventHandler}
 */
export function validateBody(validatorFn) {
  return defineEventHandler(async (event) => {
    const body = await readBody(event)
    const errors = validatorFn(body)

    if (errors && errors.length > 0) {
      throw createError({
        statusCode: 400,
        message: 'Validation failed',
        data: { errors },
      })
    }

    // Store parsed body on context so handlers don't need to re-read
    event.context.validatedBody = body
  })
}
