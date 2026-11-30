import { setHeader } from 'h3'
import { onlineCounter } from '~~/server/utils/online-counter'

const HEARTBEAT_MS = 15_000

export default defineEventHandler(async (event): Promise<void> => {
  setHeader(event, 'Content-Type', 'text/event-stream; charset=utf-8')
  setHeader(event, 'Cache-Control', 'no-cache, no-transform')
  setHeader(event, 'Connection', 'keep-alive')
  setHeader(event, 'X-Accel-Buffering', 'no')

  const response = event.node.res
  response.flushHeaders?.()

  // Listen on the response before any await: if the client disconnects while the
  // session is being opened, a listener attached later would never fire and the
  // session would be kept alive forever by the touch timer.
  const closed = new Promise<void>((resolve) => {
    if (response.destroyed) {
      resolve()
      return
    }
    response.once('close', () => resolve())
    response.once('error', () => resolve())
  })
  const isClosed = () => response.writableEnded || response.destroyed

  let lastSent: number | null = null
  const sendCount = (count: number) => {
    if (lastSent === count || isClosed()) {
      return
    }
    lastSent = count
    response.write(`data: ${JSON.stringify({ count })}\n\n`)
  }

  const unsubscribe = onlineCounter.subscribe(sendCount)
  let session: { id: string, count: number }
  try {
    session = await onlineCounter.openSession()
  }
  catch (error) {
    unsubscribe()
    throw error
  }

  if (isClosed()) {
    unsubscribe()
    await onlineCounter.closeSession(session.id)
    return
  }
  sendCount(session.count)

  const keepAliveTimer = setInterval(() => {
    if (isClosed()) {
      return
    }
    response.write(':\n\n')
  }, HEARTBEAT_MS)

  const touchTimer = setInterval(() => {
    if (isClosed()) {
      return
    }
    void onlineCounter.touch(session.id)
  }, HEARTBEAT_MS)

  await closed
  clearInterval(keepAliveTimer)
  clearInterval(touchTimer)
  unsubscribe()
  await onlineCounter.closeSession(session.id)
})
