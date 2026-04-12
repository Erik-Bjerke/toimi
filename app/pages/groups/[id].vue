<template>
  <div class="p-4 max-w-4xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <NuxtLink to="/clients" class="text-sm text-base-content/60 hover:underline">← Clients</NuxtLink>
        <h1 class="text-2xl font-bold mt-1">
          <span v-if="group" class="flex items-center gap-2">
            <span class="w-4 h-4 rounded-full inline-block" :style="{ backgroundColor: group.color || '#94a3b8' }" />
            {{ group.name }}
          </span>
          <span v-else>Group</span>
        </h1>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex justify-center py-12">
      <span class="loading loading-spinner loading-lg" />
    </div>

    <template v-else>
      <!-- Members count -->
      <div v-if="members.length" class="text-sm text-base-content/60">
        {{ members.length }} member{{ members.length !== 1 ? 's' : '' }}
      </div>

      <!-- Empty state -->
      <div v-if="!members.length" class="text-center py-12 text-base-content/50">
        <p>No clients in this group yet.</p>
      </div>

      <!-- Members table -->
      <div v-else class="overflow-x-auto">
        <table class="table table-zebra w-full">
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="client in members" :key="client.id || client.membership_id" class="hover:bg-base-200">
              <td>
                <div class="flex items-center gap-3">
                  <div class="avatar placeholder">
                    <div class="w-8 h-8 rounded-full bg-base-300 text-base-content flex items-center justify-center text-xs">
                      <img v-if="client.user_photo || client.photo" :src="client.user_photo || client.photo" class="rounded-full object-cover" />
                      <span v-else>{{ clientInitials(client) }}</span>
                    </div>
                  </div>
                  <NuxtLink :to="`/clients/${client.id || client.membership_id}`" class="font-medium hover:underline">
                    {{ client.user_name || client.name }}
                  </NuxtLink>
                </div>
              </td>
              <td>{{ client.user_phone || client.phone }}</td>
              <td class="truncate max-w-[200px]">{{ client.user_email || client.email || '—' }}</td>
              <td>
                <span v-if="client.enabled === false" class="badge badge-sm badge-error">Disabled</span>
                <span v-else class="badge badge-sm badge-success">Active</span>
              </td>
              <td>
                <button type="button" class="btn btn-ghost btn-xs" @click="removeFromGroup(client)">
                  Remove
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<script setup>
/**
 * Group detail page — shows group members.
 * Validates: Requirements 22.1, 22.2
 */
definePageMeta({
  layout: 'default',
  middleware: 'auth',
})

const route = useRoute()
const { clients, loading, fetchClients, assignClientToGroup, groups, fetchGroups } = useClients()

const group = ref(null)
const members = computed(() => clients.value)

onMounted(async () => {
  loading.value = true
  try {
    await fetchGroups()
    group.value = groups.value.find((g) => g.id === route.params.id) || null
    await fetchClients({ groupId: route.params.id })
  } finally {
    loading.value = false
  }
})

async function removeFromGroup(client) {
  const clientId = client.id || client.membership_id
  if (!confirm(`Remove ${client.user_name || client.name} from this group?`)) return
  try {
    await assignClientToGroup(clientId, null)
    await fetchClients({ groupId: route.params.id })
  } catch (err) {
    console.error('Failed to remove from group:', err)
  }
}

function clientInitials(client) {
  const name = client.user_name || client.name || ''
  if (!name) return '?'
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}
</script>
