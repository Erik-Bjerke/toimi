import { sql } from '../index.js'

// ─── Resource CRUD ───────────────────────────────────────────────────────────

/**
 * Find all resources for a company (excluding soft-deleted), with owner info.
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findResourcesByCompany(companyId) {
  return sql`
    SELECT r.id, r.owner_id, r.company_id, r.name, r.photo, r.data,
           r.owner_signature, r.deleted, r.created_at, r.updated_at,
           u.name AS owner_name, u.email AS owner_email
    FROM app.resources r
    LEFT JOIN auth.users u ON u.id = r.owner_id
    WHERE r.company_id = ${companyId} AND r.deleted = FALSE
    ORDER BY r.created_at ASC
  `
}

/**
 * Find all resources for a specific owner within a company (excluding soft-deleted).
 * @param {string} ownerId
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findResourcesByOwner(ownerId, companyId) {
  return sql`
    SELECT id, owner_id, company_id, name, photo, data,
           owner_signature, deleted, created_at, updated_at
    FROM app.resources
    WHERE owner_id = ${ownerId} AND company_id = ${companyId} AND deleted = FALSE
    ORDER BY created_at ASC
  `
}

/**
 * Find a single resource by ID (excluding soft-deleted).
 * @param {string} resourceId
 * @returns {Promise<Object|undefined>}
 */
export async function findResourceById(resourceId) {
  const [resource] = await sql`
    SELECT id, owner_id, company_id, name, photo, data,
           owner_signature, deleted, created_at, updated_at
    FROM app.resources
    WHERE id = ${resourceId} AND deleted = FALSE
    LIMIT 1
  `
  return resource
}

/**
 * Create a new resource.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createResource(data) {
  const [resource] = await sql`
    INSERT INTO app.resources (owner_id, company_id, name, photo, data, owner_signature)
    VALUES (
      ${data.owner_id},
      ${data.company_id},
      ${data.name},
      ${data.photo ?? null},
      ${JSON.stringify(data.data ?? {})},
      ${data.owner_signature ?? null}
    )
    RETURNING *
  `
  return resource
}

/**
 * Update a resource. Only updates provided fields.
 * @param {string} resourceId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateResource(resourceId, data) {
  const fields = {}
  const allowed = ['name', 'photo', 'data', 'owner_signature']
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = key === 'data' ? JSON.stringify(data[key]) : data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findResourceById(resourceId)

  const [updated] = await sql`
    UPDATE app.resources
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${resourceId} AND deleted = FALSE
    RETURNING *
  `
  return updated
}

/**
 * Soft-delete a resource.
 * @param {string} resourceId
 * @returns {Promise<Object|undefined>}
 */
export async function softDeleteResource(resourceId) {
  const [deleted] = await sql`
    UPDATE app.resources
    SET deleted = TRUE, updated_at = NOW()
    WHERE id = ${resourceId} AND deleted = FALSE
    RETURNING id
  `
  return deleted
}

// ─── Resource Records CRUD ───────────────────────────────────────────────────

/**
 * Find all records for a resource.
 * @param {string} resourceId
 * @returns {Promise<Object[]>}
 */
export async function findRecordsByResource(resourceId) {
  return sql`
    SELECT id, resource_id, record_type, status, certificate,
           next_due_date, next_titre_date, name, created_at, updated_at
    FROM app.resource_records
    WHERE resource_id = ${resourceId}
    ORDER BY record_type ASC, created_at ASC
  `
}

/**
 * Create a resource record.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createRecord(data) {
  const [record] = await sql`
    INSERT INTO app.resource_records (resource_id, record_type, status, certificate, next_due_date, next_titre_date, name)
    VALUES (
      ${data.resource_id},
      ${data.record_type},
      ${data.status ?? null},
      ${data.certificate ?? null},
      ${data.next_due_date ?? null},
      ${data.next_titre_date ?? null},
      ${data.name ?? null}
    )
    RETURNING *
  `
  return record
}

/**
 * Update a resource record.
 * @param {string} recordId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateRecord(recordId, data) {
  const fields = {}
  const allowed = ['record_type', 'status', 'certificate', 'next_due_date', 'next_titre_date', 'name']
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) {
    const [existing] = await sql`SELECT * FROM app.resource_records WHERE id = ${recordId} LIMIT 1`
    return existing
  }

  const [updated] = await sql`
    UPDATE app.resource_records
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${recordId}
    RETURNING *
  `
  return updated
}

/**
 * Delete a resource record.
 * @param {string} recordId
 * @returns {Promise<Object|undefined>}
 */
export async function deleteRecord(recordId) {
  const [deleted] = await sql`
    DELETE FROM app.resource_records
    WHERE id = ${recordId}
    RETURNING id
  `
  return deleted
}

// ─── Photo Management ────────────────────────────────────────────────────────

/**
 * Update the photo field on a resource.
 * @param {string} resourceId
 * @param {string|null} photoUrl
 * @returns {Promise<Object|undefined>}
 */
export async function updateResourcePhoto(resourceId, photoUrl) {
  const [updated] = await sql`
    UPDATE app.resources
    SET photo = ${photoUrl}, updated_at = NOW()
    WHERE id = ${resourceId} AND deleted = FALSE
    RETURNING *
  `
  return updated
}
