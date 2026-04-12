import { describe, it, expect, vi, beforeEach } from 'vitest'
import fc from 'fast-check'

/**
 * Property 26: Chat unread count tracking
 * Validates: Requirements 18.4
 *
 * For any conversation (direct, group, or support), sending N messages should
 * increment the recipient's unread count by N, and resetting the unread count
 * should set it to 0.
 */

// ─── Mocks ───────────────────────────────────────────────────────────────────

globalThis.createError = (opts) => {
  const err = new Error(opts.message)
  err.statusCode = opts.statusCode
  return err
}

vi.mock('../db/queries/chat.js', () => ({
  isChatEnabled: vi.fn(),
  insertMessage: vi.fn(),
  incrementUnread: vi.fn(),
  resetUnread: vi.fn(),
  findUnreadCounts: vi.fn(),
  insertGroupMessage: vi.fn(),
  isGroupMember: vi.fn(),
  incrementGroupUnread: vi.fn(),
  resetGroupUnread: vi.fn(),
  findGroupUnreadCounts: vi.fn(),
  findGroupById: vi.fn(),
  insertSupportMessage: vi.fn(),
  findSupportChatConfig: vi.fn(),
  incrementSupportUnread: vi.fn(),
  resetSupportUnread: vi.fn(),
  findSupportUnreadCount: vi.fn(),
  insertChatEvent: vi.fn(),
}))

vi.mock('../db/index.js', () => ({
  sql: vi.fn(),
}))

// ─── Generators ──────────────────────────────────────────────────────────────

