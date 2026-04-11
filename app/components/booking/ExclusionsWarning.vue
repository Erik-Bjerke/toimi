<template>
  <div v-if="exclusions?.length" class="alert alert-warning text-sm">
    <Icon name="lucide:alert-triangle" class="w-4 h-4 shrink-0" />
    <div>
      <p class="font-medium">Some resources are excluded from this service</p>
      <ul class="list-disc list-inside mt-1">
        <li v-for="(ex, i) in exclusions" :key="i">
          {{ ex.resourceName || ex.clientName || 'Unknown' }}
          <span v-if="ex.reason" class="text-base-content/60">— {{ ex.reason }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
/**
 * ExclusionsWarning — DaisyUI alert showing resource/client exclusion messages.
 *
 * Validates: Requirements 9.6, 10.6
 */
defineProps({
  /** Array of exclusion objects with resourceName/clientName and optional reason */
  exclusions: { type: Array, default: () => [] },
})
</script>
