-- Secrets at rest: TOTP-Secrets und Webhook-/Automations-Tokens werden vom Server mit AES-256-GCM
-- (lib/crypto.ts, Präfix "enc1:") verschlüsselt. Altwerte im Klartext bleiben lesbar und werden beim Start
-- von lib/secretsAtRest.ts umgeschrieben. Webhooks werden nun per id gefunden und das Token zeitkonstant verglichen.
CREATE INDEX IF NOT EXISTS webhooks_channel ON webhooks (channel_id);
