<template>
  <div class="space-y-6">
    <!-- Parameters card -->
    <div class="card bg-base-100 shadow-sm border border-base-300">
      <div class="card-body space-y-4">
        <h2 class="card-title text-lg">{{ $t('report.generateReport') }}</h2>

        <form @submit.prevent="handleSubmit">
          <!-- Report type -->
          <div class="form-control">
            <label class="label">
              <span class="label-text">{{ $t('report.reportType') }}</span>
            </label>
            <select v-model="form.reportType" class="select select-bordered w-full">
              <option value="" disabled>{{ $t('report.selectType') }}</option>
              <option value="booking_volumes">{{ $t('report.bookingVolumes') }}</option>
              <option value="revenue">{{ $t('report.revenue') }}</option>
              <option value="service_utilization">{{ $t('report.serviceUtilization') }}</option>
            </select>
          </div>

          <!-- Date range -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
            <div class="form-control">
              <label class="label">
                <span class="label-text">{{ $t('report.startDate') }}</span>
              </label>
              <input
                v-model="form.startDate"
                type="date"
                class="input input-bordered w-full"
              />
            </div>
            <div class="form-control">
              <label class="label">
                <span class="label-text">{{ $t('report.endDate') }}</span>
              </label>
              <input
                v-model="form.endDate"
                type="date"
                class="input input-bordered w-full"
              />
            </div>
          </div>

          <!-- Optional filters -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
            <div class="form-control">
              <label class="label">
                <span class="label-text">{{ $t('report.serviceFilter') }}</span>
              </label>
              <select v-model="form.serviceId" class="select select-bordered w-full">
                <option value="">{{ $t('report.allServices') }}</option>
                <option v-for="s in services" :key="s.id" :value="s.id">{{ s.name }}</option>
              </select>
            </div>
            <div v-if="form.reportType !== 'revenue'" class="form-control">
              <label class="label">
                <span class="label-text">{{ $t('report.staffFilter') }}</span>
              </label>
              <select v-model="form.staffId" class="select select-bordered w-full">
                <option value="">{{ $t('report.allStaff') }}</option>
                <option v-for="m in staff" :key="m.id" :value="m.user_id">{{ m.user_name }}</option>
              </select>
            </div>
          </div>

          <!-- Validation error -->
          <div v-if="error" class="alert alert-error mt-4">
            <span>{{ error }}</span>
          </div>

          <!-- Submit -->
          <div class="flex justify-end mt-6">
            <button
              type="submit"
              class="btn btn-primary"
              :class="{ loading: loading }"
              :disabled="loading || !isValid"
            >
              {{ $t('report.generate') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Results -->
    <div v-if="report" class="card bg-base-100 shadow-sm border border-base-300">
      <div class="card-body">
        <h3 class="card-title text-base">
          {{ reportTypeLabel }} — {{ report.startDate }} {{ $t('report.to') }} {{ report.endDate }}
        </h3>

        <!-- Booking volumes results -->
        <template v-if="report.reportType === 'booking_volumes'">
          <div class="stats stats-vertical sm:stats-horizontal shadow mt-4">
            <div class="stat">
              <div class="stat-title">{{ $t('report.total') }}</div>
              <div class="stat-value text-primary">{{ report.summary.total }}</div>
            </div>
            <div class="stat">
              <div class="stat-title">{{ $t('report.completed') }}</div>
              <div class="stat-value text-success">{{ report.summary.completed }}</div>
            </div>
            <div class="stat">
              <div class="stat-title">{{ $t('report.cancelled') }}</div>
              <div class="stat-value text-error">{{ report.summary.cancelled }}</div>
            </div>
            <div class="stat">
              <div class="stat-title">{{ $t('report.scheduled') }}</div>
              <div class="stat-value text-info">{{ report.summary.scheduled }}</div>
            </div>
          </div>
          <div v-if="report.rows.length" class="overflow-x-auto mt-4">
            <table class="table table-sm">
              <thead>
                <tr>
                  <th>{{ $t('report.date') }}</th>
                  <th>{{ $t('report.status') }}</th>
                  <th>{{ $t('report.count') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, i) in report.rows" :key="i">
                  <td>{{ row.date }}</td>
                  <td><span class="badge badge-sm" :class="statusBadge(row.status)">{{ row.status }}</span></td>
                  <td>{{ row.count }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <!-- Revenue results -->
        <template v-if="report.reportType === 'revenue'">
          <div class="stats stats-vertical sm:stats-horizontal shadow mt-4">
            <div class="stat">
              <div class="stat-title">{{ $t('report.sessionRevenue') }}</div>
              <div class="stat-value text-primary">{{ formatCents(report.sessions.summary.total_cents) }}</div>
              <div class="stat-desc">{{ report.sessions.summary.session_count }} {{ $t('report.sessions') }}</div>
            </div>
            <div class="stat">
              <div class="stat-title">{{ $t('report.invoiceRevenue') }}</div>
              <div class="stat-value text-secondary">{{ formatCents(report.invoices.summary.total_cents) }}</div>
              <div class="stat-desc">{{ report.invoices.summary.invoice_count }} {{ $t('report.invoicesLabel') }}</div>
            </div>
          </div>
          <div v-if="report.sessions.rows.length" class="overflow-x-auto mt-4">
            <table class="table table-sm">
              <thead>
                <tr>
                  <th>{{ $t('report.date') }}</th>
                  <th>{{ $t('report.service') }}</th>
                  <th>{{ $t('report.sessions') }}</th>
                  <th>{{ $t('report.total') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, i) in report.sessions.rows" :key="i">
                  <td>{{ row.date }}</td>
                  <td>{{ row.service_name }}</td>
                  <td>{{ row.session_count }}</td>
                  <td>{{ formatCents(row.total_cents) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <!-- Service utilization results -->
        <template v-if="report.reportType === 'service_utilization'">
          <div v-if="report.rows.length" class="overflow-x-auto mt-4">
            <table class="table table-sm">
              <thead>
                <tr>
                  <th>{{ $t('report.service') }}</th>
                  <th>{{ $t('report.total') }}</th>
                  <th>{{ $t('report.completed') }}</th>
                  <th>{{ $t('report.cancelled') }}</th>
                  <th>{{ $t('report.scheduled') }}</th>
                  <th>{{ $t('report.activeDays') }}</th>
                  <th>{{ $t('report.avgPerDay') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in report.rows" :key="row.service_id">
                  <td>{{ row.service_name }}</td>
                  <td>{{ row.total_sessions }}</td>
                  <td>{{ row.completed }}</td>
                  <td>{{ row.cancelled }}</td>
                  <td>{{ row.scheduled }}</td>
                  <td>{{ row.active_days }}</td>
                  <td>{{ row.avg_sessions_per_day ?? '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="text-base-content/60 mt-4">{{ $t('report.noData') }}</p>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * ReportForm — report parameters form with results display.
 * Uses useReports composable for API calls.
 */
const { t } = useI18n()
const { report, loading, error, generateReport, clearReport } = useReports()
const { services, fetchServices } = useServices()
const { staff, fetchStaff } = useStaff()

const form = reactive({
  reportType: '',
  startDate: '',
  endDate: '',
  serviceId: '',
  staffId: '',
})

const isValid = computed(() => {
  return form.reportType && form.startDate && form.endDate && form.startDate <= form.endDate
})

const reportTypeLabel = computed(() => {
  const labels = {
    booking_volumes: t('report.bookingVolumes'),
    revenue: t('report.revenue'),
    service_utilization: t('report.serviceUtilization'),
  }
  return labels[report.value?.reportType] || ''
})

function statusBadge(status) {
  const map = {
    completed: 'badge-success',
    cancelled: 'badge-error',
    scheduled: 'badge-info',
    paid: 'badge-success',
  }
  return map[status] || 'badge-ghost'
}

function formatCents(cents) {
  if (cents == null) return '—'
  return (Number(cents) / 100).toFixed(2)
}

async function handleSubmit() {
  const params = {
    reportType: form.reportType,
    startDate: form.startDate,
    endDate: form.endDate,
  }
  if (form.serviceId) params.serviceId = form.serviceId
  if (form.staffId) params.staffId = form.staffId

  try {
    await generateReport(params)
  } catch {
    // error is already set in composable
  }
}

// Load services and staff for filter dropdowns
onMounted(async () => {
  try { await fetchServices() } catch {}
  try { await fetchStaff() } catch {}
})

// Clear report when type changes
watch(() => form.reportType, () => {
  clearReport()
})
</script>
