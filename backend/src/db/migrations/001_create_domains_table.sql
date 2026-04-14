CREATE TABLE IF NOT EXISTS domains (
  id BIGSERIAL PRIMARY KEY,
  domain TEXT NOT NULL,
  http_status INTEGER,
  lang VARCHAR(16),
  cms VARCHAR(64),
  is_forum BOOLEAN DEFAULT FALSE,
  checked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS domains_domain_uq ON domains(domain);
CREATE INDEX IF NOT EXISTS domains_cms_idx ON domains(cms);
CREATE INDEX IF NOT EXISTS domains_is_forum_idx ON domains(is_forum);
CREATE INDEX IF NOT EXISTS domains_http_status_idx ON domains(http_status);
CREATE INDEX IF NOT EXISTS domains_lang_idx ON domains(lang);
CREATE INDEX IF NOT EXISTS domains_cms_is_forum_idx ON domains(cms, is_forum);
CREATE INDEX IF NOT EXISTS domains_http_status_is_forum_idx ON domains(http_status, is_forum);
CREATE INDEX IF NOT EXISTS domains_lang_cms_idx ON domains(lang, cms);
CREATE INDEX IF NOT EXISTS domains_checked_at_idx ON domains(checked_at);
