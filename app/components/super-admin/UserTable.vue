<template>
  <div class="overflow-x-auto">
    <table class="table table-zebra w-full">
      <thead>
        <tr>
          <th>Name</th>
          <th>Phone</th>
          <th>Email</th>
          <th>Memberships</th>
          <th>Super Admin</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        <!-- Loading skeleton rows -->
        <template v-if="loading">
          <tr v-for="i in 5" :key="`skeleton-${i}`">
            <td v-for="j in 6" :key="j">
              <div class="h-4 bg-base-300 rounded animate-pulse w-20" />
            </td>
          </tr>
        </template>

        <template v-else-if="users.length">
          <tr
            v-for="user in users"
            :key="user.id"
            class="hover cursor-pointer"
            @click="navigateTo(`/super-admin/users/${user.id}`)"
          >
            <td class="font-medium">{{ user.name || '—' }}</td>
            <td>{{ user.phone || '—' }}</td>
            <td>{{ user.email || '—' }}</td>
            <td>{{ user.membership_count ?? 0 }}</td>
            <td>
              <span v-if="user.is_super_admin" class="badge badge-sm badge-primary">Super Admin</span>
            </td>
            <td>
              <button class="btn btn-ghost btn-xs" @click.stop="navigateTo(`/super-admin/users/${user.id}`)">
                View
              </button>
            </td>
          </tr>
        </template>

        <tr v-else>
          <td colspan="6" class="text-center text-base-content/60 py-8">No users found</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
/**
 * User table component for the super admin dashboard.
 * Displays a paginated, searchable list of users across all companies.
 *
 * Validates: Requirement 30.4
 */
defineProps({
  /** @type {Array<Object>} */
  users: {
    type: Array,
    default: () => [],
  },
  /** @type {number} */
  total: {
    type: Number,
    default: 0,
  },
  /** @type {boolean} */
  loading: {
    type: Boolean,
    default: false,
  },
})

defineEmits(['search', 'page-change'])
</script>
