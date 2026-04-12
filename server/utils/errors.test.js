import { describe, it, expect } from 'vitest'
import {
  AuthError,
  ForbiddenError,
  ValidationError,
  NotFoundError,
  ConflictError,
  mapDatabaseError,
} from './errors.js'

describe('AuthError', () => {
  it('has statusCode 401 and default message', () => {
    const err = new AuthError()
    expect(err.statusCode).toBe(401)
    expect(err.message).toBe('Authentication required')
    expect(err).toBeInstanceOf(Error)
  })

  it('accepts custom message', () => {
    const err = new AuthError('Token expired')
    expect(err.message).toBe('Token expired')
    expect(err.statusCode).toBe(401)
  })
})

describe('ForbiddenError', () => {
  it('has statusCode 403 and default message', () => {
    const err = new ForbiddenError()
    expect(err.statusCode).toBe(403)
    expect(err.message).toBe('Forbidden')
    expect(err).toBeInstanceOf(Error)
  })

  it('accepts custom message', () => {
    const err = new ForbiddenError('Not allowed')
    expect(err.message).toBe('Not allowed')
  })
})

describe('ValidationError', () => {
  it('has statusCode 400, default message, and empty errors array', () => {
    const err = new ValidationError()
    expect(err.statusCode).toBe(400)
    expect(err.message).toBe('Validation failed')
    expect(err.errors).toEqual([])
    expect(err).toBeInstanceOf(Error)
  })

  it('accepts custom message and errors array', () => {
    const err = new ValidationError('Bad input', ['field is required', 'email is invalid'])
    expect(err.message).toBe('Bad input')
    expect(err.errors).toEqual(['field is required', 'email is invalid'])
  })
})

describe('NotFoundError', () => {
  it('has statusCode 404 and default message', () => {
    const err = new NotFoundError()
    expect(err.statusCode).toBe(404)
    expect(err.message).toBe('Not found')
    expect(err).toBeInstanceOf(Error)
  })

  it('accepts custom message', () => {
    const err = new NotFoundError('User not found')
    expect(err.message).toBe('User not found')
  })
})

describe('ConflictError', () => {
  it('has statusCode 409 and default message', () => {
    const err = new ConflictError()
    expect(err.statusCode).toBe(409)
    expect(err.message).toBe('Conflict')
    expect(err).toBeInstanceOf(Error)
  })

  it('accepts custom message', () => {
    const err = new ConflictError('Duplicate entry')
    expect(err.message).toBe('Duplicate entry')
  })
})

describe('mapDatabaseError', () => {
  it('maps PostgreSQL 23505 (unique violation) to ConflictError', () => {
    const dbErr = Object.assign(new Error('duplicate key'), { code: '23505' })
    const mapped = mapDatabaseError(dbErr)
    expect(mapped).toBeInstanceOf(ConflictError)
    expect(mapped.statusCode).toBe(409)
    expect(mapped.message).toBe('Resource already exists')
  })

  it('maps PostgreSQL 23503 (FK violation) to ValidationError', () => {
    const dbErr = Object.assign(new Error('foreign key'), { code: '23503' })
    const mapped = mapDatabaseError(dbErr)
    expect(mapped).toBeInstanceOf(ValidationError)
    expect(mapped.statusCode).toBe(400)
    expect(mapped.message).toBe('Referenced resource not found')
  })

  it('maps PostgreSQL 23514 (check constraint) to ValidationError', () => {
    const dbErr = Object.assign(new Error('check constraint'), { code: '23514' })
    const mapped = mapDatabaseError(dbErr)
    expect(mapped).toBeInstanceOf(ValidationError)
    expect(mapped.statusCode).toBe(400)
    expect(mapped.message).toBe('Check constraint violated')
  })

  it('passes through unknown errors unchanged', () => {
    const dbErr = new Error('connection lost')
    const mapped = mapDatabaseError(dbErr)
    expect(mapped).toBe(dbErr)
  })

  it('passes through errors with unknown codes unchanged', () => {
    const dbErr = Object.assign(new Error('unknown'), { code: '42P01' })
    const mapped = mapDatabaseError(dbErr)
    expect(mapped).toBe(dbErr)
  })
})
