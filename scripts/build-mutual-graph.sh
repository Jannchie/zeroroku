#!/bin/bash
# 重新生成互关图 data/mutual-graph.bin；站点发现文件变了会自己重新载入。
# 要顺序读一遍 author_follows（约 15 GB，10 分钟左右）。关注列表 7 天才采完一轮，每周一 06:10 跑一次就够
set -euo pipefail
cd "$(dirname "$0")/.."
PYTHON="${PYTHON:-/root/hf-export/.venv/bin/python}"
work="$(mktemp -d /root/mutual-graph.XXXXXX)"
trap 'rm -rf "$work"' EXIT
mkdir -p data

export_csv() {
  docker exec bili-gazer-v2-db-1 psql -U postgres -d bilibili -v ON_ERROR_STOP=1 -qc "copy ($1) to stdout (format csv)"
}

echo "$(date '+%F %T') start"
export_csv "select mid, fans from author_search_mv" > "$work/fans.csv"
export_csv "select source, target from author_follows" | nice -n 15 zstd -q -1 -o "$work/edges.csv.zst"
nice -n 15 "$PYTHON" scripts/build-mutual-graph.py "$work/edges.csv.zst" "$work/fans.csv" data/mutual-graph.bin
echo "$(date '+%F %T') done"
