# Next.js Starter (Copy/Paste)

This folder contains templates to bootstrap AI Grid in a Next.js (Pages Router) app.

## 1. Copy templates into your app

Rename each `*.example` file to its real extension while copying:

- `docs/examples/nextjs/.env.local.example` -> `.env.local`
- `docs/examples/nextjs/pages/ai-grid-demo.tsx.example` -> `pages/ai-grid-demo.tsx`
- `docs/examples/nextjs/pages/api/ai/providers.ts.example` -> `pages/api/ai/providers.ts`
- `docs/examples/nextjs/pages/api/ai/grid-command.ts.example` -> `pages/api/ai/grid-command.ts`
- `docs/examples/nextjs/pages/api/ai/grid-insights.ts.example` -> `pages/api/ai/grid-insights.ts`
- `docs/examples/nextjs/pages/api/ai/grid-rule-suggestions.ts.example` -> `pages/api/ai/grid-rule-suggestions.ts`

## 2. Install

```bash
npm install @rg-grid/rg-grid
```

## 3. Start

```bash
npm run dev
```

Open: `/ai-grid-demo`

## Notes

- Provider list is plugin-style via `AI_GRID_PROVIDER_PLUGINS` JSON.
- Only configure API keys for providers you actually use.
- The route templates sanitize provider/model selection and parse JSON responses safely.
