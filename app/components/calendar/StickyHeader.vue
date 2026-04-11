<template>
  <div :class="enabled ? 'sticky top-0 z-10 bg-base-100' : ''">
    <slot />
  </div>
</template>

<script setup>
/**
 * StickyHeader — wraps slot content with sticky positioning.
 * When enabled, applies `position: sticky; top: 0; z-index: 10`.
 * When disabled, renders normally.
 *
 * Validates: Requirements 11.5
 */
defineProps({
  /** Whether sticky positioning is enabled */
  enabled: { type: Boolean, default: false },
})
</script>
