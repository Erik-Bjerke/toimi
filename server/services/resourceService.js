import * as resourceQueries from '../db/queries/resources.js'

/** Default warning period in days for expiring records */
const DEFAULT_WARNING_DAYS = 14

// ─── Expiry Computation ──────────────────────────────────────────────────────

/**
 * Compute the expiry status of a record based on its next_due_date.
 * @param {Object} record
 * @param {number} [warningDays=14]
 * @returns {'expired'|'expiring_soon'|'valid'|null}
 */
export function computeExpiryStatus(record, warningDays = DEFAULT_WARNING_DAYS) {
  if (!record.next_due_date) return null

  const now = new Date()
  const dueDate = new Date(record.next_due_date)
  // Compare dates only (strip time)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const due = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate())

  if (due < today) return 'expired'

  const diffDays = Math.round((due.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
  if (diffDays <= warningDays) return 'expiring_soon'

  return 'valid'
}

/**
 * Enrich records with computed expiry status.
 * @param {Object[]} records
 * @param {number} [warningDays=14]
 * @returns {Object[]}
 */
function enrichRecordsWithExpiry(records, warningDays = DEFAULT_WARNING_DAYS) {
  return records.map((r) => ({
    ...r,
    expiry_status: computeExpiryStatus(r, warningDays),
  }))
}

// ─── Resource CRUD ───────────────────────────────────────────────────────────

/**
 * List all resources for a company with owner info.
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function listResources(companyId) {
  return resourceQueries.findResourcesByCompany(companyId)
}

/**
 * List resources for a specific owner within a company.
 * @param {string} ownerId
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function listResourcesByOwner(ownerId, companyId) {
  return resourceQueries.findResourcesByOwner(ownerId, companyId)
}

/**
 * Get a single resource with its records (enriched with expiry status).
 * @param {string} resourceId
 * @param {number} [warningDays=14]
 * @returns {Promise<Object>}
 */
export async function getResource(resourceId, warningDays = DEFAULT_WARNING_DAYS) {
  const resource = await resourceQueries.findResourceById(resourceId)
  if (!resource) {
    throw createError({ statusCode: 404, message: 'Resource not found' })
  }

  const records = await resourceQueries.findRecordsByResource(resourceId)

  return {
    ...resource,
    records: enrichRecordsWithExpiry(records, warningDays),
  }
}

/**
 * Create a new resource.
 * @param {Object} data — validated payload
 * @returns {Promise<Object>}
 */
export async function createResource(data) {
  const resourceData = {
    owner_id: data.ownerId,
    company_id: data.companyId,
    name: data.name,
    photo: data.photo,
    data: data.data,
    owner_signature: data.ownerSignature,
  }

  // Strip undefined values so DB defaults apply
  for (const key of Object.keys(resourceData)) {
    if (resourceData[key] === undefined) delete resourceData[key]
  }

  return resourceQueries.createResource(resourceData)
}

/**
 * Update a resource.
 * @param {string} resourceId
 * @param {Object} data — validated payload
 * @returns {Promise<Object>}
 */
export async function updateResource(resourceId, data) {
  const existing = await resourceQueries.findResourceById(resourceId)
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Resource not found' })
  }

  const resourceData = {}
  const fieldMap = {
    name: 'name',
    data: 'data',
    ownerSignature: 'owner_signature',
  }

  for (const [camel, snake] of Object.entries(fieldMap)) {
    if (data[camel] !== undefined) {
      resourceData[snake] = data[camel]
    }
  }

  return resourceQueries.updateResource(resourceId, resourceData)
}

/**
 * Soft-delete a resource.
 * @param {string} resourceId
 * @returns {Promise<void>}
 */
export async function deleteResource(resourceId) {
  const deleted = await resourceQueries.softDeleteResource(resourceId)
  if (!deleted) {
    throw createError({ statusCode: 404, message: 'Resource not found' })
  }
}

// ─── Resource Records ────────────────────────────────────────────────────────

/**
 * List records for a resource (enriched with expiry status).
 * @param {string} resourceId
 * @param {number} [warningDays=14]
 * @returns {Promise<Object[]>}
 */
export async function listRecords(resourceId, warningDays = DEFAULT_WARNING_DAYS) {
  const resource = await resourceQueries.findResourceById(resourceId)
  if (!resource) {
    throw createError({ statusCode: 404, message: 'Resource not found' })
  }

  const records = await resourceQueries.findRecordsByResource(resourceId)
  return enrichRecordsWithExpiry(records, warningDays)
}

/**
 * Upsert records for a resource. Accepts an array of records — creates new ones
 * and updates existing ones (matched by id).
 * @param {string} resourceId
 * @param {Object[]} records
 * @returns {Promise<Object[]>}
 */
export async function upsertRecords(resourceId, records) {
  const resource = await resourceQueries.findResourceById(resourceId)
  if (!resource) {
    throw createError({ statusCode: 404, message: 'Resource not found' })
  }

  const results = []
  for (const record of records) {
    const recordData = {
      resource_id: resourceId,
      record_type: record.recordType,
      status: record.status,
      certificate: record.certificate,
      next_due_date: record.nextDueDate,
      next_titre_date: record.nextTitreDate,
      name: record.name,
    }

    if (record.id) {
      // Update existing record
      const updated = await resourceQueries.updateRecord(record.id, recordData)
      if (updated) results.push(updated)
    } else {
      // Create new record
      const created = await resourceQueries.createRecord(recordData)
      results.push(created)
    }
  }

  return enrichRecordsWithExpiry(results)
}

// ─── Photo Management ────────────────────────────────────────────────────────

/**
 * Set the photo URL on a resource.
 * @param {string} resourceId
 * @param {string} photoUrl
 * @returns {Promise<Object>}
 */
export async function setResourcePhoto(resourceId, photoUrl) {
  const resource = await resourceQueries.findResourceById(resourceId)
  if (!resource) {
    throw createError({ statusCode: 404, message: 'Resource not found' })
  }

  return resourceQueries.updateResourcePhoto(resourceId, photoUrl)
}

/**
 * Remove the photo from a resource (set to null).
 * @param {string} resourceId
 * @returns {Promise<Object>}
 */
export async function removeResourcePhoto(resourceId) {
  const resource = await resourceQueries.findResourceById(resourceId)
  if (!resource) {
    throw createError({ statusCode: 404, message: 'Resource not found' })
  }

  return resourceQueries.updateResourcePhoto(resourceId, null)
}
