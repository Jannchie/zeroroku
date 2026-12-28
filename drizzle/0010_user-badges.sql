-- 人工发放的徽章（如赞助者）。按注册年份得到的徽章由 created_at 算出，不在这里。
CREATE TABLE IF NOT EXISTS user_badges (
  user_id BIGINT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  badge TEXT NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  note TEXT,
  PRIMARY KEY (user_id, badge)
);
