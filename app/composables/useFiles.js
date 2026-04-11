/**
 * Files composable — presigned URL upload/download flow.
 * Requests presigned URLs from the API, uploads/downloads directly to/from S3.
 * The Nuxt server never handles file bytes.
 *
 * Validates: Requirements 20.1, 20.3
 */
export function useFiles() {
  const uploading = useState('files-uploading', () => false)

  /**
   * Upload a file using the presigned URL flow:
   * 1. Request presigned PUT URL from API
   * 2. Upload file directly to S3
   * 3. Confirm upload with API
   *
   * @param {Object} params
   * @param {File} params.file — the File object to upload
   * @param {string} params.entityType — e.g. 'user_photo', 'resource_photo', 'company_logo'
   * @param {string} [params.entityId] — ID of the owning entity
   * @returns {Promise<{ fileId: string, objectKey: string }>}
   */
  async function uploadFile({ file, entityType, entityId }) {
    uploading.value = true
    try {
      // Step 1: Request presigned upload URL
      const { data } = await $fetch('/api/file/upload-url', {
        method: 'POST',
        body: {
          contentType: file.type,
          size: file.size,
          entityType,
          entityId,
        },
      })

      const { fileId, objectKey, uploadUrl } = data

      // Step 2: Upload directly to S3
      await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type,
        },
      })

      // Step 3: Confirm upload
      await $fetch('/api/file/confirm', {
        method: 'POST',
        body: { fileId },
      })

      return { fileId, objectKey }
    } finally {
      uploading.value = false
    }
  }

  /**
   * Get a presigned download URL for a file.
   * @param {string} fileId
   * @returns {Promise<string>} — the presigned GET URL
   */
  async function downloadFile(fileId) {
    const { data } = await $fetch('/api/file/download-url', {
      params: { fileId },
    })
    return data.downloadUrl
  }

  /**
   * Remove a file (deletes metadata and enqueues S3 object deletion).
   * @param {string} fileId
   * @returns {Promise<void>}
   */
  async function removeFile(fileId) {
    await $fetch('/api/file/remove', {
      method: 'DELETE',
      body: { fileId },
    })
  }

  return {
    uploading,
    uploadFile,
    downloadFile,
    removeFile,
  }
}
