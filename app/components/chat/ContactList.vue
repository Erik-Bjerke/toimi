<template>
  <div class="flex flex-col h-full">
    <!-- Search -->
    <div class="p-3 border-b border-base-300">
      <label for="contact-search" class="sr-only">Search conversations</label>
      <input
        id="contact-search"
        v-model="search"
        type="text"
        class="input-sm w-full"
        placeholder="Search conversations..."
      />
    </div>

    <!-- Tabs -->
    <div class="tabs tabs-box mx-3 mt-2" role="tablist" aria-label="Conversation tabs">
      <button
        v-for="tab in visibleTabs"
        :key="tab"
        role="tab"
        class="tab tab-sm"
        :class="{ 'tab-active': activeTab === tab }"
        :aria-selected="activeTab === tab"
        @click="activeTab = tab"
      >
        {{ tabLabel(tab) }}
        <span v-if="tabUnread(tab) > 0" class="badge badge-xs badge-primary ml-1">{{ tabUnread(tab) }}</span>
      </button>
    </div>

    <!-- Contact list -->
    <div ref="scrollContainerRef" class="flex-1 overflow-y-auto" role="tabpanel">

      <!-- Team tab -->
      <template v-if="activeTab === 'team'">
        <!-- Support card for clients at top of team tab -->
        <button
          v-if="isClient && supportEnabled"
          class="w-full flex items-center gap-3 px-3 py-3 hover:bg-base-200 transition-colors text-left"
          :class="{ 'bg-base-200': selectedId === 'support' }"
          @click="$emit('selectSupport')"
        >
          <div class="avatar placeholder">
            <div class="w-10 h-10 rounded-full bg-success/20 text-success flex items-center justify-center text-lg">🛟</div>
          </div>
          <div class="flex-1 min-w-0">
            <span class="font-medium text-sm">Support</span>
            <p class="text-xs text-base-content/60">Chat with us</p>
          </div>
          <span v-if="supportUnread > 0" class="badge badge-sm badge-primary">{{ supportUnread }}</span>
        </button>

        <div v-if="!filteredTeam.length" class="p-4 text-center text-base-content/50 text-sm">
          No team members yet
        </div>
        <button
          v-for="contact in filteredTeam"
          :key="contact.user_id"
          class="w-full flex items-center gap-3 px-3 py-2 hover:bg-base-200 transition-colors text-left"
          :class="{ 'bg-base-200': selectedId === contact.user_id }"
          :style="{ height: ITEM_HEIGHT + 'px' }"
          @click="$emit('selectDm', contact)"
        >
          <div class="avatar placeholder">
            <div class="w-10 h-10 rounded-full bg-base-300 text-base-content flex items-center justify-center text-sm">
              {{ initials(contact.user_name) }}
            </div>
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between">
              <span class="font-medium truncate text-sm">{{ contact.user_name || 'Unknown' }}</span>
              <span v-if="contact.last_message_at" class="text-xs text-base-content/50">{{ formatRelative(contact.last_message_at) }}</span>
            </div>
            <p class="text-xs text-base-content/60 truncate">{{ contact.last_message || '' }}</p>
          </div>
          <span v-if="getContactUnread(contact.user_id) > 0" class="badge badge-sm badge-primary">{{ getContactUnread(contact.user_id) }}</span>
        </button>
      </template>

      <!-- Clients tab -->
      <template v-if="activeTab === 'clients'">
        <div v-if="!filteredClients.length" class="p-4 text-center text-base-content/50 text-sm">
          No clients yet
        </div>
        <button
          v-for="contact in filteredClients"
          :key="contact.user_id"
          class="w-full flex items-center gap-3 px-3 py-2 hover:bg-base-200 transition-colors text-left"
          :class="{ 'bg-base-200': selectedId === contact.user_id }"
          :style="{ height: ITEM_HEIGHT + 'px' }"
          @click="$emit('selectDm', contact)"
        >
          <div class="avatar placeholder">
            <div class="w-10 h-10 rounded-full bg-base-300 text-base-content flex items-center justify-center text-sm">
              {{ initials(contact.user_name) }}
            </div>
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between">
              <span class="font-medium truncate text-sm">{{ contact.user_name || 'Unknown' }}</span>
              <span v-if="contact.last_message_at" class="text-xs text-base-content/50">{{ formatRelative(contact.last_message_at) }}</span>
            </div>
            <p class="text-xs text-base-content/60 truncate">{{ contact.last_message || '' }}</p>
          </div>
          <span v-if="getContactUnread(contact.user_id) > 0" class="badge badge-sm badge-primary">{{ getContactUnread(contact.user_id) }}</span>
        </button>
      </template>

      <!-- Groups tab -->
      <template v-if="activeTab === 'groups'">
        <div class="p-2">
          <button class="btn btn-ghost btn-sm w-full justify-start" @click="$emit('createGroup')">
            + New Group / Broadcast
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
          :style="{ height: ITEM_HEIGHT + 'px' }"
          @click="$emit('selectGroup', group)"
        >
          <div class="avatar placeholder">
            <div class="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold"
              :class="group.type === 'broadcast' ? 'bg-warning/20 text-warning' : 'bg-primary/20 text-primary'"
            >
              {{ group.type === 'broadcast' ? '📢' : (group.name || 'G')[0].toUpperCase() }}
            </div>
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1">
              <span class="font-medium truncate text-sm">{{ group.name }}</span>
              <span v-if="group.type === 'broadcast'" class="badge badge-xs badge-warning">Broadcast</span>
            </div>
            <p class="text-xs text-base-content/60 truncate">{{ group.member_count || '?' }} members</p>
          </div>
          <span v-if="getGroupUnread(group.id) > 0" class="badge badge-sm badge-primary">{{ getGroupUnread(group.id) }}</span>
        </button>
      </template>

      <!-- Support tab (staff/admin only) -->
      <template v-if="activeTab === 'support'">
        <div v-if="!supportThreads.length" class="p-4 text-center text-base-content/50 text-sm">
          No support threads yet
        </div>
        <button
          v-for="thread in supportThreads"
          :key="thread.client_user_id"
          class="w-full flex items-center gap-3 px-3 py-3 hover:bg-base-200 transition-colors text-left"
          :class="{ 'bg-base-200': selectedId === `support-${thread.client_user_id}` }"
          @click="$emit('selectSupport', thread)"
        >
          <div class="avatar placeholder">
            <div class="w-10 h-10 rounded-full bg-success/20 text-success flex items-center justify-center text-lg">🛟</div>
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1">
              <span class="font-medium text-sm truncate">{{ thread.client_name }}</span>
              <span class="badge badge-xs">SUPPORT</span>
            </div>
            <p v-if="thread.last_message" class="text-xs text-base-content/60 truncate">{{ thread.last_message }}</p>
            <p v-else class="text-xs text-base-content/60">No messages yet</p>
          </div>
          <span v-if="thread.last_message_at" class="text-xs text-base-content/50">{{ formatRelative(thread.last_message_at) }}</span>
        </button>
      </template>
    </div>
  </div>
