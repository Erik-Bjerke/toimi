<template>
  <!--
    layout="split"  → [-] [input] [+]  (default)
    layout="left"   → [-][+] [input]
    layout="right"  → [input] [-][+]
  -->
  <div class="flex items-center" :class="wrapperClass">
    <!-- Left stacked buttons -->
    <div v-if="layout === 'left'" class="join shrink-0">
      <button
        type="button"
        class="btn join-item"
        :class="btnSizeClass"
        :disabled="disabled || atMin"
        aria-label="Decrease"
        @click="decrement"
      >
        <Icon name="heroicons:minus" class="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        class="btn join-item"
        :class="btnSizeClass"
        :disabled="disabled || atMax"
        aria-label="Increase"
        @click="increment"
      >
        <Icon name="heroicons:plus" class="w-3.5 h-3.5" />
      </button>
    </div>

    <!-- Split: minus on left -->
    <button
      v-if="layout === 'split'"
      type="button"
      class="btn btn-square shrink-0"
      :class="btnSizeClass"
      :disabled="disabled || atMin"
      aria-label="Decrease"
      @click="decrement"
    >
      <Icon name="heroicons:minus" class="w-3.5 h-3.5" />
    </button>

    <!-- Input -->
    <input
      type="number"
      :value="modelValue"
      :min="min"
      :max="max"
      :step="step"
      :disabled="disabled"
      :placeholder="placeholder"
      class="input text-center tabular-nums flex-1 min-w-0"
      :class="[inputSizeClass, layout === 'split' ? 'rounded-none border-x-0' : '']"
      @input="onInput"
      @blur="clamp"
    />

    <!-- Split: plus on right -->
    <button
      v-if="layout === 'split'"
      type="button"
      class="btn btn-square shrink-0"
      :class="btnSizeClass"
      :disabled="disabled || atMax"
      aria-label="Increase"
      @click="increment"
    >
      <Icon name="heroicons:plus" class="w-3.5 h-3.5" />
    </button>

    <!-- Right stacked buttons -->
    <div v-if="layout === 'right'" class="join shrink-0">
      <button
        type="button"
        class="btn join-item"
        :class="btnSizeClass"
        :disabled="disabled || atMin"
        aria-label="Decrease"
        @click="decrement"
      >
        <Icon name="heroicons:minus" class="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        class="btn join-item"
        :class="btnSizeClass"
        :disabled="disabled || atMax"
        aria-label="Increase"
        @click="increment"
      >
        <Icon name="heroicons:plus" class="w-3.5 h-3.5" />
      </button>
    </div>
  </div>
</template>

<script setup>
/**
 * AppNumberInput — number field with +/- buttons.
 *
 * Props:
 *   layout: "split" (default) → [-] input [+]
 *           "left"            → [-][+] input
 *           "right"           → input [-][+]
 *   size: "xs" | "sm" | "md" | "lg"
 */
const props = defineProps({
  modelValue: { type: Number, default: 0 },
  min: { type: Number, default: -Infinity },
  max: { type: Number, default: Infinity },
  step: { type: Number, default: 1 },
  disabled: { type: Boolean, default: false },
  placeholder: { type: String, default: '0' },
  size: { type: String, default: 'md' },
  layout: { type: String, default: 'split' },
})

const emit = defineEmits(['update:modelValue'])

const wrapperClass = computed(() => {
  if (props.layout === 'split') return 'join'
  return 'gap-1'
})

const btnSizeClass = computed(() => {
  const map = { xs: 'btn-xs', sm: 'btn-sm', md: '', lg: 'btn-lg' }
  return map[props.size] || ''
})

const inputSizeClass = computed(() => {
  const map = { xs: 'input-xs', sm: 'input-sm', md: '', lg: 'input-lg' }
  return map[props.size] || ''
})

const atMin = computed(() => props.modelValue <= props.min)
const atMax = computed(() => props.modelValue >= props.max)

function increment() {
  const next = Math.min(props.max, props.modelValue + props.step)
  emit('update:modelValue', next)
}

function decrement() {
  const next = Math.max(props.min, props.modelValue - props.step)
  emit('update:modelValue', next)
}

function onInput(e) {
  const val = Number(e.target.value)
  if (!isNaN(val)) emit('update:modelValue', val)
}

function clamp() {
  let val = props.modelValue
  if (val < props.min) val = props.min
  if (val > props.max) val = props.max
  if (val !== props.modelValue) emit('update:modelValue', val)
}
</script>
