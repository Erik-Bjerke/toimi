/**
 * Sidebar composable — manages sidebar state and contextual controls.
 *
 * Desktop (lg+): sidebar is inline, pushes content, open by default.
 * Mobile (<lg): sidebar is an overlay drawer, closed by default.
 */
export function useSidebar() {
  /** Whether the sidebar is open */
  const open = useState('sidebar-open', () => true)

  /**
   * Contextual controls for the current page.
   * @type {import('vue').Ref<Array<{ id: string, label: string, type: 'toggle' | 'select' | 'button', value?: any, options?: Array<{ label: string, value: any }>, onChange?: (val: any) => void }>>}
   */
  const contextualControls = useState('sidebar-context', () => [])

  function toggleSidebar() {
    open.value = !open.value
  }

  function openSidebar() {
    open.value = true
  }

  function closeSidebar() {
    open.value = false
  }

  /**
   * Set contextual controls for the current page.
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
    open,
    contextualControls,
    toggleSidebar,
    openSidebar,
    closeSidebar,
    setContextualControls,
    clearContextualControls,
  }
}
