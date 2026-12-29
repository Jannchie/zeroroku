import type { MutualGraph } from '~~/lib/mutual-graph'
import { readFile, stat } from 'node:fs/promises'
import * as path from 'node:path'
import * as process from 'node:process'
import { parseMutualGraph } from '~~/lib/mutual-graph'
import { createSwrCache } from '~~/server/utils/swr-cache'

// 由 scripts/build-mutual-graph.sh 定期生成
const GRAPH_PATH = path.resolve(process.cwd(), 'data/mutual-graph.bin')
const CHECK_INTERVAL_MS = 10 * 60_000

let loaded: { graph: MutualGraph, modifiedAt: number } | null = null

const getGraph = createSwrCache(CHECK_INTERVAL_MS, async () => {
  const { mtimeMs } = await stat(GRAPH_PATH)
  if (loaded?.modifiedAt !== mtimeMs) {
    const file = await readFile(GRAPH_PATH)
    // 复制一份，保证数据从缓冲区开头算起、按 8 字节对齐
    loaded = { graph: parseMutualGraph(new Uint8Array(file).buffer), modifiedAt: mtimeMs }
  }
  return loaded.graph
})

/** 内存里的互关图，文件更新后十分钟左右换上新的 */
export function getMutualGraph(): Promise<MutualGraph> {
  return getGraph('graph')
}
