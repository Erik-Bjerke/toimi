import { describe, it, expect, vi, beforeEach } from 'vitest'
import fc from 'fast-check'
import { processQueue, enqueue } from './queueWorker.js'

/**
 * Property 39: Job queue at-least-once delivery
 * Validates: Requirements 33.1, 33.2
 *
 * For any message enqueued via pgmq, if the message is read but not deleted
 * (simulating a worker crash), it should become visible again after the
 * visibility timeout expires. No enqueued message should be permanently lost
 * unless explicitly deleted.
 */

/**
 * Creates a mock db tagged-template function backed by an in-memory pgmq store.
 * Simulates pgmq.send, pgmq.read (with visibility timeout), and pgmq.delete.
 *
 * @param {{ messages: Map<number, { msg_id: number, message: any, visible_at: Date }>, nextId: number }} queue
 * @param {{ value: Date }} clock - mutable clock object
 */
function createMockDb(queue, clock) {
  const db = vi.fn((strings, ...values) => {
    const query = strings.join('?').replace(/\s+/g, ' ').trim()

    // SELECT pgmq.send(queueName, message::jsonb) AS msg_id
    if (query.includes('pgmq.send')) {
      const msgPayload = values[1]
      const id = queue.nextId++
      queue.messages.set(id, {
        msg_id: id,
        message: JSON.parse(msgPayload),
        visible_at: new Date(clock.value.getTime()),
      })
      return [{ msg_id: id }]
    }

    // SELECT * FROM pgmq.read(queueName, visibilityTimeout, 1)
    if (query.includes('pgmq.read')) {
      const visibilityTimeout = values[1]
      for (const [, msg] of queue.messages) {
        if (msg.visible_at <= clock.value) {
          // Mark invisible until visibility timeout expires
          msg.visible_at = new Date(clock.value.getTime() + visibilityTimeout * 1000)
          return [{ msg_id: msg.msg_id, message: msg.message }]
        }
      }
      return []
    }

    // SELECT pgmq.delete(queueName, msg_id)
    if (query.includes('pgmq.delete')) {
      const msgId = values[1]
      queue.messages.delete(msgId)
      return []
    }

    return []
  })
  return db
}

// Arbitraries
const messageArb = fc.oneof(
  fc.string({ minLength: 1, maxLength: 50 }),
  fc.integer(),
  fc.boolean(),
  fc.dictionary(fc.string({ minLength: 1, maxLength: 10 }), fc.oneof(fc.string(), fc.integer())),
  fc.array(fc.oneof(fc.string(), fc.integer()), { maxLength: 5 }),
)
const visibilityTimeoutArb = fc.integer({ min: 1, max: 300 })
const queueNameArb = fc.string({ minLength: 1, maxLength: 30 }).filter((s) => /^[a-z][a-z0-9_]*$/.test(s))