const uuidArb = fc.uuid()
const messageCountArb = fc.integer({ min: 1, max: 20 })
const groupMembersArb = fc.uniqueArray(fc.uuid(), { minLength: 2, maxLength: 8 })

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 26: Chat unread count tracking', () => {
  let chatQueries

  beforeEach(async () => {
    vi.resetAllMocks()
    chatQueries = await import('../db/queries/chat.js')
    // Default: chat is enabled
    chatQueries.isChatEnabled.mockResolvedValue(true)
    // Default: insertChatEvent returns an event with id
    chatQueries.insertChatEvent.mockResolvedValue({ id: 'evt-1' })
  })

  // ─── DM: Monotonic increment ────────────────────────────────────────────

  it('DM: sending N messages increments unread count N times for the recipient', async () => {
    const { sendMessage } = await import('./chatService.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        uuidArb,
        uuidArb,
        messageCountArb,
        async (companyId, fromUserId, toUserId, n) => {
          vi.resetAllMocks()
          chatQueries.isChatEnabled.mockResolvedValue(true)
          chatQueries.insertChatEvent.mockResolvedValue({ id: 'evt-1' })
          chatQueries.insertMessage.mockResolvedValue({ id: 'msg-1' })
          chatQueries.incrementUnread.mockResolvedValue(undefined)

          for (let i = 0; i < n; i++) {
            await sendMessage({ companyId, fromUserId, toUserId, message: `msg-${i}` })
          }

          // incrementUnread should have been called exactly N times, each for the recipient
          expect(chatQueries.incrementUnread).toHaveBeenCalledTimes(n)
          for (let i = 0; i < n; i++) {
            expect(chatQueries.incrementUnread.mock.calls[i]).toEqual([toUserId, fromUserId, companyId])
          }
        },
      ),
      { numRuns: 50 },
    )
  })

  // ─── DM: Reset to zero ──────────────────────────────────────────────────

  it('DM: resetting unread calls resetUnread for the conversation', async () => {
    const { resetUnreadCounts } = await import('./chatService.js')

    await fc.assert(
      fc.asyncProperty(uuidArb, uuidArb, uuidArb, async (userId, otherUserId, companyId) => {
        vi.resetAllMocks()
        chatQueries.resetUnread.mockResolvedValue(undefined)

        await resetUnreadCounts({ userId, otherUserId, companyId })

        expect(chatQueries.resetUnread).toHaveBeenCalledTimes(1)
        expect(chatQueries.resetUnread).toHaveBeenCalledWith(userId, otherUserId, companyId)
      }),
      { numRuns: 50 },
    )
  })

  // ─── DM: Conversation isolation ─────────────────────────────────────────

  it('DM: unread increments for different conversations do not interfere', async () => {
    const { sendMessage } = await import('./chatService.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        uuidArb,
        uuidArb,
        uuidArb,
        messageCountArb,
        messageCountArb,
        async (companyId, fromUserId, toUserA, toUserB, nA, nB) => {
          vi.resetAllMocks()
          chatQueries.isChatEnabled.mockResolvedValue(true)
          chatQueries.insertChatEvent.mockResolvedValue({ id: 'evt-1' })
          chatQueries.insertMessage.mockResolvedValue({ id: 'msg-1' })
          chatQueries.incrementUnread.mockResolvedValue(undefined)

          // Send nA messages to userA
          for (let i = 0; i < nA; i++) {
            await sendMessage({ companyId, fromUserId, toUserId: toUserA, message: `a-${i}` })
          }
          // Send nB messages to userB
          for (let i = 0; i < nB; i++) {
            await sendMessage({ companyId, fromUserId, toUserId: toUserB, message: `b-${i}` })
          }

          expect(chatQueries.incrementUnread).toHaveBeenCalledTimes(nA + nB)

          // First nA calls should be for toUserA
          const callsForA = chatQueries.incrementUnread.mock.calls.slice(0, nA)
          for (const call of callsForA) {
            expect(call).toEqual([toUserA, fromUserId, companyId])
          }

          // Next nB calls should be for toUserB
          const callsForB = chatQueries.incrementUnread.mock.calls.slice(nA)
          for (const call of callsForB) {
            expect(call).toEqual([toUserB, fromUserId, companyId])
          }
        },
      ),
      { numRuns: 50 },
    )
  })

  // ─── Group: Broadcast to all members except sender ──────────────────────

  it('Group: sending a group message increments unread for all members except sender', async () => {
    const { sendGroupMessage } = await import('./chatService.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        uuidArb,
        groupMembersArb,
        async (groupId, companyId, memberIds) => {
          const senderId = memberIds[0]

          vi.resetAllMocks()
          chatQueries.isGroupMember.mockResolvedValue(true)
          chatQueries.insertGroupMessage.mockResolvedValue({ id: 'gmsg-1', group_id: groupId })
          chatQueries.incrementGroupUnread.mockResolvedValue(undefined)
          chatQueries.findGroupById.mockResolvedValue({ id: groupId, company_id: companyId })
          chatQueries.insertChatEvent.mockResolvedValue({ id: 'evt-1' })

          await sendGroupMessage({ groupId, fromUserId: senderId, message: 'hello' })

          // incrementGroupUnread is called once with (groupId, senderId)
          // The DB query itself handles broadcasting to all members except sender
          expect(chatQueries.incrementGroupUnread).toHaveBeenCalledTimes(1)
          expect(chatQueries.incrementGroupUnread).toHaveBeenCalledWith(groupId, senderId)
        },
      ),
      { numRuns: 50 },
    )
  })

  // ─── Group: Reset to zero ───────────────────────────────────────────────

  it('Group: resetting group unread calls resetGroupUnread', async () => {
    const { resetUnreadCounts } = await import('./chatService.js')

    await fc.assert(
      fc.asyncProperty(uuidArb, uuidArb, uuidArb, async (userId, groupId, companyId) => {
        vi.resetAllMocks()
        chatQueries.resetGroupUnread.mockResolvedValue(undefined)

        await resetUnreadCounts({ userId, groupId, companyId })

        expect(chatQueries.resetGroupUnread).toHaveBeenCalledTimes(1)
        expect(chatQueries.resetGroupUnread).toHaveBeenCalledWith(userId, groupId)
      }),
      { numRuns: 50 },
    )
  })

  // ─── Support: Bidirectional unread ──────────────────────────────────────

  it('Support: support→client message increments unread for the client', async () => {
    const { sendSupportMessage } = await import('./chatService.js')

    await fc.assert(
      fc.asyncProperty(uuidArb, uuidArb, uuidArb, async (companyId, staffUserId, clientUserId) => {
        vi.resetAllMocks()
        chatQueries.isChatEnabled.mockResolvedValue(true)
        chatQueries.findSupportChatConfig.mockResolvedValue({ enabled: true, staff_ids: [staffUserId] })
        chatQueries.insertSupportMessage.mockResolvedValue({ id: 'smsg-1' })
        chatQueries.incrementSupportUnread.mockResolvedValue(undefined)
        chatQueries.insertChatEvent.mockResolvedValue({ id: 'evt-1' })

        await sendSupportMessage({
          companyId,
          fromUserId: staffUserId,
          isFromSupport: true,
          clientUserId,
          message: 'help response',
        })

        // Should increment unread for the client
        expect(chatQueries.incrementSupportUnread).toHaveBeenCalledTimes(1)
        expect(chatQueries.incrementSupportUnread).toHaveBeenCalledWith(clientUserId, companyId)
      }),
      { numRuns: 50 },
    )
  })

  it('Support: client→support message increments unread for all support staff', async () => {
    const { sendSupportMessage } = await import('./chatService.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        uuidArb,
        fc.uniqueArray(fc.uuid(), { minLength: 1, maxLength: 5 }),
        async (companyId, clientUserId, staffIds) => {
          vi.resetAllMocks()
          chatQueries.isChatEnabled.mockResolvedValue(true)
          chatQueries.findSupportChatConfig.mockResolvedValue({ enabled: true, staff_ids: staffIds })
          chatQueries.insertSupportMessage.mockResolvedValue({ id: 'smsg-1' })
          chatQueries.incrementSupportUnread.mockResolvedValue(undefined)
          chatQueries.insertChatEvent.mockResolvedValue({ id: 'evt-1' })

          await sendSupportMessage({
            companyId,
            fromUserId: clientUserId,
            isFromSupport: false,
            clientUserId,
            message: 'help request',
          })

          // Should increment unread for each staff member
          expect(chatQueries.incrementSupportUnread).toHaveBeenCalledTimes(staffIds.length)
          for (let i = 0; i < staffIds.length; i++) {
            expect(chatQueries.incrementSupportUnread).toHaveBeenCalledWith(staffIds[i], companyId)
          }
        },
      ),
      { numRuns: 50 },
    )
  })

  // ─── Support: Reset to zero ─────────────────────────────────────────────

  it('Support: resetting support unread calls resetSupportUnread', async () => {
    const { resetUnreadCounts } = await import('./chatService.js')

    await fc.assert(
      fc.asyncProperty(uuidArb, uuidArb, async (userId, companyId) => {
        vi.resetAllMocks()
        chatQueries.resetSupportUnread.mockResolvedValue(undefined)

        await resetUnreadCounts({ userId, companyId, support: true })

        expect(chatQueries.resetSupportUnread).toHaveBeenCalledTimes(1)
        expect(chatQueries.resetSupportUnread).toHaveBeenCalledWith(userId, companyId)
      }),
      { numRuns: 50 },
    )
  })
})
