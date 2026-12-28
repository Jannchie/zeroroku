import { readFile } from 'node:fs/promises'
import { BlockList, isIP } from 'node:net'
import path from 'node:path'
import process from 'node:process'
import { createSwrCache } from '~~/server/utils/swr-cache'

const RELOAD_MS = 10_000
const blocklistFile = path.resolve(process.cwd(), 'blocked-ips.txt')

function family(ip: string): 'ipv4' | 'ipv6' {
  return isIP(ip) === 6 ? 'ipv6' : 'ipv4'
}

function parseBlocklist(text: string): BlockList {
  const list = new BlockList()
  for (const line of text.split('\n')) {
    const entry = line.replace(/#.*/, '').trim()
    if (!entry) {
      continue
    }
    const [ip = '', prefix] = entry.split('/')
    try {
      if (prefix === undefined) {
        list.addAddress(ip, family(ip))
      }
      else {
        list.addSubnet(ip, Number(prefix), family(ip))
      }
    }
    catch {
      console.error(`Ignored invalid entry in ${blocklistFile}: ${entry}`)
    }
  }
  return list
}

const loadBlocklist = createSwrCache<BlockList>(RELOAD_MS, async () => {
  try {
    return parseBlocklist(await readFile(blocklistFile, 'utf8'))
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return new BlockList()
    }
    throw error
  }
})

/** 是否在运行目录的 blocked-ips.txt 里：每行一个 IP 或网段（CIDR），# 后是注释。改完约十秒生效，不用重启 */
export async function isBlockedIp(ip: string | undefined): Promise<boolean> {
  if (!ip || !isIP(ip)) {
    return false
  }
  return (await loadBlocklist('all')).check(ip, family(ip))
}
