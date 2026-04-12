<template>
  <div class="p-4 max-w-3xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-3">
        <NuxtLink to="/recurring" class="btn btn-ghost btn-sm">← {{ $t('common.back') }}</NuxtLink>
        <h1 class="text-2xl font-bold">{{ $t('recurring.editMandate') }}</h1>
      </div>
      <button
        v-if="canStop && currentMandate?.enabled"
        type="button"
        class="btn btn-error btn-outline btn-sm"
        @click="handleStop"
      >
        {{ $t('recurring.stop') }}
      </button>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else-if="currentMandate">
      <!-- Mandate header card -->
      <div class="card bg-base-100 shadow-sm border border-base-300">
        <div class="card-body space-y-3">
          <div class="flex flex-wrap items-center gap-3">
            <span class="badge" :class="currentMandate.enabled ? 'badge-success' : 'badge-ghost'">
              {{ currentMandate.enabled ? $t('recurring.enabled') : $t('recurring.disabled') }}
            </span>
            <span class="text-sm text-base-content/60">
              {{ $t('recurring.scheduleType') }}: {{ $t(`recurring.${scheduleTypeLabel}`) }}
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div class="text-sm text-base-content/60">{{ $t('recurring.client') }}</div>
              <div class="font-medium">{{ currentMandate.user_name || currentMandate.user_id }}</div>
            </div>
            <div>
              <div class="text-sm text-base-content/60">{{ $t('recurring.service') }}</div>
              <div class="font-medium">{{ currentMandate.service_name || currentMandate.service_id }}</div>
            </div>
            <div>
              <div class="text-sm text-base-content/60">{{ $t('recurring.startDate') }}</div>
              <div>{{ formatDate(currentMandate.start_date) }}</div>
            </div>
            <div>
              <div class="text-sm text-base-content/60">{{ $t('recurring.endDate') }}</div>
              <div>{{ currentMandate.end_date ? formatDate(currentMandate.end_date) : '—' }}</div>
            </div>
            <div>
              <div class="text-sm text-base-content/60">{{ $t('recurring.paymentTiming') }}</div>
              <div>{{ $t(`recurring.${currentMandate.payment_timing || 'advance'}`) }}</div>
            </div>
            <div>
              <div class="text-sm text-base-content/60">{{ $t('recurring.leadTimeMonths') }}</div>
              <div>{{ currentMandate.lead_time_months ?? 3 }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Edit form -->
      <RecurringMandateForm
        v-if="canEdit"
        :mandate="currentMandate"
        @submit="handleUpdate"
        @cancel="navigateTo('/recurring')"
      />
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const route = useRoute()
const { t } = useI18n()
const { currentMandate, loading, fetchMandate, updateMandate, stopMandate } = useRecurring()
const { canAccess, PERMISSIONS } = usePermissions()

const canEdit = computed(() => canAccess(PERMISSIONS.RECURRING.EDIT))
const canStop = computed(() => canAccess(PERMISSIONS.RECURRING.DELETE))

const scheduleTypeLabel = computed(() => {
  const map = {
    weekly: 'weekly',
    monthly_by_day: 'monthlyByDay',
    monthly_by_weekday: 'monthlyByWeekday',
    end_of_month: 'endOfMonth',
  }
  return map[currentMandate.value?.schedule_type] || currentMandate.value?.schedule_type || ''
})

onMounted(() => {
  fetchMandate(route.params.id)
})

async function handleUpdate(data) {
  const reschedule = data.reschedule === true
  const payload = { ...data }
  delete payload.reschedule
  await updateMandate(route.params.id, payload, reschedule)
}

async function handleStop() {
  if (!confirm(t('recurring.stopConfirm'))) return
  try {
    await stopMandate(route.params.id)
  } catch (err) {
    console.error('Failed to stop mandate:', err)
  }
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString()
}
</script>
