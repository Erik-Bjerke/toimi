<template>
  <div class="p-4 max-w-5xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">{{ $t('recurring.recurringBookings') }}</h1>
      <button
        v-if="canCreate && recurringEnabled"
        class="btn btn-primary btn-sm"
        @click="showCreateForm = !showCreateForm"
      >
        + {{ $t('recurring.createMandate') }}
      </button>
    </div>

    <!-- Recurring disabled alert -->
    <div v-if="!recurringEnabled" class="alert alert-warning">
      <span>{{ $t('recurring.recurringDisabled') }}</span>
    </div>

    <!-- Forbidden -->
    <div v-if="!canView" class="alert alert-error">
      <span>{{ $t('error.forbidden') }}</span>
    </div>

    <template v-else>
      <!-- Create form -->
      <RecurringMandateForm
        v-if="showCreateForm"
        @submit="handleCreate"
        @cancel="showCreateForm = false"
      />

      <!-- Filters -->
      <div class="flex flex-col sm:flex-row gap-3">
        <select
          v-model="enabledFilter"
          class="select w-full sm:w-48"
          @change="loadMandates"
        >
          <option value="">{{ $t('recurring.allStatuses') }}</option>
          <option value="true">{{ $t('recurring.enabled') }}</option>
          <option value="false">{{ $t('recurring.disabled') }}</option>
        </select>
      </div>

      <!-- Loading -->
      <div v-if="loading" class="flex justify-center py-12">
        <span class="loading loading-spinner loading-lg" />
      </div>

      <!-- Empty state -->
      <div v-else-if="!mandates.length" class="text-center py-12 text-base-content/50">
        <p>{{ $t('common.noResults') }}</p>
      </div>

      <!-- Mandate cards -->
      <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <RecurringMandateCard
          v-for="m in mandates"
          :key="m.id"
          :mandate="m"
          :can-edit="canEdit"
          :can-stop="canStop"
          @select="navigateTo(`/recurring/${m.id}`)"
          @stop="handleStop"
        />
      </div>
    </template>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const { t } = useI18n()
const { mandates, loading, fetchMandates, stopMandate, createMandate } = useRecurring()
const { canAccess, PERMISSIONS } = usePermissions()
const { company, fetchCompany } = useCompany()

const canView = computed(() => canAccess(PERMISSIONS.RECURRING.VIEW))
const canCreate = computed(() => canAccess(PERMISSIONS.RECURRING.CREATE))
const canEdit = computed(() => canAccess(PERMISSIONS.RECURRING.EDIT))
const canStop = computed(() => canAccess(PERMISSIONS.RECURRING.DELETE))

const recurringEnabled = computed(() => company.value?.recurring_bookings_enabled !== false)

const enabledFilter = ref('')
const showCreateForm = ref(false)

onMounted(async () => {
  if (!company.value) {
    await fetchCompany()
  }
  if (canView.value) {
    await loadMandates()
  }
})

async function loadMandates() {
  const filters = {}
  if (enabledFilter.value !== '') {
    filters.enabled = enabledFilter.value === 'true'
  }
  await fetchMandates(filters)
}

async function handleStop(id) {
  try {
    await stopMandate(id)
    await loadMandates()
  } catch (err) {
    console.error('Failed to stop mandate:', err)
  }
}

async function handleCreate(data) {
  try {
    await createMandate(data)
    showCreateForm.value = false
    await loadMandates()
  } catch (err) {
    console.error('Failed to create mandate:', err)
  }
}
</script>
