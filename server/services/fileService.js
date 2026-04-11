import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { sql } from '../db/index.js'
import * as fileQueries from '../db/queries/files.js'
import { enqueue } from './queueWorker.js'
import crypto from 'node:crypto'

// ─── Allowed Content Types & Size Limits ─────────────────────────────────────

const ALLOWED_TYPES = {
  'image/jpeg': { maxSize: 10 * 1024 * 1024 },
  'image/png': { maxSize: 10 * 1024 * 1024 },
  'image/webp': { maxSize: 10 * 1024 * 1024 },
  'image/gif': { maxSize: 10 * 1024 * 1024 },
  'application/pdf': { maxSize: 25 * 1024 * 1024 },
}

const DEFAULT_MAX_SIZE = 10 * 1024 * 1024 // 10MB

const UPLOAD_URL_EXPIRY = 15 * 60   // 15 minutes
const DOWNLOAD_URL_EXPIRY = 60 * 60 // 60 minutes

// ─── Content Type → File Extension Map ───────────────────────────────────────

const EXTENSION_MAP = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'application/pdf': '.pdf',
}

// ─── S3 Provider Configuration ───────────────────────────────────────────────

/**
 * @typedef {Object} S3Provider
 * @property {string} name
 * @property {S3Client} client
 * @property {string} bucket
 * @property {string} region
 * @property {string} endpoint
 */

/** @type {S3Provider|null} */
let primaryProvider = null

/** @type {S3Provider[]} */
let replicaProviders = []

/**
 * Initialize the primary S3 provider from environment variables.
 * @returns {S3Provider|null}
 */
function getPrimaryProvider() {
  if (primaryProvider) return primaryProvider

  const endpoint = process.env.S3_PRIMARY_ENDPOINT
  const bucket = process.env.S3_PRIMARY_BUCKET
  const region = process.env.S3_PRIMARY_REGION || 'us-east-1'
  const accessKey = process.env.S3_PRIMARY_ACCESS_KEY
  const secretKey = process.env.S3_PRIMARY_SECRET_KEY

  if (!endpoint || !bucket || !accessKey || !secretKey) {
    return null
  }

  primaryProvider = {
    name: 'primary',
    client: new S3Client({
      endpoint,
      region,
      credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
      forcePathStyle: true,
    }),
    bucket,
    region,
    endpoint,
  }

  return primaryProvider
}

/**
 * Initialize replica S3 providers from environment variables.
 * Supports S3_REPLICA_1_*, S3_REPLICA_2_*, etc.
 * @returns {S3Provider[]}
 */
