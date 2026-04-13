<template>
  <div class="relative" ref="wrapperRef">
    <!-- Trigger button styled as input -->
    <button
      type="button"
      class="input w-full text-left flex items-center gap-2"
      :class="[sizeClass, disabled ? 'input-disabled' : '']"
      :disabled="disabled"
      @click="toggle"
    >
      <Icon name="heroicons:calendar-days" class="w-4 h-4 text-base-content/40 shrink-0" />
      <span :class="modelValue ? '' : 'text-base-content/40'" class="truncate flex-1">
        {{ displayValue || placeholder }}
      </span>
      <button
        v-if="modelValue && clearable"
        type="button"
        class="btn btn-ghost btn-xs btn-circle shrink-0"
        aria-label="Clear date"
        tabindex="-1"
        @click.stop="clear"
      >
        <Icon name="heroicons:x-mark" class="w-3.5 h-3.5" />
      </button>
    </button>

    <!-- Calendar popover -->
    <div
      v-if="isOpen"
      class="absolute z-50 mt-1 bg-base-100 border border-base-300 rounded-box shadow-lg overflow-hidden"
      :class="popoverAlign === 'right' ? 'right-0' : 'left-0'"
    >
      <div class="vuecal-datepicker p-2">
        <VueCal
          active-view="month"
          :selected-date="modelValue || ''"
          :hide-view-selector="true"
          :disable-views="['years', 'year', 'week', 'day']"
          :time="false"
          :transitions="true"
          :events-on-month-view="false"
          :min-date="minDate"
          :max-date="maxDate"
          :locale="vuecalEn"
          xsmall
          @cell-click="onCellClick"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * AppDatePicker — date picker using vue-cal in month view as a popover.
 * Replaces native <input type="date"> with a styled calendar dropdown.
 */
import VueCal from 'vue-cal'
import 'vue-cal/dist/vuecal.css'
import vuecalEn from 'vue-cal/dist/i18n/en.es.js'

const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: 'Pick a date' },
  disabled: { type: Boolean, default: false },
  clearable: { type: Boolean, default: true },
  size: { type: String, default: 'md' },
  minDate: { type: String, default: '' },
  maxDate: { type: String, default: '' },
  popoverAlign: { type: String, default: 'left' },
})

const emit = defineEmits(['update:modelValue'])

const wrapperRef = ref(null)
const isOpen = ref(false)

const sizeClass = computed(() => {
  const map = { xs: 'input-xs', sm: 'input-sm', md: '', lg: 'input-lg' }
  return map[props.size] || ''
})

const displayValue = computed(() => {
  if (!props.modelValue) return ''
  try {
    return new Date(props.modelValue + 'T00:00:00').toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return props.modelValue
  }
})

function toggle() {
  if (props.disabled) return
  isOpen.value = !isOpen.value
}

function close() {
  isOpen.value = false
}

function clear() {
  emit('update:modelValue', '')
}

function onCellClick(date) {
  if (date instanceof Date) {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')
    emit('update:modelValue', `${y}-${m}-${d}`)
    close()
  }
}

// Close on outside click
function onClickOutside(e) {
  if (wrapperRef.value && !wrapperRef.value.contains(e.target)) {
    close()
  }
}

onMounted(() => document.addEventListener('mousedown', onClickOutside))
onBeforeUnmount(() => document.removeEventListener('mousedown', onClickOutside))
</script>
