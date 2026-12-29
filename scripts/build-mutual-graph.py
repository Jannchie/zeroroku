#!/usr/bin/env python3
"""由 author_follows 生成互关图文件，供 server/utils/mutual-graph.ts 载入。

用法：build-mutual-graph.py <edges.csv[.zst]> <fans.csv> <输出文件>
两个输入由 build-mutual-graph.sh 导出，列分别是 source,target 和 mid,fans。

文件格式（小端）：
  int32 × 4      magic, 版本, 节点数 N, 邻接数 M
  float64 × N    mid，按粉丝数从多到少排，下标越小粉丝越多
  int32 × (N+1)  每个节点的邻居在邻接表里的起始位置
  int32 × M      邻接表，存节点下标；每个节点内从小到大，也就是粉丝多的在前
节点是采到过关注列表的 UP 主，没有互关的也在内。
"""
import os
import sys

import duckdb
import numpy as np

MAGIC = 0x5A524D47
VERSION = 1
# 少于这个数说明导出不完整，不覆盖线上的旧文件
MIN_NODES = 100_000


def main(edges_path: str, fans_path: str, output_path: str) -> None:
    db = duckdb.connect()
    db.execute("set memory_limit='3GB'; set threads=2; set preserve_insertion_order=false")
    db.execute(f"set temp_directory='{os.path.dirname(os.path.abspath(output_path))}/duckdb-tmp'")
    db.execute(
        "create table edge as select * from read_csv(?, header=false, columns={'source': 'BIGINT', 'target': 'BIGINT'})",
        [edges_path],
    )
    db.execute(
        "create table fans as select * from read_csv(?, header=false, columns={'mid': 'BIGINT', 'fans': 'BIGINT'})",
        [fans_path],
    )
    db.execute("""
        create table node as
        select mid, (row_number() over (order by coalesce(fans, 0) desc, mid) - 1)::int as idx
        from (select distinct source as mid from edge) left join fans using (mid)
    """)
    mids = db.execute("select mid from node order by idx").fetchnumpy()["mid"]
    count = len(mids)
    if count < MIN_NODES:
        raise SystemExit(f"only {count} nodes, refusing to publish")

    # 每条边写成 (小下标, 大下标)：互关的两条边编码相同，排序后相邻
    codes = db.execute(f"""
        select least(a.idx, b.idx)::bigint * {count} + greatest(a.idx, b.idx) as code
        from edge
        join node a on a.mid = edge.source
        join node b on b.mid = edge.target
        where a.idx <> b.idx
    """).fetchnumpy()["code"]
    db.close()
    codes = np.sort(codes)
    pairs = codes[:-1][codes[1:] == codes[:-1]]
    low, high = pairs // count, pairs % count

    both = np.sort(np.concatenate([low * count + high, high * count + low]))
    source, target = both // count, both % count
    offsets = np.concatenate([[0], np.cumsum(np.bincount(source, minlength=count))])

    temp_path = f"{output_path}.tmp"
    with open(temp_path, "wb") as file:
        np.array([MAGIC, VERSION, count, len(target)], "<i4").tofile(file)
        mids.astype("<f8").tofile(file)
        offsets.astype("<i4").tofile(file)
        target.astype("<i4").tofile(file)
    os.replace(temp_path, output_path)
    print(f"nodes={count} mutual_pairs={len(pairs)}")


if __name__ == "__main__":
    main(*sys.argv[1:])
