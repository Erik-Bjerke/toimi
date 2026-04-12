<template>
  <div class="space-y-3">
    <h3 class="font-medium">Photo</h3>
    <UiPhotoUploader
      :model-value="photo"
      entity-type="resource_photo"
      :entity-id="resourceId"
      :placeholder="placeholder"
      @update:model-value="handlePhotoChange"
    />
  </div>
</template>

<script setup>
/**
 * ResourcePhotos — resource photo management via presigned URLs.
 * Uses PhotoUploader component for upload and the resource photo API for persistence.
 */
const props = defineProps({
  /** Resource ID */
  resourceId: {
    type: String,
    required: true,
  },
  /** Current photo URL */
  photo: {
    type: String,
    default: '',
  },
  /** Placeholder initials when no photo */
  placeholder: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['updated'])

const { setPhoto, removePhoto } = useResources()

async function handlePhotoChange(url) {
  try {
    if (url) {
      await setPhoto(props.resourceId, url)
    } else {
      await removePhoto(props.resourceId)
    }
    emit('updated', url)
  } catch (err) {
    console.error('Photo update failed:', err)
  }
}
</script>
