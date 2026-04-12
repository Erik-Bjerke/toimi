<template>
  <div class="flex flex-col items-center gap-4">
    <p class="text-base">Enable chat for clients, staff and yourself</p>

    <button
      class="w-24 h-12 rounded-full relative cursor-pointer transition-colors duration-300 text-white flex items-center"
      :class="[
        enabled ? 'bg-success' : 'bg-base-300',
        loading ? 'opacity-50 pointer-events-none' : '',
      ]"
      :aria-label="enabled ? 'Disable chat' : 'Enable chat'"
      role="switch"
      :aria-checked="enabled"
      @click="$emit('toggle', !enabled)"
    >
      <span
        class="absolute w-10 h-10 bg-white rounded-full top-1 transition-all duration-300"
        :class="enabled ? 'left-[52px]' : 'left-1'"
      />
      <span class="absolute font-bold text-sm" :class="enabled ? 'left-3' : 'right-3'">
        {{ enabled ? 'ON' : 'OFF' }}
      </span>
    </button>

    <div class="text-sm text-base-content/70 text-left">
      <p class="font-medium mb-1">When chat is on:</p>
      <ul class="list-none p-0 space-y-0.5">
        <li>- <span class="font-semibold">You</span> can chat with <span class="font-semibold">anyone</span></li>
        <li>- <span class="font-semibold">Staff</span> can chat with <span class="font-semibold">you</span> and <span class="font-semibold">each other</span></li>
        <li>- <span class="font-semibold">Selected staff</span> can also chat with <span class="font-semibold">clients</span></li>
        <li>- <span class="font-semibold">Clients</span> can chat with <span class="font-semibold">you</span> and <span class="font-semibold">selected staff</span></li>
      </ul>
    </div>
  </div>
</template>

<script setup>
defineProps({
  enabled: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
})

defineEmits(['toggle'])
</script>