function getReplicaProviders() {
  if (replicaProviders.length > 0) return replicaProviders

  for (let i = 1; i <= 5; i++) {
    const endpoint = process.env[`S3_REPLICA_${i}_ENDPOINT`]
    const bucket = process.env[`S3_REPLICA_${i}_BUCKET`]
    const region = process.env[`S3_REPLICA_${i}_REGION`] || 'us-east-1'
    const accessKey = process.env[`S3_REPLICA_${i}_ACCESS_KEY`]
    const secretKey = process.env[`S3_REPLICA_${i}_SECRET_KEY`]

    if (!endpoint || !bucket || !accessKey || !secretKey) break

    replicaProviders.push({
      name: `replica_${i}`,
      client: new S3Client({
        endpoint,
        region,
        credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
        forcePathStyle: true,
      }),
      bucket,
      region,
      endpoint,
    })
  }

  return replicaProviders
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Return list of configured providers.
 * @returns {{ primary: string|null, replicas: string[] }}
 */
export function getProviders() {
  const primary = getPrimaryProvider()
  const replicas = getReplicaProviders()
  return {
    primary: primary ? primary.name : null,
    replicas: replicas.map((r) => r.name),
  }
}

/**
 * Generate a presigned PUT URL for uploading to the primary provider.
 * @param {Object} params
 * @param {string} params.bucket
 * @param {string} params.objectKey
 * @param {string} params.contentType
 * @param {number} [params.maxSize]
 * @returns {Promise<string>}
 */
export async function generateUploadUrl({ bucket, objectKey, contentType, maxSize }) {
  const provider = getPrimaryProvider()
  if (!provider) {
    throw createError({ statusCode: 503, message: 'Storage provider not configured' })
  }

  const command = new PutObjectCommand({
    Bucket: bucket || provider.bucket,
    Key: objectKey,
    ContentType: contentType,
    ...(maxSize ? { ContentLength: maxSize } : {}),
  })

  return getSignedUrl(provider.client, command, { expiresIn: UPLOAD_URL_EXPIRY })
}


/**
 * Generate a presigned GET URL. Tries primary provider first, falls back to replicas.
 * @param {Object} params
 * @param {string} params.objectKey
 * @param {string} [params.bucket]
 * @returns {Promise<string>}
 */
export async function generateDownloadUrl({ objectKey, bucket }) {
  const primary = getPrimaryProvider()
  const replicas = getReplicaProviders()
  const providers = primary ? [primary, ...replicas] : replicas

  if (providers.length === 0) {
    throw createError({ statusCode: 503, message: 'Storage provider not configured' })
  }

  for (const provider of providers) {
    try {
      const command = new GetObjectCommand({
        Bucket: bucket || provider.bucket,
        Key: objectKey,
      })
      return await getSignedUrl(provider.client, command, { expiresIn: DOWNLOAD_URL_EXPIRY })
    } catch (err) {
      console.warn(`Failed to generate download URL from ${provider.name}:`, err.message)
      continue
    }
  }

  throw createError({ statusCode: 503, message: 'No storage provider available for download' })
}

/**
 * Validate file metadata against allowed types and size limits.
 * @param {Object} params
 * @param {string} params.contentType
 * @param {number} params.size
 * @param {string} [params.entityType]
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateFileMetadata({ contentType, size, entityType }) {
  const errors = []

  if (!contentType) {
    errors.push('Content type is required')
    return { valid: false, errors }
  }

  const typeConfig = ALLOWED_TYPES[contentType]
  if (!typeConfig) {
    errors.push(`Content type '${contentType}' is not allowed. Allowed types: ${Object.keys(ALLOWED_TYPES).join(', ')}`)
    return { valid: false, errors }
  }

  const maxSize = typeConfig.maxSize || DEFAULT_MAX_SIZE
  if (size && size > maxSize) {
    errors.push(`File size ${size} exceeds maximum allowed size of ${maxSize} bytes`)
  }

  if (size && size <= 0) {
    errors.push('File size must be greater than 0')
  }

  return { valid: errors.length === 0, errors }
}

/**
 * Request an upload: validate, generate object key, create file record, return presigned PUT URL.
 * @param {Object} params
 * @param {string} params.contentType
 * @param {number} params.size
 * @param {string} params.entityType
 * @param {string} [params.entityId]
 * @param {string} [params.companyId]
 * @param {string} params.uploadedBy
 * @returns {Promise<{ fileId: string, objectKey: string, uploadUrl: string }>}
 */
export async function requestUpload({ contentType, size, entityType, entityId, companyId, uploadedBy }) {
  const validation = validateFileMetadata({ contentType, size, entityType })
  if (!validation.valid) {
    throw createError({ statusCode: 400, message: 'File validation failed', data: { errors: validation.errors } })
  }

  const provider = getPrimaryProvider()
  if (!provider) {
    throw createError({ statusCode: 503, message: 'Storage provider not configured' })
  }

  const extension = EXTENSION_MAP[contentType] || ''
  const objectKey = `${entityType}/${crypto.randomUUID()}${extension}`

  const file = await fileQueries.createFileMetadata({
    objectKey,
    bucket: provider.bucket,
    provider: provider.name,
    size,
    contentType,
    entityType,
    entityId,
    companyId,
    uploadedBy,
  })

  const uploadUrl = await generateUploadUrl({
    bucket: provider.bucket,
    objectKey,
    contentType,
    maxSize: size,
  })

  return { fileId: file.id, objectKey, uploadUrl }
}


/**
 * Confirm that a file upload has completed.
 * @param {string} fileId
 * @param {string} userId — the user confirming the upload
 * @returns {Promise<Object>}
 */
export async function confirmUpload(fileId, userId) {
  const file = await fileQueries.findFileById(fileId)
  if (!file) {
    throw createError({ statusCode: 404, message: 'File not found' })
  }

  if (file.uploaded_by !== userId) {
    throw createError({ statusCode: 403, message: 'Not authorized to confirm this upload' })
  }

  if (file.upload_status === 'confirmed') {
    return file
  }

  const confirmed = await fileQueries.confirmUpload(fileId)
  return confirmed
}

/**
 * Request a download: get file metadata and generate a presigned GET URL.
 * @param {string} fileId
 * @returns {Promise<{ file: Object, downloadUrl: string }>}
 */
export async function requestDownload(fileId) {
  const file = await fileQueries.findFileById(fileId)
  if (!file) {
    throw createError({ statusCode: 404, message: 'File not found' })
  }

  const downloadUrl = await generateDownloadUrl({
    objectKey: file.object_key,
    bucket: file.bucket,
  })

  return { file, downloadUrl }
}

/**
 * Remove a file: delete metadata and enqueue object deletion via pgmq.
 * @param {string} fileId
 * @returns {Promise<Object>}
 */
export async function removeFile(fileId) {
  const file = await fileQueries.findFileById(fileId)
  if (!file) {
    throw createError({ statusCode: 404, message: 'File not found' })
  }

  await fileQueries.deleteFileMetadata(fileId)

  // Enqueue deletion from all providers (primary + replicas)
  const providers = [file.provider, ...(file.replicated_to || [])]
  await enqueue(sql, 'file_replication', {
    action: 'delete',
    objectKey: file.object_key,
    bucket: file.bucket,
    providers,
  })

  return file
}