describe('Property 39: Job queue at-least-once delivery', () => {
  let queue
  let clock

  beforeEach(() => {
    queue = { messages: new Map(), nextId: 1 }
    clock = { value: new Date('2025-01-01T00:00:00Z') }
  })

  it('round-trip: enqueue then processQueue with successful handler processes and deletes the message', async () => {
    await fc.assert(
      fc.asyncProperty(queueNameArb, messageArb, visibilityTimeoutArb, async (queueName, message, vt) => {
        queue = { messages: new Map(), nextId: 1 }
        const db = createMockDb(queue, clock)
        const handled = []

        await enqueue(db, queueName, message)
        expect(queue.messages.size).toBe(1)

        const result = await processQueue(db, queueName, async (msg) => handled.push(msg), vt)

        expect(result).toBe(true)
        expect(handled).toHaveLength(1)
        expect(handled[0]).toEqual(message)
        // Message deleted on success
        expect(queue.messages.size).toBe(0)
      }),
      { numRuns: 100 },
    )
  })

  it('at-least-once on crash: failing handler leaves message in queue, visible again after timeout', async () => {
    await fc.assert(
      fc.asyncProperty(queueNameArb, messageArb, visibilityTimeoutArb, async (queueName, message, vt) => {
        queue = { messages: new Map(), nextId: 1 }
        clock.value = new Date('2025-01-01T00:00:00Z')
        const db = createMockDb(queue, clock)

        await enqueue(db, queueName, message)

        // Simulate crash: handler throws
        const result = await processQueue(
          db,
          queueName,
          async () => {
            throw new Error('worker crash')
          },
          vt,
        )

        expect(result).toBe(false)
        // Message NOT deleted — still in queue
        expect(queue.messages.size).toBe(1)

        // Before timeout: message is invisible (another read returns empty)
        const resultBeforeTimeout = await processQueue(db, queueName, async () => {}, vt)
        expect(resultBeforeTimeout).toBe(false)

        // Advance clock past visibility timeout
        clock.value = new Date(clock.value.getTime() + (vt + 1) * 1000)

        // After timeout: message is visible again
        const handled = []
        const resultAfterTimeout = await processQueue(db, queueName, async (msg) => handled.push(msg), vt)
        expect(resultAfterTimeout).toBe(true)
        expect(handled[0]).toEqual(message)
      }),
      { numRuns: 100 },
    )
  })

  it('visibility timeout: after read, message is invisible to other readers until timeout expires', async () => {
    await fc.assert(
      fc.asyncProperty(queueNameArb, messageArb, visibilityTimeoutArb, async (queueName, message, vt) => {
        queue = { messages: new Map(), nextId: 1 }
        clock.value = new Date('2025-01-01T00:00:00Z')
        const db = createMockDb(queue, clock)

        await enqueue(db, queueName, message)

        // First read picks up the message (handler throws to keep it in queue)
        await processQueue(
          db,
          queueName,
          async () => {
            throw new Error('crash')
          },
          vt,
        )

        // Second read before timeout should find nothing visible
        const secondDb = createMockDb(queue, clock)
        const [readResult] = secondDb`SELECT * FROM pgmq.read(${'q'}, ${vt}, ${1})`
        expect(readResult).toBeUndefined()

        // After timeout, message is visible
        clock.value = new Date(clock.value.getTime() + (vt + 1) * 1000)
        const thirdDb = createMockDb(queue, clock)
        const readAfter = thirdDb`SELECT * FROM pgmq.read(${'q'}, ${vt}, ${1})`
        expect(readAfter).toHaveLength(1)
      }),
      { numRuns: 100 },
    )
  })

  it('explicit delete only: messages are only removed when handler succeeds, never lost on failure', async () => {
    await fc.assert(
      fc.asyncProperty(queueNameArb, messageArb, visibilityTimeoutArb, async (queueName, message, vt) => {
        queue = { messages: new Map(), nextId: 1 }
        clock.value = new Date('2025-01-01T00:00:00Z')
        const db = createMockDb(queue, clock)

        await enqueue(db, queueName, message)

        // Fail multiple times — message should never be lost
        for (let i = 0; i < 3; i++) {
          clock.value = new Date(clock.value.getTime() + (vt + 1) * 1000)
          await processQueue(
            db,
            queueName,
            async () => {
              throw new Error('crash')
            },
            vt,
          )
          expect(queue.messages.size).toBe(1)
        }

        // Finally succeed — message is deleted
        clock.value = new Date(clock.value.getTime() + (vt + 1) * 1000)
        const result = await processQueue(db, queueName, async () => {}, vt)
        expect(result).toBe(true)
        expect(queue.messages.size).toBe(0)
      }),
      { numRuns: 100 },
    )
  })

  it('multiple messages: enqueuing N messages and processing them all results in all being handled', async () => {
    await fc.assert(
      fc.asyncProperty(
        queueNameArb,
        fc.array(messageArb, { minLength: 1, maxLength: 10 }),
        async (queueName, messages) => {
          queue = { messages: new Map(), nextId: 1 }
          clock.value = new Date('2025-01-01T00:00:00Z')
          const db = createMockDb(queue, clock)

          for (const msg of messages) {
            await enqueue(db, queueName, msg)
          }
          expect(queue.messages.size).toBe(messages.length)

          const handled = []
          for (let i = 0; i < messages.length; i++) {
            const result = await processQueue(db, queueName, async (msg) => handled.push(msg), 30)
            expect(result).toBe(true)
          }

          expect(handled).toHaveLength(messages.length)
          // All original messages were handled (order may vary)
          for (const msg of messages) {
            expect(handled).toContainEqual(msg)
          }
          expect(queue.messages.size).toBe(0)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('empty queue: processQueue on empty queue returns false', async () => {
    await fc.assert(
      fc.asyncProperty(queueNameArb, visibilityTimeoutArb, async (queueName, vt) => {
        queue = { messages: new Map(), nextId: 1 }
        const db = createMockDb(queue, clock)

        const result = await processQueue(db, queueName, async () => {}, vt)
        expect(result).toBe(false)
      }),
      { numRuns: 100 },
    )
  })
})
