<template>
  <div class="form-control w-full">
    <div class="relative">
      <input
        v-model="query"
        type="text"
        class="input input-bordered w-full pr-10"
        :placeholder="placeholder"
        @input="onInput"
        @focus="showDropdown = true"
        @blur="onBlur"
      />
      <span v-if="searching" class="absolute right-3 top-1/2 -translate-y-1/2">
        <span class="loading loading-spinner loading-xs" />
      </span>
    </div>

    <!-- Results dropdown -->
    <div
      v-if="showDropdown && results.length > 0"
      class="dropdown-content z-10 mt-1 w-full bg-base-100 border border-base-300 rounded-box shadow-lg max-h-60 overflow-y-auto"
    >
      <ul class="menu menu-sm p-1">
        <li v-for="client in results" :key="client.id || client.membership_id">
          <button type="button" class="flex items-center gap-3" @mousedown.prevent="selectClient(client)">
            <div class="avatar placeholder">
              <div class="w-8 h-8 rounded-full bg-base-300 text-base-content flex items-center justify-center text-xs">
                <img v-if="client.photo || client.user_photo" :src="client.photo || client.user_photo" class="rounded-full object-cover" />
                <span v-else>{{ clientInitials(client) }}</span>
              </div>
            </div>
            <div class="flex-1 min-w-0">
              <div class="font-medium truncate text-sm">{{ client.name || client.user_name }}</div>
              <div class="text-xs text-base-content/60">{{ client.phone || client.user_phone }}</div>
            </div>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
/**
 * ClientSearch — dedicated search with multi-field matching.
 * Uses the /api/user/search endpoint with debounced input.
 * Validates: Requirements 6.7
 */
const props = defineProps({
  placeholder: { type: String, default: 'Search clients...' },
})

const emit = defineEmits(['select'])

const { searchClients } = useClients()

const query = ref('')
const results = ref([])
const searching = ref(false)
const showDropdown = ref(false)

let debounceTimer = null

function onInput() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(async () => {
    if (!query.value || query.value.trim().length < 2) {
      results.value = []
      return
    }
    searching.value = true
    try {
      results.value = await searchClients(query.value.trim())
    } catch {
      results.value = []
    } finally {
      searching.value = false
    }
  }, 300)
}

function selectClient(client) {
  emit('select', client)
  query.value = client.name || client.user_name || ''
  showDropdown.value = false
  results.value = []
}

function onBlur() {
  // Delay to allow click on dropdown items
  setTimeout(() => { showDropdown.value = false }, 200)
}

function clientInitials(client) {
  const name = client.name || client.user_name || ''
  if (!name) return '?'
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}
</script>
