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

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deployment

Cloudflare deployment configuration and production environment variables will be added after the app shell and database integration are validated. Never commit Supabase service-role keys or other secrets.
