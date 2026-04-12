<template>
  <div v-if="controls.length" class="flex flex-col gap-2">
    <div v-for="control in controls" :key="control.id" class="px-1">
      <!-- Toggle control -->
      <label v-if="control.type === 'toggle'" class="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
        <span v-if="!collapsed" class="text-xs text-base-content/60 truncate">{{ control.label }}</span>
        <input
          type="checkbox"
          class="toggle toggle-xs toggle-primary"
          :checked="control.value"
          @change="control.onChange?.(!control.value)"
        />
      </label>

      <!-- Select control -->
      <div v-else-if="control.type === 'select'">
        <label v-if="!collapsed" class="text-xs text-base-content/40 mb-1 block">{{ control.label }}</label>
        <select
          class="select select-xs w-full"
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
        class="btn btn-xs btn-ghost w-full justify-start gap-2"
        :class="collapsed ? 'px-2 justify-center' : ''"
        :title="collapsed ? control.label : undefined"
        @click="control.onChange?.()"
      >
        <Icon v-if="control.icon" :name="control.icon" class="w-3.5 h-3.5 shrink-0" />
        <span v-if="!collapsed" class="truncate text-xs">{{ control.label }}</span>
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
