<template>
  <div v-if="controls.length" class="flex flex-col gap-2">
    <div v-if="!collapsed" class="text-xs font-semibold uppercase tracking-wider text-base-content/50 px-3">
      Page Controls
    </div>
    <div v-for="control in controls" :key="control.id" class="px-3">
      <!-- Toggle control -->
      <label v-if="control.type === 'toggle'" class="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          class="toggle toggle-sm toggle-primary"
          :checked="control.value"
          @change="control.onChange?.(!control.value)"
        />
        <span v-if="!collapsed" class="text-sm text-base-content/70 truncate">{{ control.label }}</span>
      </label>

      <!-- Select control -->
      <div v-else-if="control.type === 'select'">
        <label v-if="!collapsed" class="text-xs text-base-content/50">{{ control.label }}</label>
        <select
          class="select select-sm select-bordered w-full mt-1"
          :value="control.value"
          @change="control.onChange?.($event.target.value)"
        >
          <option v-for="opt in control.options" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
      </div>

      <!-- Button control -->
      <button
        v-else-if="control.type === 'button'"
        class="btn btn-sm btn-ghost w-full justify-start gap-2"
        :class="collapsed ? 'px-2 justify-center' : ''"
        @click="control.onChange?.()"
        :title="collapsed ? control.label : undefined"
      >
        <Icon v-if="control.icon" :name="control.icon" class="w-4 h-4 shrink-0" />
        <span v-if="!collapsed" class="truncate">{{ control.label }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  controls: { type: Array, default: () => [] },
  collapsed: { type: Boolean, default: false },
})
</script>
