import * as userQueries from '../db/queries/users.js'
import * as membershipQueries from '../db/queries/memberships.js'

// ─── Client CRUD ─────────────────────────────────────────────────────────────

/**
 * List clients for a company with pagination.
 * @param {string} companyId
 * @param {Object} [opts]
 * @param {number} [opts.limit]
 * @param {number} [opts.offset]
 * @param {string} [opts.groupId]
 * @param {string} [opts.search]
 * @returns {Promise<{ clients: Object[], total: number }>}
 */
export async function listClients(companyId, opts = {}) {
  const { rows, total } = await userQueries.listClients(companyId, opts)
  return { clients: rows, total }
}

/**
 * Get a single client by membership ID within a company.
 * @param {string} membershipId
 * @param {string} companyId
 * @returns {Promise<Object>}
 */
export async function getClient(membershipId, companyId) {
  const membership = await membershipQueries.findMembershipById(membershipId)
  if (!membership || membership.company_id !== companyId || membership.deleted) {
    throw createError({ statusCode: 404, message: 'Client not found' })
  }
  return membership
}

/**
 * Get a single client by user ID within a company.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object>}
 */
export async function getClientByUserId(userId, companyId) {
  const membership = await membershipQueries.findActiveMembership(userId, companyId)
  if (!membership || membership.role !== 'client') {
    throw createError({ statusCode: 404, message: 'Client not found' })
  }
  const user = await userQueries.findUserById(userId)
  return { ...membership, user_name: user?.name, user_phone: user?.phone, user_email: user?.email, user_photo: user?.photo }
}


/**
 * Create a client — creates user record if needed, then creates membership.
 * If user already has a deleted membership in this company, reactivate it.
 * @param {Object} data
 * @param {string} data.companyId
 * @param {string} data.name
 * @param {string} data.phone
 * @param {string} [data.email]
 * @param {string} [data.address]
 * @param {string} [data.city]
 * @param {string} [data.postcode]
 * @param {string} [data.emergencyName]
 * @param {string} [data.emergencyNumber]
 * @param {string} [data.emergencyEmail]
 * @param {string} [data.emergencyAddress]
 * @param {string} [data.houseAccess]
 * @param {string} [data.houseAccessNote]
 * @param {string[]} [data.notesSearchable]
 * @param {string[]} [data.notesNonSearchable]
 * @param {string} [data.defaultStaffId]
 * @param {string} [data.groupId]
 * @param {string} [data.color]
 * @returns {Promise<Object>}
 */
export async function createClient(data) {
  // Create or find user
  const user = await userQueries.createUser({
    name: data.name,
    phone: data.phone,
    email: data.email,
  })

  // Check for existing membership (possibly deleted)
  const existing = await membershipQueries.findMembershipByUserAndCompany(user.id, data.companyId)

  if (existing && !existing.deleted) {
    throw createError({ statusCode: 409, message: 'Client already exists in this company' })
  }

  const membershipData = {
    user_id: user.id,
    company_id: data.companyId,
    role: 'client',
    address: data.address,
    city: data.city,
    postcode: data.postcode,
    emergency_name: data.emergencyName,
    emergency_number: data.emergencyNumber,
    emergency_email: data.emergencyEmail,
    emergency_address: data.emergencyAddress,
    house_access: data.houseAccess,
    house_access_note: data.houseAccessNote,
    notes_searchable: data.notesSearchable || [],
    notes_non_searchable: data.notesNonSearchable || [],
    default_staff_id: data.defaultStaffId || null,
    group_id: data.groupId || null,
    color: data.color || null,
  }

  let membership
  if (existing && existing.deleted) {
    // Reactivate deleted membership
    membership = await membershipQueries.reactivateMembership(existing.id, membershipData)
  } else {
    membership = await membershipQueries.createMembership(membershipData)
  }

  return {
    ...membership,
    user_name: user.name,
    user_phone: user.phone,
    user_email: user.email,
    user_photo: user.photo,
  }
}

/**
 * Update a client — updates both user core fields and membership fields.
 * @param {string} membershipId
 * @param {string} companyId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function updateClient(membershipId, companyId, data) {
  const membership = await membershipQueries.findMembershipById(membershipId)
  if (!membership || membership.company_id !== companyId || membership.deleted) {
    throw createError({ statusCode: 404, message: 'Client not found' })
  }

  // Update user core fields
  const userFields = {}
  if (data.name !== undefined) userFields.name = data.name
  if (data.phone !== undefined) userFields.phone = data.phone
  if (data.email !== undefined) userFields.email = data.email

  if (Object.keys(userFields).length > 0) {
    await userQueries.updateUserCore(membership.user_id, userFields)
  }

  // Update membership fields
  const membershipFields = {}
  const fieldMap = {
    address: 'address',
    city: 'city',
    postcode: 'postcode',
    emergencyName: 'emergency_name',
    emergencyNumber: 'emergency_number',
    emergencyEmail: 'emergency_email',
    emergencyAddress: 'emergency_address',
    houseAccess: 'house_access',
    houseAccessNote: 'house_access_note',
    notesSearchable: 'notes_searchable',
    notesNonSearchable: 'notes_non_searchable',
    defaultStaffId: 'default_staff_id',
    groupId: 'group_id',
    color: 'color',
    canBook: 'can_book',
    customPaymentMethod: 'custom_payment_method',
    customRecurringPaymentMethod: 'custom_recurring_payment_method',
  }

  for (const [camel, snake] of Object.entries(fieldMap)) {
    if (data[camel] !== undefined) {
      membershipFields[snake] = data[camel]
    }
  }

  if (Object.keys(membershipFields).length > 0) {
    await membershipQueries.updateMembership(membershipId, membershipFields)
  }

  // Return updated client
  return membershipQueries.findMembershipById(membershipId)
}

/**
 * Soft-delete a client membership.
 * @param {string} membershipId
 * @param {string} companyId
 * @returns {Promise<void>}
 */
