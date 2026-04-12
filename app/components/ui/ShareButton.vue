<template>
  <button
    class="btn btn-ghost btn-sm gap-2"
    :aria-label="$t('ui.share')"
    @click="handleShare"
  >
    <Icon name="heroicons:share" class="w-4 h-4" />
    <span v-if="!iconOnly">{{ $t('ui.share') }}</span>
  </button>
</template>

<script setup>
/**
 * ShareButton — uses Web Share API if available, falls back to clipboard copy.
 * Props:
 *   - title: share title
 *   - text: share text/description
 *   - url: URL to share (defaults to current page)
 *   - iconOnly: hide label text
 */
const props = defineProps({
  title: { type: String, default: '' },
  text: { type: String, default: '' },
  url: { type: String, default: '' },
  iconOnly: { type: Boolean, default: false },
})

const { t } = useI18n()

async function handleShare() {
  const shareUrl = props.url || window.location.href
  const shareData = {
    title: props.title || document.title,
    text: props.text,
    url: shareUrl,
  }

  // Try Web Share API first
  if (navigator.share) {
    try {
      await navigator.share(shareData)
      return
    } catch {
      // User cancelled or API failed — fall through to clipboard
    }
  }

  // Fallback: copy URL to clipboard
  try {
    await navigator.clipboard.writeText(shareUrl)
    alert(t('ui.copied'))
  } catch {
    // Last resort: prompt
    prompt(t('ui.shareFailed'), shareUrl)
  }
}
</script>
