import { sql } from '../index.js'

// ─── File Metadata CRUD ─────────────────────────────────────────────────────

/**
 * Create a file metadata record.
 * @param {Object} params
 * @param {string} params.objectKey
 * @param {string} params.bucket
 * @param {string} params.provider
 * @param {number} [params.size]
 * @param {string} [params.contentType]
 * @param {string} [params.entityType]
 * @param {string} [params.entityId]
 * @param {string} [params.companyId]
 * @param {string} [params.uploadedBy]
 * @returns {Promise<Object>}
 */
export async function createFileMetadata({ objectKey, bucket, provider, size, contentType, entityType, entityId, companyId, uploadedBy }) {
  const [file] = await sql`
    INSERT INTO app.files (object_key, bucket, provider, size, content_type, entity_type, entity_id, company_id, uploaded_by)
    VALUES (
      ${objectKey},
      ${bucket},
      ${provider},
      ${size || null},
      ${contentType || null},
      ${entityType || null},
      ${entityId || null},
      ${companyId || null},
      ${uploadedBy || null}
    )
    RETURNING *
  `
  return file
}

/**
 * Confirm a file upload by setting status to 'confirmed'.
 * @param {string} fileId
 * @returns {Promise<Object|undefined>}
 */
export async function confirmUpload(fileId) {
  const [file] = await sql`
    UPDATE app.files
    SET upload_status = 'confirmed', updated_at = NOW()
    WHERE id = ${fileId}
    RETURNING *
  `
  return file
}


/**
 * Find a file by ID.
 * @param {string} fileId
 * @returns {Promise<Object|undefined>}
 */
export async function findFileById(fileId) {
  const [file] = await sql`
    SELECT id, object_key, bucket, provider, size, content_type,
           upload_status, entity_type, entity_id, company_id, uploaded_by,
           replicated_to, created_at, updated_at
    FROM app.files
    WHERE id = ${fileId}
    LIMIT 1
  `
  return file
}

/**
 * Find a file by object key.
 * @param {string} objectKey
 * @returns {Promise<Object|undefined>}
 */
export async function findFileByObjectKey(objectKey) {
  const [file] = await sql`
    SELECT id, object_key, bucket, provider, size, content_type,
           upload_status, entity_type, entity_id, company_id, uploaded_by,
           replicated_to, created_at, updated_at
    FROM app.files
    WHERE object_key = ${objectKey}
    LIMIT 1
  `
  return file
}

/**
 * Find all files for a given entity.
 * @param {string} entityType
 * @param {string} entityId
 * @returns {Promise<Object[]>}
 */
export async function findFilesByEntity(entityType, entityId) {
  return sql`
    SELECT id, object_key, bucket, provider, size, content_type,
           upload_status, entity_type, entity_id, company_id, uploaded_by,
           replicated_to, created_at, updated_at
    FROM app.files
    WHERE entity_type = ${entityType} AND entity_id = ${entityId}
    ORDER BY created_at DESC
  `
}

/**
 * Delete a file metadata record.
 * @param {string} fileId
 * @returns {Promise<Object|undefined>}
 */
export async function deleteFileMetadata(fileId) {
  const [file] = await sql`
    DELETE FROM app.files
    WHERE id = ${fileId}
    RETURNING *
  `
  return file
}

/**
 * Append a provider to the replicated_to array.
 * @param {string} fileId
 * @param {string} provider
 * @returns {Promise<Object|undefined>}
 */
export async function markReplicated(fileId, provider) {
  const [file] = await sql`
    UPDATE app.files
    SET replicated_to = array_append(replicated_to, ${provider}), updated_at = NOW()
    WHERE id = ${fileId}
    RETURNING *
  `
  return file
}
