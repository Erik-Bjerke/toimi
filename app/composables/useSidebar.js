/**
 * Sidebar composable — manages sidebar state, collapse/expand,
 * and contextual controls per page.
 *
 * Validates: Requirements 2.8, 2.9, 2.10
 */
export function useSidebar() {
  /** Whether sidebar is collapsed on desktop (icon-only mode) */
  const collapsed = useState('sidebar-collapsed', () => false)

  /** Whether sidebar drawer is open on mobile */
  const mobileOpen = useState('sidebar-mobile-open', () => false)

  /**
   * Contextual controls for the current page.
   * Each page can set this via useSidebar().setContextualControls()
   * @type {import('vue').Ref<Array<{ id: string, label: string, type: 'toggle' | 'select' | 'button', value?: any, options?: Array<{ label: string, value: any }>, onChange?: (val: any) => void }>>}
   */
  const contextualControls = useState('sidebar-context', () => [])

  function toggleCollapsed() {
    collapsed.value = !collapsed.value
  }

  function openMobile() {
    mobileOpen.value = true
  }

  function closeMobile() {
    mobileOpen.value = false
  }

  function toggleMobile() {
    mobileOpen.value = !mobileOpen.value
  }

  /**
   * Set contextual controls for the current page.
   * Called from pages via definePageMeta or directly.
   * @param {Array<Object>} controls
   */
  function setContextualControls(controls) {
    contextualControls.value = controls
  }

  /** Clear contextual controls (called on route change) */
  function clearContextualControls() {
    contextualControls.value = []
  }

  return {
    collapsed,
    mobileOpen,
    contextualControls,
    toggleCollapsed,
    openMobile,
    closeMobile,
    toggleMobile,
    setContextualControls,
    clearContextualControls,
  }
}
