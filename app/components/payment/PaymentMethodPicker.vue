<template>
  <div class="form-control">
    <label class="label">
      <span class="label-text font-medium">{{ $t('payment.selectMethod') }}</span>
    </label>

    <div class="flex flex-col gap-2">
      <label
        v-for="method in availableMethods"
        :key="method.value"
        class="label cursor-pointer justify-start gap-3 p-3 rounded-lg border border-base-300 hover:bg-base-200 transition-colors"
        :class="{ 'border-primary bg-primary/5': modelValue === method.value }"
      >
        <input
          type="radio"
          class="radio radio-primary radio-sm"
          :value="method.value"
          :checked="modelValue === method.value"
          @change="emit('update:modelValue', method.value)"
        />
        <div>
          <div class="font-medium text-sm">{{ method.label }}</div>
          <div class="text-xs text-base-content/60">{{ method.description }}</div>
        </div>
      </label>
    </div>
  </div>
</template>

<script setup>
/**
 * PaymentMethodPicker — radio group for selecting payment method.
 * Merged from 2 old components. Supports 3 options: online, invoiced, cash.
 *
 * Validates: Requirements 14.10
 */
const props = defineProps({
  /** Currently selected method value */
  modelValue: { type: String, default: '' },
  /** Available methods array — if not provided, defaults to all 3 */
  methods: { type: Array, default: null },
})

const emit = defineEmits(['update:modelValue'])

const { t } = useI18n()

const defaultMethods = computed(() => [
  {
    value: 'online',
    label: t('payment.methodOnline'),
    description: t('payment.methodOnlineDesc'),
  },
  {
    value: 'invoiced',
    label: t('payment.methodInvoiced'),
    description: t('payment.methodInvoicedDesc'),
  },
  {
    value: 'cash',
    label: t('payment.methodCash'),
    description: t('payment.methodCashDesc'),
  },
])

const availableMethods = computed(() => props.methods || defaultMethods.value)
</script>
