<template>
  <div class="relative" ref="wrapperRef">
    <button
      type="button"
      class="select w-full text-left flex items-center justify-between"
      :class="[sizeClass, disabled ? 'select-disabled' : '']"
      :disabled="disabled"
      :aria-expanded="isOpen"
      :aria-haspopup="true"
      @click="toggle"
    >
      <span :class="modelValue ? '' : 'text-base-content/40'" class="truncate">
        {{ displayLabel || placeholder }}
      </span>
      <Icon
        name="heroicons:chevron-up-down"
        class="w-4 h-4 text-base-content/40 shrink-0"
      />
    </button>

    <div
      v-if="isOpen"
      class="absolute z-50 mt-1 w-full bg-base-100 border border-base-300 rounded-box shadow-lg max-h-60 overflow-hidden flex flex-col"
    >
      <!-- Search input (only when searchable) -->
      <div v-if="searchable" class="p-2 border-b border-base-200">
        <label class="input input-sm flex items-center gap-2 w-full">
          <Icon name="heroicons:magnifying-glass" class="w-3.5 h-3.5 text-base-content/40" />
          <input
            ref="searchRef"
            v-model="searchQuery"
            type="text"
            class="grow"
            placeholder="Search..."
            @keydown.escape="close"
            @keydown.enter.prevent="selectHighlighted"
            @keydown.down.prevent="moveHighlight(1)"
            @keydown.up.prevent="moveHighlight(-1)"
          />
        </label>
      </div>

      <!-- Options list -->
      <ul class="overflow-y-auto p-1" role="listbox">
        <li
          v-if="allowEmpty"
          role="option"
          :aria-selected="!modelValue"
          class="px-3 py-2 text-sm rounded-lg cursor-pointer transition-colors"
          :class="!modelValue ? 'bg-primary/10 text-primary font-medium' : 'hover:bg-base-200 text-base-content/60'"
          @click="select('')"
        >
          {{ placeholder || '—' }}
        </li>
        <li
          v-for="(opt, idx) in filteredOptions"
          :key="opt.value"
          role="option"
          :aria-selected="modelValue === opt.value"
          class="px-3 py-2 text-sm rounded-lg cursor-pointer transition-colors flex items-center gap-2"
          :class="[
            modelValue === opt.value ? 'bg-primary/10 text-primary font-medium' : 'hover:bg-base-200',
            highlightedIndex === idx ? 'bg-base-200' : '',
          ]"
          @click="select(opt.value)"
          @mouseenter="highlightedIndex = idx"
        >
          <span v-if="opt.color" class="w-2.5 h-2.5 rounded-full shrink-0" :style="{ backgroundColor: opt.color }" />
          <span class="truncate">{{ opt.label }}</span>
          <Icon v-if="modelValue === opt.value" name="heroicons:check" class="w-4 h-4 ml-auto shrink-0 text-primary" />
        </li>
        <li v-if="!filteredOptions.length" class="px-3 py-4 text-sm text-base-content/40 text-center">
          No results
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
/**
 * AppSelect — custom select with optional autocomplete search.
 * Replaces native <select> with a DaisyUI-styled dropdown.
 */
const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  options: { type: Array, default: () => [] },
  placeholder: { type: String, default: 'Select...' },
  searchable: { type: Boolean, default: false },
  allowEmpty: { type: Boolean, default: true },
  disabled: { type: Boolean, default: false },
  size: { type: String, default: 'md' },
})

const emit = defineEmits(['update:modelValue'])

const wrapperRef = ref(null)
const searchRef = ref(null)
const isOpen = ref(false)
const searchQuery = ref('')
const highlightedIndex = ref(-1)

const sizeClass = computed(() => {
  const map = { xs: 'select-xs', sm: 'select-sm', md: '', lg: 'select-lg' }
  return map[props.size] || ''
})

const displayLabel = computed(() => {
  const opt = props.options.find((o) => o.value === props.modelValue)
  return opt?.label || ''
})

const filteredOptions = computed(() => {
  if (!searchQuery.value) return props.options
  const q = searchQuery.value.toLowerCase()
  return props.options.filter((o) => o.label.toLowerCase().includes(q))
})

function toggle() {
  if (props.disabled) return
  isOpen.value = !isOpen.value
  if (isOpen.value) {
    searchQuery.value = ''
    highlightedIndex.value = -1
    nextTick(() => searchRef.value?.focus())
  }
}

function close() {
  isOpen.value = false
  searchQuery.value = ''
}

function select(value) {
  emit('update:modelValue', value)
  close()
}

function selectHighlighted() {
  if (highlightedIndex.value >= 0 && highlightedIndex.value < filteredOptions.value.length) {
    select(filteredOptions.value[highlightedIndex.value].value)
  }
}

function moveHighlight(dir) {
  const len = filteredOptions.value.length
  if (!len) return
  highlightedIndex.value = (highlightedIndex.value + dir + len) % len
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
