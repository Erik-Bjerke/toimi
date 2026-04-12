<template>
  <div class="card card-bordered bg-base-100 shadow-sm">
    <div class="card-body p-4 flex-row items-center gap-4">
      <!-- Card brand icon -->
      <div class="text-2xl">
        <Icon :name="brandIcon" class="w-8 h-8" />
      </div>

      <!-- Card info -->
      <div class="flex-1 min-w-0">
        <div class="font-medium">{{ brandLabel }}</div>
        <div class="text-sm text-base-content/70 font-mono">
          •••• •••• •••• {{ card.last4 }}
        </div>
        <div class="text-xs text-base-content/50">
          {{ $t('payment.expires') }} {{ String(card.expMonth).padStart(2, '0') }}/{{ card.expYear }}
        </div>
      </div>

      <!-- Remove button -->
      <button
        class="btn btn-ghost btn-sm btn-square text-error"
        :title="$t('payment.removeCard')"
        @click="confirmRemove"
      >
        <Icon name="lucide:trash-2" class="w-4 h-4" />
      </button>
    </div>

    <!-- Confirmation -->
    <div v-if="showConfirm" class="px-4 pb-4">
      <div class="alert alert-warning text-sm">
        <span>{{ $t('payment.removeConfirm') }}</span>
        <div class="flex gap-2">
          <button class="btn btn-ghost btn-xs" @click="showConfirm = false">
            {{ $t('common.cancel') }}
          </button>
          <button class="btn btn-error btn-xs" @click="handleRemove">
            {{ $t('common.confirm') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * PaymentCardPreview — displays saved card info with brand icon, masked number, expiry.
 * Remove button with confirmation dialog.
 *
 * Validates: Requirements 25.5, 25.6
 */
const props = defineProps({
  /** @type {{ brand: string, last4: string, expMonth: number, expYear: number }} */
  card: { type: Object, required: true },
})

const emit = defineEmits(['remove'])

const showConfirm = ref(false)

const BRAND_ICONS = {
  visa: 'lucide:credit-card',
  mastercard: 'lucide:credit-card',
  amex: 'lucide:credit-card',
  discover: 'lucide:credit-card',
  default: 'lucide:credit-card',
}

const brandIcon = computed(() => BRAND_ICONS[props.card.brand?.toLowerCase()] || BRAND_ICONS.default)
const brandLabel = computed(() => {
  const brand = props.card.brand || ''
  return brand.charAt(0).toUpperCase() + brand.slice(1)
})

function confirmRemove() {
  showConfirm.value = true
}

function handleRemove() {
  showConfirm.value = false
  emit('remove')
}
</script>
