<template>
  <div class="card card-bordered bg-base-100 shadow-sm hover:shadow-md transition-shadow">
    <div class="card-body p-4 flex-row items-center gap-4">
      <!-- Avatar -->
      <div class="avatar" :class="{ placeholder: !client.user_photo && !client.photo }">
        <div class="w-12 h-12 rounded-full bg-base-300 text-base-content flex items-center justify-center">
          <img
            v-if="client.user_photo || client.photo"
            :src="client.user_photo || client.photo"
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

      <!-- Status badges -->
      <div class="flex flex-col gap-1 items-end">
        <span v-if="!isEnabled" class="badge badge-sm badge-error">Disabled</span>
        <span v-if="!canBook" class="badge badge-sm badge-warning">No booking</span>
        <span v-if="client.color" class="w-3 h-3 rounded-full" :style="{ backgroundColor: client.color }" />
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * ClientCard — reusable DaisyUI card showing client name, phone, email,
 * photo/initials, and status badges.
 * Validates: Requirements 6.1
 */
const props = defineProps({
  client: { type: Object, required: true },
})

const displayName = computed(() => props.client.user_name || props.client.name || 'Unknown')
const displayPhone = computed(() => props.client.user_phone || props.client.phone || '')
const displayEmail = computed(() => props.client.user_email || props.client.email || '')
const isEnabled = computed(() => props.client.enabled !== false)
const canBook = computed(() => props.client.can_book !== false)

const initials = computed(() => {
  const name = displayName.value
  if (!name) return '?'
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
})
</script>
