CREATE TABLE bia_whatsapp_outbox (
  id bigserial PRIMARY KEY,
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);