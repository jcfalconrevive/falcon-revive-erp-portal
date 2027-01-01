# Falcon Revive ERP Portal

A clean ERP rebuild for Falcon Revive Auto Denting & Painting LLC.

## Scope

- Dashboard
- Customer and vehicle management
- PDR, painting, polishing and detailing estimators
- Quotations and job orders
- Job history and inventory
- Invoices, payments, expenses and accounting
- Staff management, reports and settings

## Principles

- No AI features, AI APIs, or AI integrations.
- Keep the interface responsive and professional with a light black, gold, silver and green automotive palette.
- Use Supabase for persistence after authentication, authorization and database policies are implemented and tested.
- The current dashboard is a demo preview with zeroed sample totals. Do not use it for live customer or financial records.

## Administrator access

The portal now has a single administrator sign-in screen. Configure these as server-side environment variables in the deployment platform (never commit them to Git):

- `ADMIN_USERNAME` — set to `admin`
- `ADMIN_PASSWORD` — set the administrator password privately
- `SESSION_SECRET` — a long, random secret (at least 32 random bytes)

Sessions are signed, stored in an HttpOnly cookie, and expire after 8 hours. The login code does not store credentials in browser storage. Until these environment variables are configured in Cloudflare, sign-in will return a configuration error.

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deployment

Cloudflare deployment configuration and production environment variables will be added after the app shell and database integration are validated. Never commit Supabase service-role keys or other secrets.
