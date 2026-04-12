<template>
  <div class="space-y-6">
    <!-- Orphan Cleanup -->
    <div class="card bg-base-200">
      <div class="card-body">
        <h2 class="card-title">Orphan Cleanup</h2>
        <p class="text-sm text-base-content/60 mb-4">
          Remove orphan memberships, resources, and subscriptions that are no longer linked to valid parent records.
        </p>

        <div class="flex items-center gap-4">
          <button
            class="btn btn-warning"
            :disabled="orphanLoading"
            @click="runOrphanCleanup"
          >
            <span v-if="orphanLoading" class="loading loading-spinner loading-sm" />
            Run Orphan Cleanup
          </button>
        </div>

        <div v-if="orphanResult" class="alert alert-info mt-4">
          <div>
            <p class="font-semibold mb-2">Cleanup Results</p>
            <div class="flex flex-wrap gap-2">
              <span class="badge badge-outline">Orphan Memberships: {{ orphanResult.orphanMemberships }}</span>
              <span class="badge badge-outline">Orphan Resources: {{ orphanResult.orphanResources }}</span>
              <span class="badge badge-outline">Orphan Subscriptions: {{ orphanResult.orphanSubscriptions }}</span>
            </div>
          </div>
        </div>

        <div v-if="orphanError" class="alert alert-error mt-4">
          <span>{{ orphanError }}</span>
        </div>
      </div>
    </div>

    <!-- Integrity Check -->
    <div class="card bg-base-200">
      <div class="card-body">
        <h2 class="card-title">Integrity Check</h2>
        <p class="text-sm text-base-content/60 mb-4">
          Check for data integrity issues: users without memberships, companies without admins, and mismatched subscriptions.
        </p>

        <div class="flex items-center gap-4">
          <button
            class="btn btn-primary"
            :disabled="integrityLoading"
            @click="runIntegrityCheck"
          >
            <span v-if="integrityLoading" class="loading loading-spinner loading-sm" />
            Run Integrity Check
          </button>
        </div>

        <div v-if="integrityResult" class="alert alert-info mt-4">
          <div>
            <p class="font-semibold mb-2">Integrity Check Results</p>
            <div class="flex flex-wrap gap-2">
              <span class="badge badge-outline">Users Without Membership: {{ integrityResult.usersWithoutMembership }}</span>
              <span class="badge badge-outline">Companies Without Admin: {{ integrityResult.companiesWithoutAdmin }}</span>
              <span class="badge badge-outline">Mismatched Subscriptions: {{ integrityResult.mismatchedSubscriptions }}</span>
            </div>
          </div>
        </div>

        <div v-if="integrityError" class="alert alert-error mt-4">
          <span>{{ integrityError }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Data maintenance panel component.
 * Provides orphan cleanup and integrity check operations.
 *
 * Validates: Requirement 30.5
 */
const props = defineProps({
  /** @type {(operation: string) => Promise<Object>} */
  runMaintenance: { type: Function, required: true },
})

const orphanLoading = ref(false)
const orphanResult = ref(null)
const orphanError = ref(null)

const integrityLoading = ref(false)
const integrityResult = ref(null)
const integrityError = ref(null)

async function runOrphanCleanup() {
  orphanLoading.value = true
  orphanResult.value = null
  orphanError.value = null
  try {
    const data = await props.runMaintenance('orphan_cleanup')
    orphanResult.value = data.result
  } catch (err) {
    orphanError.value = err?.data?.message || err.message || 'Operation failed'
  } finally {
    orphanLoading.value = false
  }
}

async function runIntegrityCheck() {
  integrityLoading.value = true
  integrityResult.value = null
  integrityError.value = null
  try {
    const data = await props.runMaintenance('integrity_check')
    integrityResult.value = data.result
  } catch (err) {
    integrityError.value = err?.data?.message || err.message || 'Operation failed'
  } finally {
    integrityLoading.value = false
  }
}
</script>
