// 互关图：文件格式见 scripts/build-mutual-graph.py。节点下标按粉丝数从多到少排
const MAGIC = 0x5A_52_4D_47
const VERSION = 1
const HEADER_BYTES = 16

export interface MutualGraph {
  mids: Float64Array
  offsets: Int32Array
  neighbors: Int32Array
  indexByMid: Map<number, number>
}

export interface MutualPaths {
  degree: number
  /** 最短路径一共有几条 */
  pathCount: number
  /** 其中几条，每条从起点到终点，元素是 mid */
  paths: number[][]
}

export function parseMutualGraph(buffer: ArrayBuffer): MutualGraph {
  const [magic, version, nodeCount = 0, neighborCount = 0] = new Int32Array(buffer, 0, 4)
  if (magic !== MAGIC || version !== VERSION) {
    throw new Error('Unrecognized mutual graph file.')
  }
  const offsetsStart = HEADER_BYTES + nodeCount * 8
  const neighborsStart = offsetsStart + (nodeCount + 1) * 4
  const mids = new Float64Array(buffer, HEADER_BYTES, nodeCount)
  const indexByMid = new Map<number, number>()
  for (const [index, mid] of mids.entries()) {
    indexByMid.set(mid, index)
  }
  return {
    mids,
    offsets: new Int32Array(buffer, offsetsStart, nodeCount + 1),
    neighbors: new Int32Array(buffer, neighborsStart, neighborCount),
    indexByMid,
  }
}

export function countMutuals({ offsets }: MutualGraph, index: number | undefined): number {
  return index === undefined ? 0 : offsets[index + 1]! - offsets[index]!
}

/**
 * 两个节点之间的最短互关路径，不连通时为 null。
 * 每条路径的第一个中间人都不同，各步都优先走粉丝最多的人。
 */
export function findMutualPaths(graph: MutualGraph, from: number, to: number, limit: number): MutualPaths | null {
  // 将近一半的节点没有互关，不必把整张图走一遍
  if (countMutuals(graph, from) === 0 || countMutuals(graph, to) === 0) {
    return null
  }
  const { mids, offsets, neighbors } = graph
  // 从终点往外一层层扩，记下每个节点离终点几步、有几种走法
  const distances = new Int32Array(mids.length).fill(-1)
  const ways = new Float64Array(mids.length)
  distances[to] = 0
  ways[to] = 1
  const queue = [to]
  for (let head = 0; head < queue.length; head += 1) {
    const node = queue[head]!
    // 轮到起点时，离终点更近的节点都处理完了，走法数已经算全
    if (node === from) {
      break
    }
    for (let edge = offsets[node]!; edge < offsets[node + 1]!; edge += 1) {
      const next = neighbors[edge]!
      if (distances[next] === -1) {
        distances[next] = distances[node]! + 1
        queue.push(next)
      }
      if (distances[next] === distances[node]! + 1) {
        ways[next]! += ways[node]!
      }
    }
  }

  const degree = distances[from]!
  if (degree < 0) {
    return null
  }

  // 邻接表里粉丝多的在前，取第一个离终点更近的就行
  function closer(node: number, max: number): number[] {
    const found: number[] = []
    for (let edge = offsets[node]!; edge < offsets[node + 1]! && found.length < max; edge += 1) {
      const next = neighbors[edge]!
      if (distances[next] === distances[node]! - 1) {
        found.push(next)
      }
    }
    return found
  }

  const paths = closer(from, limit).map((first) => {
    const path = [from, first]
    let node = first
    while (node !== to) {
      node = closer(node, 1)[0]!
      path.push(node)
    }
    return path.map(index => mids[index]!)
  })
  return { degree, pathCount: ways[from]!, paths }
}
