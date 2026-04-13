/**
 * Toast composable — lightweight notification system.
 * Provides success, error, warning, and info toasts with auto-dismiss.
 */
export function useToast() {
  const toasts = useState('app-toasts', () => [])

  let _id = 0

  /**
   * Show a toast notification.
   * @param {{ type?: 'success'|'error'|'warning'|'info', message: string, duration?: number }} opts
   */
  function show({ type = 'info', message, duration = 3500 }) {
    const id = ++_id
    toasts.value.push({ id, type, message })
    if (duration > 0) {
      setTimeout(() => dismiss(id), duration)
    }
  }

  function success(message, duration) { show({ type: 'success', message, duration }) }
  function error(message, duration) { show({ type: 'error', message, duration: duration ?? 5000 }) }
  function warning(message, duration) { show({ type: 'warning', message, duration }) }
  function info(message, duration) { show({ type: 'info', message, duration }) }

  function dismiss(id) {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  return { toasts, show, success, error, warning, info, dismiss }
}
