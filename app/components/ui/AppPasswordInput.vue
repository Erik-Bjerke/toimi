<template>
  <label class="input w-full flex items-center gap-2" :class="[sizeClass, errorClass]">
    <input
      :type="visible ? 'text' : 'password'"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :autocomplete="autocomplete"
      class="grow"
      v-bind="$attrs"
      @input="emit('update:modelValue', $event.target.value)"
    />
    <button
      type="button"
      class="btn btn-ghost btn-xs btn-circle shrink-0"
      :aria-label="visible ? 'Hide password' : 'Show password'"
      tabindex="-1"
      @click="visible = !visible"
    >
      <Icon :name="visible ? 'heroicons:eye-slash' : 'heroicons:eye'" class="w-4 h-4 text-base-content/40" />
    </button>
  </label>

</template>

<script setup>
/**
 * AppPasswordInput — password field with show/hide toggle.
 * Uses DaisyUI input styling with an eye icon button.
 */
defineOptions({ inheritAttrs: false })

const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: 'Password' },
  disabled: { type: Boolean, default: false },
  autocomplete: { type: String, default: 'current-password' },
  size: { type: String, default: 'md' },
  error: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue'])

const visible = ref(false)

const sizeClass = computed(() => {
  const map = { xs: 'input-xs', sm: 'input-sm', md: '', lg: 'input-lg' }
  return map[props.size] || ''
})

const errorClass = computed(() => props.error ? 'input-error' : '')
</script>
