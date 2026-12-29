-- author_search_mv_mid_fans 也是 mid 的唯一索引，查询和 REFRESH ... CONCURRENTLY 都能用它，旧索引多余。
-- 2026-12-29 已在生产库用 DROP INDEX CONCURRENTLY 删除；这里的写法用于新环境。
DROP INDEX IF EXISTS author_search_mv_mid;
