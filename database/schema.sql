CREATE TABLE IF NOT EXISTS training_topics (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 company VARCHAR(200) NOT NULL,
 speaker VARCHAR(200) NOT NULL,
 topic_key VARCHAR(200) NOT NULL,
 title TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_training_company ON training_topics (lower(company), topic_key);