</template>

<script setup>
/**
 * ContactList — role-aware contact list with tabs matching APP's ChatContacts.
 *
 * Tabs by role:
 *  - Client: team (includes support card at top)
 *  - Admin: team, clients, groups, support
 *  - Staff: team, [clients if CHAT_CLIENTS], groups, [support if assigned]
 */
const ITEM_HEIGHT = 56

const props = defineProps({
  contacts: { type: Array, default: () => [] },
  groups: { type: Array, default: () => [] },
  unread: { type: Object, default: () => ({ dm: [], groups: [], support: 0 }) },
  selectedId: { type: String, default: '' },
  supportThreads: { type: Array, default: () => [] },
  isClient: { type: Boolean, default: false },
  isAdmin: { type: Boolean, default: false },
  supportEnabled: { type: Boolean, default: false },
})

defineEmits(['selectDm', 'selectGroup', 'selectSupport', 'createGroup'])

const search = ref('')
const activeTab = ref('team')
const scrollContainerRef = ref(null)

// Determine visible tabs based on role
const visibleTabs = computed(() => {
  if (props.isClient) return ['team']
  const tabs = ['team']
  // Show clients tab if there are client contacts
  if (props.contacts.some((c) => c.tab === 'clients')) tabs.push('clients')
  tabs.push('groups')
  if (props.supportEnabled) tabs.push('support')
  return tabs
})

// Filtered contacts by tab
const filteredTeam = computed(() => {
  const team = props.contacts.filter((c) => c.tab === 'team')
  if (!search.value) return team
  const q = search.value.toLowerCase()
  return team.filter((c) => (c.user_name || '').toLowerCase().includes(q))
})

const filteredClients = computed(() => {
  const clients = props.contacts.filter((c) => c.tab === 'clients')
  if (!search.value) return clients
  const q = search.value.toLowerCase()
  return clients.filter((c) => (c.user_name || '').toLowerCase().includes(q))
})

const filteredGroups = computed(() => {
  if (!search.value) return props.groups
  const q = search.value.toLowerCase()
  return props.groups.filter((g) => (g.name || '').toLowerCase().includes(q))
})

// Unread counts
const dmUnreadTotal = computed(() => (props.unread.dm || []).reduce((sum, u) => sum + (u.count || 0), 0))
const groupUnreadTotal = computed(() => (props.unread.groups || []).reduce((sum, u) => sum + (u.count || 0), 0))
const supportUnread = computed(() => props.unread.support || 0)

function tabLabel(tab) {
  const labels = { team: 'Team', clients: 'Clients', groups: 'Groups', support: 'Support' }
  return labels[tab] || tab
}

function tabUnread(tab) {
  if (tab === 'team') return dmUnreadTotal.value
  if (tab === 'clients') return 0 // client unreads are in dm
  if (tab === 'groups') return groupUnreadTotal.value
  if (tab === 'support') return supportUnread.value
  return 0
}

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
