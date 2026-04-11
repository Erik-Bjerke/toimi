import { sql } from '../index.js'

// ─── Bookings Groups CRUD ────────────────────────────────────────────────────

/**
 * Find all bookings groups for a company.
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findBookingsGroupsByCompany(companyId) {
  return sql`
    SELECT id, company_id, name, assigned_staff, notes,
           created_at, updated_at
    FROM app.bookings_groups
    WHERE company_id = ${companyId}
    ORDER BY created_at ASC
  `
}

/**
 * Find a single bookings group by ID.
 * @param {string} groupId
 * @returns {Promise<Object|undefined>}
 */
export async function findBookingsGroupById(groupId) {
  const [group] = await sql`
    SELECT id, company_id, name, assigned_staff, notes,
           created_at, updated_at
    FROM app.bookings_groups
    WHERE id = ${groupId}
    LIMIT 1
  `
  return group
}

/**
 * Create a new bookings group.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createBookingsGroup(data) {
  const [group] = await sql`
    INSERT INTO app.bookings_groups (
      company_id, name, assigned_staff, notes
    ) VALUES (
      ${data.company_id},
      ${data.name},
      ${data.assigned_staff ?? null},
      ${data.notes ?? null}
    )
    RETURNING *
  `
  return group
}


/**
 * Update a bookings group. Only updates provided fields.
 * @param {string} groupId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateBookingsGroup(groupId, data) {
  const fields = {}
  const allowed = ['name', 'assigned_staff', 'notes']
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findBookingsGroupById(groupId)

  const [updated] = await sql`
    UPDATE app.bookings_groups
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${groupId}
    RETURNING *
  `
  return updated
}

/**
 * Delete a bookings group.
 * @param {string} groupId
 * @returns {Promise<Object|undefined>}
 */
export async function deleteBookingsGroup(groupId) {
  const [deleted] = await sql`
    DELETE FROM app.bookings_groups
    WHERE id = ${groupId}
    RETURNING id
  `
  return deleted
}

// ─── Clients Groups CRUD ─────────────────────────────────────────────────────

/**
 * Find all clients groups for a company (excluding soft-deleted).
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findClientsGroupsByCompany(companyId) {
  return sql`
    SELECT id, company_id, name, color,
           created_at, updated_at
    FROM app.clients_groups
    WHERE company_id = ${companyId} AND deleted = FALSE
    ORDER BY created_at ASC
  `
}

/**
 * Find a single clients group by ID (excluding soft-deleted).
 * @param {string} groupId
 * @returns {Promise<Object|undefined>}
 */
export async function findClientsGroupById(groupId) {
  const [group] = await sql`
    SELECT id, company_id, name, color, deleted,
           created_at, updated_at
    FROM app.clients_groups
    WHERE id = ${groupId} AND deleted = FALSE
    LIMIT 1
  `
  return group
}

/**
 * Create a new clients group.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createClientsGroup(data) {
  const [group] = await sql`
    INSERT INTO app.clients_groups (
      company_id, name, color
    ) VALUES (
      ${data.company_id},
      ${data.name},
      ${data.color ?? '#8bc34a'}
    )
    RETURNING *
  `
  return group
}

/**
 * Update a clients group. Only updates provided fields.
 * @param {string} groupId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateClientsGroup(groupId, data) {
  const fields = {}
  const allowed = ['name', 'color']
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findClientsGroupById(groupId)

  const [updated] = await sql`
    UPDATE app.clients_groups
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${groupId} AND deleted = FALSE
    RETURNING *
  `
  return updated
}

/**
 * Soft-delete a clients group.
 * @param {string} groupId
 * @returns {Promise<Object|undefined>}
 */
export async function deleteClientsGroup(groupId) {
  const [deleted] = await sql`
    UPDATE app.clients_groups
    SET deleted = TRUE, updated_at = NOW()
    WHERE id = ${groupId} AND deleted = FALSE
    RETURNING id
  `
  return deleted
}
