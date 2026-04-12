<template>
  <div class="flex items-center gap-4">
    <!-- Avatar display -->
    <div class="avatar" :class="{ placeholder: !modelValue }">
      <div class="w-20 rounded-full ring ring-base-300 ring-offset-base-100 ring-offset-2">
        <UiOptimizedImage
          :src="modelValue"
          :alt="placeholder || 'Photo'"
          :placeholder="placeholder"
          :width="80"
          :height="80"
          loading="eager"
        />
      </div>
    </div>

    <!-- Controls -->
    <div class="flex flex-col gap-2">
      <label class="btn btn-sm btn-outline" :class="{ 'btn-disabled': uploading }">
        <span v-if="uploading" class="loading loading-spinner loading-xs" />
        <span v-else>{{ modelValue ? 'Change photo' : 'Upload photo' }}</span>
        <input
          ref="fileInputRef"
          type="file"
          accept="image/*"
          class="hidden"
          :disabled="uploading"
          @change="handleFileSelect"
        />
      </label>
      <button
        v-if="modelValue"
        type="button"
        class="btn btn-sm btn-ghost text-error"
        :disabled="uploading"
        @click="handleRemove"
      >
        Remove
      </button>
    </div>
  </div>
</template>

<script setup>
/**
 * PhotoUploader — generic photo upload component using presigned URL flow.
 * Reused for user profiles, resource photos, company logos.
 */
const props = defineProps({
  /** Current photo URL */
  modelValue: {
    type: String,
    default: '',
  },
  /** Entity type for file service (e.g. 'user_photo', 'resource_photo', 'company_logo') */
  entityType: {
    type: String,
    required: true,
  },
  /** ID of the owning entity */
  entityId: {
    type: String,
    default: '',
  },
  /** Placeholder text/initials when no photo */
  placeholder: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['update:modelValue'])

const { uploading, uploadFile } = useFiles()
const fileInputRef = ref(null)

async function handleFileSelect(event) {
  const file = event.target.files?.[0]
  if (!file) return

  try {
    const { fileId } = await uploadFile({
      file,
      entityType: props.entityType,
      entityId: props.entityId,
    })

    // Get the download URL for the uploaded file
    const { downloadFile } = useFiles()
    const url = await downloadFile(fileId)
    emit('update:modelValue', url)
  } catch (err) {
    console.error('Photo upload failed:', err)
  } finally {
    // Reset file input
    if (fileInputRef.value) {
      fileInputRef.value.value = ''
    }
  }
}

async function handleRemove() {
  emit('update:modelValue', '')
}
</script>
