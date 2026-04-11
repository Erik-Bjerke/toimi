<template>
  <div class="space-y-1">
    <!-- Toolbar -->
    <div class="join">
      <button
        type="button"
        class="btn btn-sm join-item"
        :class="{ 'btn-active': false }"
        :disabled="disabled"
        @click="exec('bold')"
      >
        <span class="font-bold">B</span>
      </button>
      <button
        type="button"
        class="btn btn-sm join-item"
        :disabled="disabled"
        @click="exec('italic')"
      >
        <span class="italic">I</span>
      </button>
      <button
        type="button"
        class="btn btn-sm join-item"
        :disabled="disabled"
        @click="exec('underline')"
      >
        <span class="underline">U</span>
      </button>
      <button
        type="button"
        class="btn btn-sm join-item"
        :disabled="disabled"
        @click="exec('insertOrderedList')"
      >
        OL
      </button>
      <button
        type="button"
        class="btn btn-sm join-item"
        :disabled="disabled"
        @click="exec('insertUnorderedList')"
      >
        UL
      </button>
    </div>

    <!-- Editable area -->
    <div
      ref="editorRef"
      contenteditable
      class="textarea textarea-bordered w-full min-h-[120px] overflow-auto focus:outline-none"
      :class="{ 'opacity-50 pointer-events-none': disabled }"
      :data-placeholder="placeholder"
      @input="handleInput"
    />
  </div>
</template>

<script setup>
/**
 * RichTextEditor — simple contenteditable-based rich text editor.
 * Provides basic formatting toolbar (bold, italic, underline, lists).
 */
const props = defineProps({
  /** HTML content */
  modelValue: {
    type: String,
    default: '',
  },
  /** Placeholder text */
  placeholder: {
    type: String,
    default: '',
  },
  /** Disabled state */
  disabled: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue'])

const editorRef = ref(null)

onMounted(() => {
  if (editorRef.value && props.modelValue) {
    editorRef.value.innerHTML = props.modelValue
  }
})

watch(() => props.modelValue, (val) => {
  if (editorRef.value && editorRef.value.innerHTML !== val) {
    editorRef.value.innerHTML = val || ''
  }
})

function exec(command) {
  document.execCommand(command, false, null)
  editorRef.value?.focus()
}

function handleInput() {
  emit('update:modelValue', editorRef.value?.innerHTML || '')
}
</script>
