<template>
  <nav class="flex flex-col gap-0.5">
    <NuxtLink
      v-for="item in items"
      :key="item.to"
      :to="item.to"
      class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all relative"
      :class="[
        isActive(item.to)
          ? 'bg-primary/10 text-primary'
          : 'text-base-content/60 hover:text-base-content hover:bg-base-200',
        collapsed ? 'justify-center px-2' : '',
      ]"
      :title="collapsed ? item.label : undefined"
      :aria-current="isActive(item.to) ? 'page' : undefined"
      @click="$emit('navigate')"
    >
      <span
        v-if="isActive(item.to)"
        class="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full bg-primary"
      />
      <Icon :name="item.icon" class="w-5 h-5 shrink-0" />
      <span v-if="!collapsed" class="truncate">{{ item.label }}</span>
    </NuxtLink>
  </nav>
</template>

<script setup>
const props = defineProps({
  items: { type: Array, default: () => [] },
  collapsed: { type: Boolean, default: false },
})

defineEmits(['navigate'])

const route = useRoute()

function isActive(to) {
  return route.path === to || route.path.startsWith(to + '/')
}
</script>
