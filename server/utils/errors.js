export class AuthError extends Error {
  constructor(message = 'Authentication required') {
    super(message)
    this.statusCode = 401
  }
}

export class ForbiddenError extends Error {
  constructor(message = 'Forbidden') {
    super(message)
    this.statusCode = 403
  }
}

export class ValidationError extends Error {
  constructor(message = 'Validation failed', errors = []) {
    super(message)
    this.statusCode = 400
    this.errors = errors
  }
}

export class NotFoundError extends Error {
  constructor(message = 'Not found') {
    super(message)
    this.statusCode = 404
  }
}

export class ConflictError extends Error {
  constructor(message = 'Conflict') {
    super(message)
    this.statusCode = 409
  }
}

/**
 * Map PostgreSQL constraint violations to HTTP errors.
 * @param {Error & { code?: string }} err
 * @returns {Error}
 */
export function mapDatabaseError(err) {
  if (err.code === '23505') return new ConflictError('Resource already exists')
  if (err.code === '23503') return new ValidationError('Referenced resource not found')
  if (err.code === '23514') return new ValidationError('Check constraint violated')
  return err
}
