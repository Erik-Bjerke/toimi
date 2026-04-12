<template>
  <div class="space-y-4">
    <!-- Filters -->
    <div class="card bg-base-200">
      <div class="card-body">
        <h2 class="card-title text-sm">Filters</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="form-control">
            <label class="label"><span class="label-text">Action</span></label>
            <input
              v-model="filters.action"
              type="text"
              class="input input-bordered input-sm"
              placeholder="e.g. company.suspend"
            />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">Target Type</span></label>
            <input
              v-model="filters.target_type"
              type="text"
              class="input input-bordered input-sm"
              placeholder="e.g. company"
            />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">From</span></label>
            <input
              v-model="filters.from"
              type="date"
              class="input input-bordered input-sm"
            />
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text">To</span></label>
            <input
              v-model="filters.to"
              type="date"
              class="input input-bordered input-sm"
            />
          </div>
        </div>
        <div class="flex justify-end mt-2">
          <button class="btn btn-primary btn-sm" @click="applyFilters">Search</button>
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <!-- Table -->
    <div v-else class="overflow-x-auto">
      <table class="table table-sm">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Actor</th>
            <th>Action</th>
            <th>Target Type</th>
            <th>Target ID</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!entries.length">
            <td colspan="6" class="text-center text-base-content/60">No audit entries found.</td>
          </tr>
          <tr v-for="entry in entries" :key="entry.id">
            <td class="whitespace-nowrap">{{ formatTimestamp(entry.created_at) }}</td>
            <td>{{ entry.actor_name || entry.actor_id }}</td>
            <td><span class="badge badge-ghost badge-sm">{{ entry.action }}</span></td>
            <td>{{ entry.target_type }}</td>
            <td class="font-mono text-xs">{{ entry.target_id || '—' }}</td>
            <td>
              <button
                v-if="entry.details"
                class="btn btn-ghost btn-xs"
                @click="toggleDetails(entry.id)"
              >
                {{ expandedIds.has(entry.id) ? 'Hide' : 'Show' }}
              </button>
              <span v-else class="text-base-content/40">—</span>
              <pre
                v-if="entry.details && expandedIds.has(entry.id)"
                class="mt-1 text-xs bg-base-300 p-2 rounded max-w-md overflow-auto"
              >{{ JSON.stringify(entry.details, null, 2) }}</pre>
              <span
                v-else-if="entry.details && !expandedIds.has(entry.id)"
                class="text-xs text-base-content/60 ml-1"
              >{{ truncateJson(entry.details) }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Pagination -->
    <div v-if="totalPages > 1" class="flex justify-center gap-2 mt-4">
      <button
        class="btn btn-sm"
        :disabled="currentPage <= 1"
        @click="goToPage(currentPage - 1)"
      >
        «
      </button>
      <span class="btn btn-sm btn-ghost no-animation">
        Page {{ currentPage }} of {{ totalPages }}
      </span>
      <button
        class="btn btn-sm"
        :disabled="currentPage >= totalPages"
        @click="goToPage(currentPage + 1)"
      >
        »
      </button>
    </div>
  </div>
</template>

<script setup>
/**
 * Audit log viewer component.
 * Displays a filterable, paginated table of audit log entries.
 *
 * Validates: Requirement 30.8
 */
const props = defineProps({
  /** @type {Object[]} */
  entries: { type: Array, default: () => [] },
  /** @type {number} */
  total: { type: Number, default: 0 },
  /** @type {boolean} */
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['search'])

const PAGE_SIZE = 50

const filters = reactive({
  action: '',
  target_type: '',
  from: '',
  to: '',
})

const currentPage = ref(1)
const expandedIds = ref(new Set())

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / PAGE_SIZE)))

function applyFilters() {
  currentPage.value = 1
  emitSearch()
}

function goToPage(page) {
  currentPage.value = page
  emitSearch()
}

function emitSearch() {
  /** @type {Object} */
  const params = {
    limit: PAGE_SIZE,
    offset: (currentPage.value - 1) * PAGE_SIZE,
  }
  if (filters.action) params.action = filters.action
  if (filters.target_type) params.target_type = filters.target_type
  if (filters.from) params.from = filters.from
  if (filters.to) params.to = filters.to
  emit('search', params)
}

/**
 * Toggle expanded details for an entry.
 * @param {string|number} id
 */
function toggleDetails(id) {
  const next = new Set(expandedIds.value)
  if (next.has(id)) {
    next.delete(id)
  } else {
    next.add(id)
  }
  expandedIds.value = next
}

/**
 * Format an ISO timestamp for display.
 * @param {string} ts
 * @returns {string}
 */
function formatTimestamp(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleString()
}

/**
 * Truncate a JSON object to a short preview string.
 * @param {Object} obj
 * @returns {string}
 */
function truncateJson(obj) {
  const str = JSON.stringify(obj)
  return str.length > 60 ? str.slice(0, 60) + '…' : str
}
</script>
