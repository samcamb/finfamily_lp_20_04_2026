---
name: Trocar bot do Telegram
description: Checklist completo para mudar o bot do Telegram conectado ao FinFamily (frontend + n8n)
type: feature
---

## Onde o bot é referenciado

- **Frontend**: única fonte da verdade é `TELEGRAM_BOT_NAME` em `src/lib/constants.ts`. Importado por `TelegramAlert.tsx` e `ProfileSettings.tsx` para gerar deep link `https://t.me/{BOT}?start={user.id}`.
- **n8n** (externo): faz a conexão real com o Telegram. Recebe webhook do Telegram e chama nossas Edge Functions `connect-telegram` e `n8n-transaction-handler`.
- **Edge Functions**: validam o header `x-webhook-secret` contra o secret `N8N_WEBHOOK_SECRET` no Supabase. Não conhecem o nome do bot.

## Para trocar de bot, o usuário precisa fornecer:

1. **Username do novo bot** (sem `@`, ex: `MeuNovoBot`) — atualizo `TELEGRAM_BOT_NAME` em `src/lib/constants.ts`.
2. **Bot Token novo** (do BotFather) — vai apenas no n8n (não fica no nosso código). Usado pelo n8n para responder mensagens do Telegram.
3. **Webhook secret** (se mudar) — atualiza-se via secrets do Supabase (`N8N_WEBHOOK_SECRET`).
4. **Confirmar URLs do n8n** apontam para:
   - `https://rrjwanwjoupysmxoxuna.supabase.co/functions/v1/connect-telegram` (deep link `/start <user_id>`)
   - `https://rrjwanwjoupysmxoxuna.supabase.co/functions/v1/n8n-transaction-handler` (mensagens normais, foto, áudio)

## Fluxo de migração

1. Criar novo bot no @BotFather → guardar BOT TOKEN.
2. No n8n, atualizar credencial do Telegram com novo TOKEN.
3. (Opcional) Rodar `setWebhook` do novo bot apontando pro n8n.
4. Atualizar `TELEGRAM_BOT_NAME` no código.
5. Pedir para todos usuários reconectarem (Perfil → Desconectar Telegram → Conectar Agora).
