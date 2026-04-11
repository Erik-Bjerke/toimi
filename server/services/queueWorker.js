/**
 * Process a single message from a pgmq queue.
 * Reads one message with a visibility timeout, processes it via the handler,
 * and deletes it on success. On failure, the message becomes visible again
 * after the visibility timeout expires (at-least-once delivery).
 *
 * @param {import('postgres').Sql} db
 * @param {string} queueName
 * @param {(message: any) => Promise<void>} handler
 * @param {number} [visibilityTimeout=30] — seconds before unprocessed message becomes visible again
 * @returns {Promise<boolean>} — true if a message was processed, false if queue was empty
 */
export async function processQueue(db, queueName, handler, visibilityTimeout = 30) {
  const [message] = await db`SELECT * FROM pgmq.read(${queueName}, ${visibilityTimeout}, 1)`
  if (!message) return false

  try {
    await handler(message.message)
    await db`SELECT pgmq.delete(${queueName}, ${message.msg_id})`
    return true
  } catch (err) {
    console.error(`Queue ${queueName} handler error:`, err)
    return false
  }
}

/**
 * Enqueue a message to a pgmq queue.
 * @param {import('postgres').Sql} db
 * @param {string} queueName
 * @param {any} message — must be JSON-serializable
 * @returns {Promise<number>} — the message ID
 */
export async function enqueue(db, queueName, message) {
  const [row] = await db`SELECT pgmq.send(${queueName}, ${JSON.stringify(message)}::jsonb) AS msg_id`
  return row.msg_id
}