export async function deleteClient(membershipId, companyId) {
  const membership = await membershipQueries.findMembershipById(membershipId)
  if (!membership || membership.company_id !== companyId || membership.deleted) {
    throw createError({ statusCode: 404, message: 'Client not found' })
  }

  const deleted = await membershipQueries.softDeleteMembership(membershipId)
  if (!deleted) {
    throw createError({ statusCode: 404, message: 'Client not found' })
  }
}

// ─── Bulk Creation ───────────────────────────────────────────────────────────

/**
 * Bulk create clients. Returns created clients and any errors.
 * @param {string} companyId
 * @param {Object[]} clients
 * @returns {Promise<{ created: Object[], errors: Object[] }>}
 */
export async function bulkCreateClients(companyId, clients) {
  const created = []
  const errors = []

  for (let i = 0; i < clients.length; i++) {
    try {
      const client = await createClient({
        companyId,
        name: clients[i].name,
        phone: clients[i].phone,
        email: clients[i].email,
        address: clients[i].address,
        city: clients[i].city,
        postcode: clients[i].postcode,
      })
      created.push(client)
    } catch (err) {
      errors.push({ index: i, phone: clients[i].phone, message: err.message || 'Creation failed' })
    }
  }

  return { created, errors }
}

// ─── Search ──────────────────────────────────────────────────────────────────

/**
 * Multi-field fuzzy search for clients.
 * @param {string} companyId
 * @param {string} query
 * @param {Object} [opts]
 * @param {number} [opts.limit]
 * @returns {Promise<Object[]>}
 */
export async function searchClients(companyId, query, opts = {}) {
  if (!query || query.trim().length === 0) {
    return []
  }
  return userQueries.searchClients(companyId, query.trim(), opts)
}

// ─── Booking Enable/Disable ─────────────────────────────────────────────────

/**
 * Enable or disable a client's ability to book.
 * @param {string} membershipId
 * @param {string} companyId
 * @param {boolean} canBook
 * @returns {Promise<Object>}
 */
export async function setClientBookingEnabled(membershipId, companyId, canBook) {
  const membership = await membershipQueries.findMembershipById(membershipId)
  if (!membership || membership.company_id !== companyId || membership.deleted) {
    throw createError({ statusCode: 404, message: 'Client not found' })
  }

  return userQueries.setClientCanBook(membershipId, canBook)
}

// ─── Default Staff Assignment ────────────────────────────────────────────────

/**
 * Assign a default staff member to a client.
 * @param {string} membershipId
 * @param {string} companyId
 * @param {string|null} staffId
 * @returns {Promise<Object>}
 */
export async function assignDefaultStaff(membershipId, companyId, staffId) {
  const membership = await membershipQueries.findMembershipById(membershipId)
  if (!membership || membership.company_id !== companyId || membership.deleted) {
    throw createError({ statusCode: 404, message: 'Client not found' })
  }

  return userQueries.setDefaultStaff(membershipId, staffId)
}

// ─── Invitation ──────────────────────────────────────────────────────────────

/**
 * Invite a client to the company. Creates user + membership if needed.
 * @param {string} companyId
 * @param {Object} data
 * @param {string} data.phone
 * @param {string} data.name
 * @param {string} [data.email]
 * @returns {Promise<Object>}
 */
export async function inviteClient(companyId, data) {
  // Create or find user
  const user = await userQueries.createUser({
    name: data.name,
    phone: data.phone,
    email: data.email,
  })

  // Check for existing membership
  const existing = await membershipQueries.findMembershipByUserAndCompany(user.id, companyId)

  if (existing && !existing.deleted) {
    throw createError({ statusCode: 409, message: 'User already has a membership in this company' })
  }

  let membership
  if (existing && existing.deleted) {
    membership = await membershipQueries.reactivateMembership(existing.id, {
      role: 'client',
    })
  } else {
    membership = await membershipQueries.createMembership({
      user_id: user.id,
      company_id: companyId,
      role: 'client',
    })
  }

  // TODO: Send invitation via SMS/email

  return {
    ...membership,
    user_name: user.name,
    user_phone: user.phone,
    user_email: user.email,
  }
}

// ─── Export ──────────────────────────────────────────────────────────────────

/**
 * Get all clients for export.
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function getClientsForExport(companyId) {
  return userQueries.findClientsForExport(companyId)
}
