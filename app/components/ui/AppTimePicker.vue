<template>
  <div class="relative" ref="wrapperRef">
    <button
      type="button"
      class="input w-full text-left flex items-center gap-2"
      :class="[sizeClass, disabled ? 'input-disabled' : '']"
      :disabled="disabled"
      @click="toggle"
    >
      <Icon name="heroicons:clock" class="w-4 h-4 text-base-content/40 shrink-0" />
      <span :class="modelValue ? '' : 'text-base-content/40'" class="truncate flex-1">
        {{ modelValue || placeholder }}
      </span>
      <button
        v-if="modelValue && clearable"
        type="button"
        class="btn btn-ghost btn-xs btn-circle shrink-0"
        aria-label="Clear time"
        tabindex="-1"
        @click.stop="emit('update:modelValue', '')"
      >
        <Icon name="heroicons:x-mark" class="w-3.5 h-3.5" />
      </button>
    </button>

    <div
      v-if="isOpen"
      class="absolute z-50 mt-1 bg-base-100 border border-base-300 rounded-box shadow-lg p-3 flex gap-3 items-start"
      :class="popoverAlign === 'right' ? 'right-0' : 'left-0'"
    >
      <!-- Hours column -->
      <div class="flex flex-col items-center gap-1">
        <span class="text-[10px] font-semibold text-base-content/40 uppercase tracking-wider">Hr</span>
        <div class="h-40 overflow-y-auto scrollbar-none flex flex-col gap-0.5" ref="hourScrollRef">
          <button
            v-for="h in hours"
            :key="h"
            type="button"
            class="w-10 h-8 rounded-lg text-sm font-medium transition-colors shrink-0 tabular-nums"
            :class="selectedHour === h ? 'bg-primary text-primary-content' : 'hover:bg-base-200 text-base-content'"
            @click="pickHour(h)"
          >
            {{ h }}
          </button>
        </div>
      </div>

      <span class="text-lg font-bold text-base-content/30 pt-6">:</span>

      <!-- Minutes column -->
      <div class="flex flex-col items-center gap-1">
        <span class="text-[10px] font-semibold text-base-content/40 uppercase tracking-wider">Min</span>
        <div class="h-40 overflow-y-auto scrollbar-none flex flex-col gap-0.5" ref="minScrollRef">
          <button
            v-for="m in minutes"
            :key="m"
            type="button"
            class="w-10 h-8 rounded-lg text-sm font-medium transition-colors shrink-0 tabular-nums"
            :class="selectedMin === m ? 'bg-primary text-primary-content' : 'hover:bg-base-200 text-base-content'"
            @click="pickMin(m)"
          >
            {{ m }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * AppTimePicker — scrollable hour/minute picker popover.
 * Emits HH:MM string.
 */
const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: 'Pick a time' },
  disabled: { type: Boolean, default: false },
  clearable: { type: Boolean, default: true },
  size: { type: String, default: 'md' },
  step: { type: Number, default: 5 },
  popoverAlign: { type: String, default: 'left' },
})

const emit = defineEmits(['update:modelValue'])

const wrapperRef = ref(null)
const hourScrollRef = ref(null)
const minScrollRef = ref(null)
const isOpen = ref(false)

const sizeClass = computed(() => {
  const map = { xs: 'input-xs', sm: 'input-sm', md: '', lg: 'input-lg' }
  return map[props.size] || ''
})

const hours = computed(() => {
  const arr = []
  for (let i = 0; i < 24; i++) arr.push(String(i).padStart(2, '0'))
  return arr
})

const minutes = computed(() => {
  const arr = []
  for (let i = 0; i < 60; i += props.step) arr.push(String(i).padStart(2, '0'))
  return arr
})

const selectedHour = computed(() => props.modelValue?.slice(0, 2) || '')
const selectedMin = computed(() => props.modelValue?.slice(3, 5) || '')

function toggle() {
  if (props.disabled) return
  isOpen.value = !isOpen.value
  if (isOpen.value) {
    nextTick(() => scrollToSelected())
  }
}

function close() { isOpen.value = false }

function pickHour(h) {
  const m = selectedMin.value || '00'
  emit('update:modelValue', `${h}:${m}`)
}

function pickMin(m) {
  const h = selectedHour.value || '00'
  emit('update:modelValue', `${h}:${m}`)
}

function scrollToSelected() {
  if (selectedHour.value && hourScrollRef.value) {
    const idx = hours.value.indexOf(selectedHour.value)
    if (idx > 0) hourScrollRef.value.scrollTop = Math.max(0, idx * 34 - 52)
  }
  if (selectedMin.value && minScrollRef.value) {
    const idx = minutes.value.indexOf(selectedMin.value)
    if (idx > 0) minScrollRef.value.scrollTop = Math.max(0, idx * 34 - 52)
  }
}

function onClickOutside(e) {
  if (wrapperRef.value && !wrapperRef.value.contains(e.target)) close()
}

onMounted(() => document.addEventListener('mousedown', onClickOutside))
onBeforeUnmount(() => document.removeEventListener('mousedown', onClickOutside))
</script>
