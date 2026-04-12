<template>
  <div
    class="card card-bordered bg-base-100 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
    @click="emit('select', mandate)"
  >
    <div class="card-body p-4 space-y-2">
      <div class="flex items-center justify-between">
        <span class="badge badge-sm" :class="mandate.enabled ? 'badge-success' : 'badge-ghost'">
          {{ mandate.enabled ? $t('recurring.enabled') : $t('recurring.disabled') }}
        </span>
        <span class="text-xs text-base-content/50">
          {{ scheduleSummary }}
        </span>
      </div>

      <div class="font-medium truncate">
        {{ mandate.service_name || mandate.service_id }}
      </div>

      <div class="text-sm text-base-content/60">
        {{ mandate.user_name || mandate.user_id }}
      </div>

      <div class="flex flex-wrap gap-2 text-xs text-base-content/50">
        <span>{{ $t('recurring.startDate') }}: {{ formatDate(mandate.start_date) }}</span>
        <span v-if="mandate.end_date">{{ $t('recurring.endDate') }}: {{ formatDate(mandate.end_date) }}</span>
      </div>

      <div class="text-xs text-base-content/50">
        {{ $t('recurring.paymentTiming') }}: {{ $t(`recurring.${mandate.payment_timing || 'advance'}`) }}
        · {{ $t('recurring.paymentInterval') }}: {{ $t(`recurring.${mandate.payment_interval || 'monthly'}`) }}
      </div>

      <!-- Actions -->
      <div class="card-actions justify-end pt-2" @click.stop>
        <NuxtLink
          v-if="canEdit"
          :to="`/recurring/${mandate.id}`"
          class="btn btn-ghost btn-xs"
        >
          {{ $t('common.edit') }}
        </NuxtLink>
        <button
          v-if="canStop && mandate.enabled"
          type="button"
          class="btn btn-error btn-outline btn-xs"
          @click="handleStop"
        >
          {{ $t('recurring.stop') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * MandateCard — displays mandate summary in a DaisyUI card.
 * Props: mandate object, canEdit, canStop booleans.
 * Emits: select, stop.
 */
const props = defineProps({
  mandate: { type: Object, required: true },
  canEdit: { type: Boolean, default: false },
  canStop: { type: Boolean, default: false },
})

const emit = defineEmits(['select', 'stop'])

const { t } = useI18n()

const scheduleSummary = computed(() => {
  const type = props.mandate.schedule_type
  if (type === 'weekly') return t('recurring.weekly')
  if (type === 'monthly_by_day') return t('recurring.monthlyByDay')
  if (type === 'monthly_by_weekday') return t('recurring.monthlyByWeekday')
  if (type === 'end_of_month') return t('recurring.endOfMonth')
  return type || ''
})

function handleStop() {
  if (!confirm(t('recurring.stopConfirm'))) return
  emit('stop', props.mandate.id)
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString()
}
</script>
