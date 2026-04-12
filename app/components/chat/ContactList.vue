<template>
  <div class="flex flex-col h-full">
    <!-- Search -->
    <div class="p-3 border-b border-base-300">
      <input
        v-model="search"
        type="text"
        class="input input-bordered input-sm w-full"
        placeholder="Search conversations..."
      />
    </div>

    <!-- Tabs -->
    <div class="tabs tabs-boxed mx-3 mt-2">
      <button
        class="tab tab-sm"
        :class="{ 'tab-active': activeTab === 'dm' }"
        @click="activeTab = 'dm'"
      >
        DM
        <span v-if="dmUnreadTotal > 0" class="badge badge-xs badge-primary ml-1">{{ dmUnreadTotal }}</span>
      </button>
      <button
        class="tab tab-sm"
        :class="{ 'tab-active': activeTab === 'groups' }"
        @click="activeTab = 'groups'"
      >
        Groups
        <span v-if="groupUnreadTotal > 0" class="badge badge-xs badge-primary ml-1">{{ groupUnreadTotal }}</span>
      </button>
      <button
        class="tab tab-sm"
        :class="{ 'tab-active': activeTab === 'support' }"
        @click="activeTab = 'support'"
      >
        Support
        <span v-if="supportUnread > 0" class="badge badge-xs badge-primary ml-1">{{ supportUnread }}</span>
      </button>
    </div>

    <!-- Contact list -->
    <div class="flex-1 overflow-y-auto">
      <!-- DM contacts -->
      <template v-if="activeTab === 'dm'">
        <div v-if="!filteredContacts.length" class="p-4 text-center text-base-content/50 text-sm">
          No conversations yet
        </div>
        <button
          v-for="contact in filteredContacts"
          :key="contact.user_id"
          class="w-full flex items-center gap-3 px-3 py-2 hover:bg-base-200 transition-colors text-left"
          :class="{ 'bg-base-200': selectedId === contact.user_id }"
          @click="$emit('selectDm', contact)"
        >
          <div class="avatar placeholder">
            <div class="w-10 h-10 rounded-full bg-base-300 text-base-content flex items-center justify-center text-sm">
              <span>{{ initials(contact.user_name) }}</span>
            </div>
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between">
              <span class="font-medium truncate text-sm">{{ contact.user_name || 'Unknown' }}</span>
              <span v-if="contact.last_message_at" class="text-xs text-base-content/50">
                {{ formatRelative(contact.last_message_at) }}
              </span>
            </div>
            <p class="text-xs text-base-content/60 truncate">{{ contact.last_message || '' }}</p>
          </div>
          <span
            v-if="getContactUnread(contact.user_id) > 0"
            class="badge badge-sm badge-primary"
          >
            {{ getContactUnread(contact.user_id) }}
          </span>
        </button>
      </template>

      <!-- Group contacts -->
      <template v-if="activeTab === 'groups'">
        <div class="p-2">
          <button class="btn btn-ghost btn-sm w-full justify-start" @click="$emit('createGroup')">
            + New Group
          </button>
        </div>
        <div v-if="!filteredGroups.length" class="p-4 text-center text-base-content/50 text-sm">
          No groups yet
        </div>
        <button
          v-for="group in filteredGroups"
          :key="group.id"
          class="w-full flex items-center gap-3 px-3 py-2 hover:bg-base-200 transition-colors text-left"
          :class="{ 'bg-base-200': selectedId === group.id }"
          @click="$emit('selectGroup', group)"
        >
          <div class="avatar placeholder">
            <div class="w-10 h-10 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold">
              {{ (group.name || 'G')[0].toUpperCase() }}
            </div>
          </div>
          <div class="flex-1 min-w-0">
            <span class="font-medium truncate text-sm block">{{ group.name }}</span>
            <p class="text-xs text-base-content/60 truncate">{{ group.last_message || '' }}</p>
          </div>
          <span
            v-if="getGroupUnread(group.id) > 0"
            class="badge badge-sm badge-primary"
          >
            {{ getGroupUnread(group.id) }}
          </span>
        </button>
      </template>

      <!-- Support -->
      <template v-if="activeTab === 'support'">
        <button
          class="w-full flex items-center gap-3 px-3 py-3 hover:bg-base-200 transition-colors text-left"
          :class="{ 'bg-base-200': selectedId === 'support' }"
          @click="$emit('selectSupport')"
        >
          <div class="avatar placeholder">
            <div class="w-10 h-10 rounded-full bg-success/20 text-success flex items-center justify-center text-lg">
              🛟
            </div>
          </div>
          <div class="flex-1 min-w-0">
            <span class="font-medium text-sm">Support</span>
            <p class="text-xs text-base-content/60">Get help from the team</p>
          </div>
          <span v-if="supportUnread > 0" class="badge badge-sm badge-primary">{{ supportUnread }}</span>
        </button>
      </template>
    </div>
  </div>
</template>

<script setup>
/**
 * ContactList — contact list with last message previews, unread badges.
 * Supports DM, group, and support tabs.
 * Validates: Requirements 18.8, 18.4
 */
const props = defineProps({
  /** DM contacts with last message previews */
  contacts: { type: Array, default: () => [] },
  /** Chat groups */
  groups: { type: Array, default: () => [] },
  /** Unread counts object { dm: [], groups: [], support: number } */
  unread: { type: Object, default: () => ({ dm: [], groups: [], support: 0 }) },
  /** Currently selected conversation ID */
  selectedId: { type: String, default: '' },
})

defineEmits(['selectDm', 'selectGroup', 'selectSupport', 'createGroup'])

const search = ref('')
const activeTab = ref('dm')

const dmUnreadTotal = computed(() =>
  (props.unread.dm || []).reduce((sum, u) => sum + (u.count || 0), 0),
)

const groupUnreadTotal = computed(() =>
  (props.unread.groups || []).reduce((sum, u) => sum + (u.count || 0), 0),
)

const supportUnread = computed(() => props.unread.support || 0)

const filteredContacts = computed(() => {
  if (!search.value) return props.contacts
  const q = search.value.toLowerCase()
  return props.contacts.filter((c) =>
    (c.user_name || '').toLowerCase().includes(q),
  )
})

const filteredGroups = computed(() => {
  if (!search.value) return props.groups
  const q = search.value.toLowerCase()
  return props.groups.filter((g) =>
    (g.name || '').toLowerCase().includes(q),
  )
})

function getContactUnread(userId) {
  const entry = (props.unread.dm || []).find((u) => u.other_user_id === userId)
  return entry?.count || 0
}

function getGroupUnread(groupId) {
  const entry = (props.unread.groups || []).find((u) => u.group_id === groupId)
  return entry?.count || 0
}

function initials(name) {
  if (!name) return '?'
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}

function formatRelative(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  const now = new Date()
  const diffMs = now - d
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return 'now'
  if (diffMin < 60) return `${diffMin}m`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h`
  const diffDay = Math.floor(diffHr / 24)
  if (diffDay < 7) return `${diffDay}d`
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
</script>
