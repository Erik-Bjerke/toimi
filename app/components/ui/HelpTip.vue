<template>
  <div class="tooltip" :class="positionClass" :data-tip="text">
    <slot>
      <button class="btn btn-ghost btn-xs btn-circle" :aria-label="$t('ui.helpTip')">
        <Icon name="heroicons:question-mark-circle" class="w-4 h-4 text-base-content/50" />
      </button>
    </slot>
  </div>
</template>

<script setup>
/**
 * HelpTip — tooltip/popover wrapping DaisyUI tooltip.
 * Props:
 *   - text: tooltip text content
 *   - position: top | bottom | left | right (default: top)
 */
const props = defineProps({
  text: { type: String, required: true },
  position: { type: String, default: 'top', validator: (v) => ['top', 'bottom', 'left', 'right'].includes(v) },
})

const positionClass = computed(() => {
  const map = {
    top: 'tooltip-top',
    bottom: 'tooltip-bottom',
    left: 'tooltip-left',
    right: 'tooltip-right',
  }
  return map[props.position] || 'tooltip-top'
})
</script>
