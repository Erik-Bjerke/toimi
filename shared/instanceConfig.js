/**
 * @typedef {Object} UpdateConfigPayload
 * @property {string} [industry]
 * @property {Object} [terminology]
 * @property {Object} [resourceSchema]
 * @property {Object} [featureToggles]
 * @property {Object} [themeConfig]
 */

const VALID_INDUSTRIES = [
  'dog_walking',
  'pet_hotel',
  'kennel',
  'cattery',
  'hair_salon',
  'beauty_salon',
  'spa',
  'gym',
  'general_booking',
]

/**
 * @param {UpdateConfigPayload} data
 * @returns {string[]}
 */
export function validateUpdateConfig(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  const fields = ['industry', 'terminology', 'resourceSchema', 'featureToggles', 'themeConfig']
  const hasAny = fields.some((f) => data[f] != null)
  if (!hasAny) {
    errors.push('at least one field is required')
  }

  if (data.industry != null && !VALID_INDUSTRIES.includes(data.industry)) {
    errors.push(`industry must be one of: ${VALID_INDUSTRIES.join(', ')}`)
  }

  return errors
}
