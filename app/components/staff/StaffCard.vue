<template>
  <div class="card card-bordered bg-base-100 shadow-sm hover:shadow-md transition-shadow">
    <div class="card-body p-4 flex-row items-center gap-4">
      <!-- Avatar -->
      <div class="avatar" :class="{ placeholder: !staffPhoto }">
        <div class="w-12 h-12 rounded-full bg-base-300 text-base-content flex items-center justify-center">
          <img
            v-if="staffPhoto"
            :src="staffPhoto"
            :alt="displayName"
            class="rounded-full object-cover"
          />
          <span v-else class="text-lg font-bold">{{ initials }}</span>
        </div>
      </div>

      <!-- Info -->
      <div class="flex-1 min-w-0">
        <div class="font-medium truncate">{{ displayName }}</div>
        <div v-if="displayPhone" class="text-sm text-base-content/60">{{ displayPhone }}</div>
        <div v-if="displayEmail" class="text-sm text-base-content/60 truncate">{{ displayEmail }}</div>
      </div>

      <!-- Badges -->
      <div class="flex flex-col gap-1 items-end">
        <span class="badge badge-sm badge-primary">{{ member.role || 'staff' }}</span>
        <span v-if="permissionsCount > 0" class="badge badge-sm badge-outline">
          {{ permissionsCount }} permission{{ permissionsCount !== 1 ? 's' : '' }}
        </span>
        <span v-if="!isEnabled" class="badge badge-sm badge-error">Disabled</span>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * StaffCard — reusable DaisyUI card showing staff name, phone, email,
 * photo/initials, role badge, and permissions count badge.
 * Validates: Requirements 7.1
 */
const props = defineProps({
  member: { type: Object, required: true },
})

const displayName = computed(() => props.member.user_name || props.member.name || 'Unknown')
const displayPhone = computed(() => props.member.user_phone || props.member.phone || '')
const displayEmail = computed(() => props.member.user_email || props.member.email || '')
const staffPhoto = computed(() => props.member.user_photo || props.member.photo || '')
const isEnabled = computed(() => props.member.enabled !== false)
const permissionsCount = computed(() => (props.member.permissions || []).length)

const initials = computed(() => {
  const name = displayName.value
  if (!name) return '?'
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
})
</script>
