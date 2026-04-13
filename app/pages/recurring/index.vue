<template>
  <div class="p-4 max-w-5xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-bold tracking-tight">{{ $t('recurring.recurringBookings') }}</h1>
      <button
        v-if="canCreate && recurringEnabled"
        class="btn btn-primary btn-sm gap-1"
        @click="showCreateForm = !showCreateForm"
      >
        <Icon name="heroicons:plus" class="w-4 h-4" />
        {{ $t('recurring.createMandate') }}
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
      <div class="flex flex-col sm:flex-row gap-2">
        <select
          v-model="enabledFilter"
          class="select select-sm w-full sm:w-48"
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
      <div v-else-if="!mandates.length" class="card bg-base-100 shadow-sm">
        <div class="card-body items-center text-center py-16">
          <div class="w-12 h-12 rounded-full bg-base-200 flex items-center justify-center mb-2">
            <Icon name="heroicons:arrow-path" class="w-6 h-6 text-base-content/30" />
          </div>
          <p class="text-base-content/50 text-sm">{{ $t('common.noResults') }}</p>
        </div>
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
const toast = useToast()

const canView = computed(() => canAccess(PERMISSIONS.RECURRING.VIEW))
const canCreate = computed(() => canAccess(PERMISSIONS.RECURRING.CREATE))
const canEdit = computed(() => canAccess(PERMISSIONS.RECURRING.EDIT))
const canStop = computed(() => canAccess(PERMISSIONS.RECURRING.DELETE))

const recurringEnabled = computed(() => company.value?.recurring_bookings_enabled !== false)

const enabledFilter = ref('')
const showCreateForm = ref(false)

// Refetch data when company changes
useCompanyReactive(() => {
  if (canView.value) {
    loadMandates()
  }
})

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
    toast.success('Recurring booking stopped')
  } catch (err) {
    toast.error(err?.data?.message || 'Failed to stop recurring booking')
  }
}

async function handleCreate(data) {
  try {
    await createMandate(data)
    showCreateForm.value = false
    await loadMandates()
    toast.success('Recurring booking created')
  } catch (err) {
    toast.error(err?.data?.message || 'Failed to create recurring booking')
  }
}
</script>
