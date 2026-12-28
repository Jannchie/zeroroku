import { createError } from 'h3'
import { isBlockedIp } from '~~/server/utils/ip-blocklist'

// 按文件名排在 client-ip.ts 之后，用它解析好的地址
export default defineEventHandler(async (event) => {
  if (await isBlockedIp(event.context.clientAddress)) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }
})
