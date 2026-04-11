/**
 * Format a Date as YYYY-MM-DD string.
 * @param {Date} date
 * @returns {string}
 */
export function formatDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Format a Date as HH:MM string.
 * @param {Date} date
 * @returns {string}
 */
export function formatTime(date) {
  const h = String(date.getHours()).padStart(2, '0')
  const m = String(date.getMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

/**
 * Return a new Date set to the start of the day (00:00:00.000).
 * @param {Date} date
 * @returns {Date}
 */
export function startOfDay(date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

/**
 * Return a new Date set to the end of the day (23:59:59.999).
 * @param {Date} date
 * @returns {Date}
 */
export function endOfDay(date) {
  const d = new Date(date)
  d.setHours(23, 59, 59, 999)
  return d
}

/**
 * Return a new Date with the specified number of days added.
 * @param {Date} date
 * @param {number} days
 * @returns {Date}
 */
export function addDays(date, days) {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

/**
 * Get the ISO weekday number (1 = Monday … 7 = Sunday).
 * @param {Date} date
 * @returns {number}
 */
export function getWeekday(date) {
  const day = date.getDay()
  return day === 0 ? 7 : day
}

/**
 * Check if a date's ISO weekday is included in the given weekdays array.
 * @param {Date} date
 * @param {number[]} weekdays — array of ISO weekday numbers (1=Mon..7=Sun)
 * @returns {boolean}
 */
export function isWeekday(date, weekdays) {
  return weekdays.includes(getWeekday(date))
}
