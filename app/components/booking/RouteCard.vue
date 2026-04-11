<script setup>
/**
 * RouteCard — Displays a multi-stop route with expandable stops in calendar view.
 * Uses DaisyUI card styling.
 *
 * Validates: Requirements 44.1, 44.2, 44.3, 44.4, 44.5
 *
 * @prop {Object} route — Route object with stops array
 */
const props = defineProps({
  route: {
    type: Object,
    required: true,
  },
})

const expanded = ref(false)

const stopCount = computed(() => props.route.stops?.length ?? 0)

const sortedStops = computed(() => {
  if (!props.route.stops) return []
  return [...props.route.stops].sort((a, b) => a.stop_order - b.stop_order)
})

function toggleExpanded() {
  expanded.value = !expanded.value
}

function formatStopType(type) {
  if (type === 'pickup') return 'Pick-up'
  if (type === 'dropoff') return 'Drop-off'
  return type
}

function formatLocation(location) {
  if (!location) return '—'
  if (typeof location === 'string') return location
  return location.address || location.name || '—'
}
</script>

<template>
  <div class="card card-compact bg-base-100 shadow-sm border border-base-300">
    <div
      class="card-body cursor-pointer"
      @click="toggleExpanded"
    >
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <Icon
            :name="expanded ? 'lucide:chevron-down' : 'lucide:chevron-right'"
            class="w-4 h-4 text-base-content/60"
          />
          <h3 class="card-title text-sm">
            {{ route.name || 'Unnamed Route' }}
          </h3>
          <span class="badge badge-sm badge-outline">
            {{ stopCount }} {{ stopCount === 1 ? 'stop' : 'stops' }}
          </span>
        </div>
        <div class="flex items-center gap-2 text-sm text-base-content/70">
          <span v-if="route.date">{{ route.date }}</span>
          <span
            v-if="route.assigned_staff"
            class="badge badge-sm badge-ghost"
          >
            Staff assigned
          </span>
        </div>
      </div>

      <!-- Expanded stops list -->
      <div
        v-if="expanded && sortedStops.length"
        class="mt-3 space-y-2"
        @click.stop
      >
        <div
          v-for="stop in sortedStops"
          :key="stop.id"
          class="flex items-start gap-3 p-2 rounded-lg bg-base-200/50"
        >
          <div class="flex flex-col items-center">
            <span class="badge badge-sm badge-primary">{{ stop.stop_order }}</span>
            <div
              v-if="stop.stop_order < stopCount"
              class="w-px h-4 bg-base-300 mt-1"
            />
          </div>

          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2">
              <span
                class="badge badge-xs"
                :class="stop.stop_type === 'pickup' ? 'badge-info' : 'badge-warning'"
              >
                {{ formatStopType(stop.stop_type) }}
              </span>
              <span
                v-if="stop.session?.service_name"
                class="text-sm font-medium truncate"
              >
                {{ stop.session.service_name }}
              </span>
            </div>

            <div class="flex items-center gap-3 mt-1 text-xs text-base-content/60">
              <span v-if="stop.session?.start_time">
                {{ stop.session.start_time }}
                <template v-if="stop.session?.end_time"> – {{ stop.session.end_time }}</template>
              </span>
              <span v-if="stop.location">
                📍 {{ formatLocation(stop.location) }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="expanded && !sortedStops.length"
        class="mt-3 text-sm text-base-content/50 italic"
      >
        No stops in this route
      </div>
    </div>
  </div>
</template>
