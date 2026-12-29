-- 「关注 TA 的 UP 主」按粉丝数取前几名，带上 fans 后只读索引、不回表。
-- 2026-12-29 已在生产库用 CREATE UNIQUE INDEX CONCURRENTLY 建好；这里的写法用于新环境。
CREATE UNIQUE INDEX IF NOT EXISTS author_search_mv_mid_fans
  ON author_search_mv (mid) INCLUDE (fans);
