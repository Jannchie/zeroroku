-- 用户在本站关注的 UP 主，和 B 站的关注（author_follows）无关。
CREATE TABLE IF NOT EXISTS user_follows (
  user_id BIGINT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  mid BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, mid)
);
