# AI Grid Component Quickstart

This package includes an optional component-based AI command layer on top of `RGGrid`.

Use:
- `AIEnhancedGrid` for just the command bar + AI behavior
- `AIGridExperience` for a full demo-ready shell (header, stats, prompt deck + grid)

## 1. Install

```bash
npm install @rg-grid/rg-grid
```

```ts
import "@rg-grid/rg-grid/styles.css";
```

## 2. Configure AI providers (plugin-style via env)

Define providers in one env variable so each app can decide its own LLM vendors/models.

```bash
AI_GRID_PROVIDER_PLUGINS='[
  {
    "id":"my-claude",
    "label":"Claude Sonnet",
    "kind":"anthropic",
    "models":["claude-sonnet-4-20250514"],
    "defaultModel":"claude-sonnet-4-20250514",
    "endpoint":"https://api.anthropic.com/v1/messages",
    "apiKeyEnvVar":"ANTHROPIC_API_KEY"
  },
  {
    "id":"my-openai",
    "label":"OpenAI",
    "kind":"openai-compatible",
    "models":["gpt-4o","gpt-4o-mini"],
    "defaultModel":"gpt-4o",
    "endpoint":"https://api.openai.com/v1/chat/completions",
    "apiKeyEnvVar":"OPENAI_API_KEY"
  },
  {
    "id":"my-gateway",
    "label":"Gateway",
    "kind":"openai-compatible",
    "models":["meta-llama/Llama-3.3-70B-Instruct"],
    "defaultModel":"meta-llama/Llama-3.3-70B-Instruct",
    "endpoint":"https://your-gateway.example.com/v1/chat/completions",
    "apiKeyEnvVar":"AI_GATEWAY_API_KEY"
  }
]'
AI_GRID_DEFAULT_PROVIDER=my-openai
```

Then set only the keys your configured providers require:

```bash
ANTHROPIC_API_KEY=...
OPENAI_API_KEY=...
AI_GATEWAY_API_KEY=...
```

## 3. Add API routes in your app

Add these routes:
- `/api/ai/providers`
- `/api/ai/grid-command`
- `/api/ai/grid-insights`
- `/api/ai/grid-rule-suggestions`

You can use the ready-to-copy templates here:
- `docs/examples/nextjs/README.md`
- `docs/examples/nextjs/pages/ai-grid-demo.tsx.example`
- `docs/examples/nextjs/pages/api/ai/*.ts.example`

## 4. Use the full experience component

```tsx
import { AIGridExperience } from "@rg-grid/rg-grid";
import type { Column } from "@rg-grid/rg-grid";

type Row = { id: number; company: string; region: string; mrr: number; status: string };

const columns: Column<Row>[] = [
  { key: "id", label: "ID", width: 70, sortable: true },
  { key: "company", label: "Company", sortable: true, showFilter: true },
  { key: "region", label: "Region", sortable: true, showFilter: true },
  { key: "mrr", label: "MRR", sortable: true, align: "right" },
  { key: "status", label: "Status", sortable: true, showFilter: true },
];

export default function Page({ data }: { data: Row[] }) {
  return (
    <AIGridExperience
      data={data}
      columns={columns}
      baseProps={{
        pagination: true,
        defaultPageSize: 25,
        sortable: true,
        resizable: true,
        theme: "light",
        showThemeSwitch: false,
        getRowId: (row) => row.id,
      }}
      endpoints={{
        providersPath: "/api/ai/providers",
        gridCommandPath: "/api/ai/grid-command",
        gridInsightsPath: "/api/ai/grid-insights",
        gridRuleSuggestionsPath: "/api/ai/grid-rule-suggestions",
      }}
      commandBarProps={{
        placeholder: 'Try "group by region" or "suggest rules"',
      }}
      aiUI={{
        showInsightsPanel: true,
        showRuleSuggestionsPanel: true,
      }}
    />
  );
}
```

## 5. Use only the grid AI layer

```tsx
import { AIEnhancedGrid } from "@rg-grid/rg-grid";

<AIEnhancedGrid
  data={data}
  columns={columns}
  baseProps={{ pagination: true, defaultPageSize: 20 }}
  endpoints={{ gridCommandPath: "/api/ai/grid-command" }}
  commandBarProps={{ showProviderSelector: false }}
/>;
```

## Prop model (high level)

- `AIGridExperience`:
  - `header`, `stats`, `promptGroups` are all prop-driven
  - `endpoints` allows custom API route paths
  - `commandBarProps` controls command bar behavior/labels
  - `aiUI` controls visibility of AI-specific panels
- `AIEnhancedGrid`:
  - accepts `endpoints`, `commandBarProps`, and `ui` settings
  - keeps all grid logic inside RGGrid public APIs (props/plugins)
