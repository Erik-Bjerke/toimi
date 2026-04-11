/**
 * @typedef {Object} SendMessagePayload
 * @property {string} toUserId
 * @property {string} [message]
 * @property {string} [fileKey]
 */

/**
 * @typedef {Object} CreateGroupPayload
 * @property {string} name
 * @property {string[]} memberIds
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * @param {SendMessagePayload} data
 * @returns {string[]}
 */
export function validateSendMessage(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.toUserId || typeof data.toUserId !== 'string') {
    errors.push('toUserId is required')
  } else if (!UUID_RE.test(data.toUserId)) {
    errors.push('toUserId must be a valid UUID')
  }

  const hasMessage = data.message != null && data.message !== ''
  const hasFile = data.fileKey != null && data.fileKey !== ''
  if (!hasMessage && !hasFile) {
    errors.push('at least message or fileKey is required')
  }

  return errors
}

/**
 * @param {CreateGroupPayload} data
 * @returns {string[]}
 */
export function validateCreateGroup(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.name || typeof data.name !== 'string') {
    errors.push('name is required')
  }

  if (!Array.isArray(data.memberIds) || data.memberIds.length === 0) {
    errors.push('memberIds must be a non-empty array')
  } else {
    data.memberIds.forEach((id, i) => {
      if (!UUID_RE.test(id)) {
        errors.push(`memberIds[${i}] must be a valid UUID`)
      }
    })
  }

  return errors
}
