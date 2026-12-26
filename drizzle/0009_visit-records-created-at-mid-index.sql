-- 「大家都在看」按近 30 天统计访问次数，带上 mid 后只读索引、不回表。
-- 2026-12-26 已在生产库用 CREATE INDEX CONCURRENTLY 建好；这里的写法用于新环境，会锁表。
CREATE INDEX IF NOT EXISTS idx_author_visit_records_created_at_mid
  ON author_visit_records (created_at, mid);
