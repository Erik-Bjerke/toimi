<template>
  <div class="optimized-image" :class="props.class">
    <NuxtImg
      v-if="src && !hasError"
      :src="src"
      :alt="alt"
      :width="width"
      :height="height"
      :sizes="sizes"
      :loading="loading"
      :format="format"
      :quality="quality"
      @error="onError"
    />
    <div
      v-else
      class="bg-neutral text-neutral-content flex items-center justify-center font-bold"
      :style="placeholderStyle"
    >
      <span v-if="initials" class="text-2xl">{{ initials }}</span>
      <Icon v-else name="heroicons:photo" class="text-2xl opacity-50" />
    </div>
  </div>
</template>

<script setup>
/**
 * OptimizedImage — wrapper around NuxtImg for consistent image rendering.
 * Handles presigned S3 URLs, fallback placeholders, and error states.
 * Uses NuxtImg's default provider which passes external URLs through directly.
 */
const props = defineProps({
  /** Image URL (can be a presigned URL or regular URL) */
  src: {
    type: String,
    default: '',
  },
  /** Alt text for accessibility */
  alt: {
    type: String,
    default: '',
  },
  /** Image width */
  width: {
    type: Number,
    default: undefined,
  },
  /** Image height */
  height: {
    type: Number,
    default: undefined,
  },
  /** Responsive sizes string (e.g. 'xs:100vw sm:50vw lg:400px') */
  sizes: {
    type: String,
    default: undefined,
  },
  /** Placeholder text for fallback (used to generate initials) */
  placeholder: {
    type: String,
    default: '',
  },
  /** Loading strategy */
  loading: {
    type: String,
    default: 'lazy',
  },
  /** Additional CSS classes */
  class: {
    type: String,
    default: '',
  },
  /** Image format override */
  format: {
    type: String,
    default: undefined,
  },
  /** Image quality override */
  quality: {
    type: Number,
    default: undefined,
  },
})

const hasError = ref(false)

const initials = computed(() => {
  if (!props.placeholder) return ''
  return props.placeholder
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
})

const placeholderStyle = computed(() => {
  const style = {}
  if (props.width) style.width = `${props.width}px`
  if (props.height) style.height = `${props.height}px`
  return style
})

function onError() {
  hasError.value = true
}

// Reset error state when src changes
watch(() => props.src, () => {
  hasError.value = false
})
</script>
