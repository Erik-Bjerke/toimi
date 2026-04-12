<template>
  <div v-if="visible" class="flex items-center gap-2 px-3 py-1 text-sm text-base-content/60">
    <span class="flex gap-1">
      <span class="w-1.5 h-1.5 rounded-full bg-base-content/40 animate-bounce" style="animation-delay: 0ms" />
      <span class="w-1.5 h-1.5 rounded-full bg-base-content/40 animate-bounce" style="animation-delay: 150ms" />
      <span class="w-1.5 h-1.5 rounded-full bg-base-content/40 animate-bounce" style="animation-delay: 300ms" />
    </span>
    <span>{{ label }}</span>
  </div>
</template>

<script setup>
/**
 * TypingIndicator — shows animated dots and a label when someone is typing.
 * Validates: Requirements 18.7
 */
const props = defineProps({
  /** Whether the indicator is visible */
  visible: { type: Boolean, default: false },
  /** Display label, e.g. "John is typing..." */
  label: { type: String, default: 'typing...' },
})
</script>
