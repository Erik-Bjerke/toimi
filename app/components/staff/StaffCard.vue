<template>
  <div class="card bg-base-100 shadow-sm hover:shadow-md transition-all">
    <div class="card-body p-4 flex-row items-center gap-3.5">
      <!-- Avatar -->
      <div class="w-11 h-11 rounded-full bg-secondary/10 text-secondary flex items-center justify-center shrink-0 overflow-hidden ring-2 ring-secondary/10">
        <img
          v-if="staffPhoto"
          :src="staffPhoto"
          :alt="displayName"
          class="w-full h-full object-cover"
        />
        <span v-else class="text-sm font-bold">{{ initials }}</span>
      </div>

      <!-- Info -->
      <div class="flex-1 min-w-0">
        <div class="font-medium text-sm truncate">{{ displayName }}</div>
        <div v-if="displayPhone" class="text-xs text-base-content/50 mt-0.5">{{ displayPhone }}</div>
        <div v-if="displayEmail" class="text-xs text-base-content/50 truncate">{{ displayEmail }}</div>
      </div>

      <!-- Badges -->
      <div class="flex flex-col gap-1 items-end">
        <span class="badge badge-xs badge-soft badge-primary">{{ member.role || 'staff' }}</span>
        <span v-if="permissionsCount > 0" class="badge badge-xs badge-ghost tabular-nums">
          {{ permissionsCount }} perm{{ permissionsCount !== 1 ? 's' : '' }}
        </span>
        <span v-if="!isEnabled" class="badge badge-xs badge-soft badge-error">Disabled</span>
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
