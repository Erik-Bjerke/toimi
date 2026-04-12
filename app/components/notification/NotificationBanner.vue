<template>
  <div v-if="visibleBanners.length" class="flex flex-col gap-2 mb-4">
    <div
      v-for="banner in visibleBanners"
      :key="banner.id"
      class="alert shadow-sm"
      :class="alertClass(banner.type)"
      role="alert"
    >
      <Icon :name="iconName(banner.type)" class="w-5 h-5 shrink-0" />
      <div class="flex-1">
        <p class="text-sm font-medium">{{ banner.title }}</p>
        <p v-if="banner.message" class="text-xs opacity-80">{{ banner.message }}</p>
      </div>
      <div class="flex gap-1">
        <button
          v-if="banner.action"
          class="btn btn-sm btn-ghost"
          @click="banner.action.handler"
        >
          {{ banner.action.label }}
        </button>
        <button
          v-if="banner.dismissible !== false"
          class="btn btn-sm btn-ghost btn-square"
          :aria-label="$t('common.dismiss')"
          @click="dismiss(banner.id)"
        >
          <Icon name="heroicons:x-mark-solid" class="w-4 h-4" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * NotificationBanner — merged from 3 old components:
 * - General notification banner (dismissible alerts)
 * - Trial expiry banner
 * - App update available banner
 *
 * Displays contextual banners at the top of the page.
 */

const { t } = useI18n()

const props = defineProps({
  /** External banners passed in by parent */
  banners: {
    type: Array,
    default: () => [],
  },
})

const dismissed = useState('dismissed-banners', () => new Set())

/** @type {import('vue').ComputedRef<Object[]>} */
const visibleBanners = computed(() => {
  const all = [...systemBanners.value, ...props.banners]
  return all.filter((b) => !dismissed.value.has(b.id))
})

/** System-generated banners (trial expiry, app update) */
const systemBanners = computed(() => {
  const banners = []

  // Trial expiry banner
  const subscription = useState('subscription')
  if (subscription.value?.status === 'trialing' && subscription.value?.trial_end) {
    const daysLeft = Math.ceil(
      (new Date(subscription.value.trial_end) - Date.now()) / (1000 * 60 * 60 * 24),
    )
    if (daysLeft <= 7 && daysLeft > 0) {
      banners.push({
        id: 'trial-expiry',
        type: 'warning',
        title: t('notifications.trialExpiring', { days: daysLeft }),
        message: t('notifications.trialExpiringMessage'),
        action: {
          label: t('notifications.subscribe'),
          handler: () => navigateTo('/settings/subscription'),
        },
      })
    }
  }

  // App update banner
  const appUpdate = useState('app-update-available')
  if (appUpdate.value) {
    banners.push({
      id: 'app-update',
      type: 'info',
      title: t('notifications.updateAvailable'),
      message: t('notifications.updateMessage'),
      action: {
        label: t('notifications.updateNow'),
        handler: () => window.location.reload(),
      },
    })
  }

  return banners
})

/**
 * Dismiss a banner by ID.
 * @param {string} id
 */
function dismiss(id) {
  dismissed.value = new Set([...dismissed.value, id])
}

/**
 * Get DaisyUI alert class for banner type.
 * @param {string} type
 * @returns {string}
 */
function alertClass(type) {
  const classes = {
    info: 'alert-info',
    success: 'alert-success',
    warning: 'alert-warning',
    error: 'alert-error',
  }
  return classes[type] || 'alert-info'
}

/**
 * Get icon name for banner type.
 * @param {string} type
 * @returns {string}
 */
function iconName(type) {
  const icons = {
    info: 'heroicons:information-circle-solid',
    success: 'heroicons:check-circle-solid',
    warning: 'heroicons:exclamation-triangle-solid',
    error: 'heroicons:x-circle-solid',
  }
  return icons[type] || 'heroicons:information-circle-solid'
}
</script>
