import { describe, it, expect, vi } from 'vitest'
import { validateBody } from './validateBody.js'

let capturedHandler

vi.stubGlobal('defineEventHandler', (handler) => {
  capturedHandler = handler
  return handler
})

vi.stubGlobal('readBody', vi.fn())

vi.stubGlobal('createError', (opts) => {
  const err = new Error(opts.message)
  err.statusCode = opts.statusCode
  err.data = opts.data
  return err
})

describe('validateBody', () => {
  it('stores validated body on event.context when validation passes', async () => {
    const body = { name: 'John', email: 'john@example.com' }
    readBody.mockResolvedValue(body)

    const validator = (b) => [] // no errors
    validateBody(validator)

    const event = { context: {} }
    await capturedHandler(event)

    expect(event.context.validatedBody).toEqual(body)
  })

  it('throws error with statusCode 400 when validation fails', async () => {
    const body = { name: '' }
    readBody.mockResolvedValue(body)

    const validator = (b) => ['name is required', 'email is required']
    validateBody(validator)

    const event = { context: {} }
    await expect(capturedHandler(event)).rejects.toThrow('Validation failed')

    try {
      await capturedHandler(event)
    } catch (e) {
      expect(e.statusCode).toBe(400)
      expect(e.data.errors).toEqual(['name is required', 'email is required'])
    }
  })

  it('does not set validatedBody when validation fails', async () => {
    readBody.mockResolvedValue({})

    const validator = () => ['field required']
    validateBody(validator)

    const event = { context: {} }
    try {
      await capturedHandler(event)
    } catch {
      // expected
    }
    expect(event.context.validatedBody).toBeUndefined()
  })
})
