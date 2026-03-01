import { Type } from "@sinclair/typebox";

type NutrichatConfig = {
  apiUrl?: string;
  apiKey?: string;
};

function json(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

async function api(cfg: NutrichatConfig, path: string): Promise<unknown> {
  const res = await fetch(`${cfg.apiUrl}${path}`, {
    headers: { Authorization: `Bearer ${cfg.apiKey}` },
  });
  if (!res.ok) {
    const body = await res.text();
    return { error: `HTTP ${res.status}`, message: body };
  }
  const envelope = (await res.json()) as { success: boolean; data?: unknown; error?: string; message?: string };
  if (!envelope.success) return { error: envelope.error, message: envelope.message };
  return envelope.data;
}

export default function register(apiObj: { pluginConfig: unknown; registerTool: (...args: any[]) => void }) {
  const cfg = apiObj.pluginConfig as NutrichatConfig;

  if (!cfg.apiUrl || !cfg.apiKey) {
    console.warn("[nutrichat] Plugin not configured: missing apiUrl or apiKey");
    return;
  }

  // ============ MEALS ============

  apiObj.registerTool({
    name: "nutrichat_get_meals_today",
    description: "Get today's nutrition summary with calorie/macro totals and goal progress",
    parameters: Type.Object({}),
    async execute() {
      const data = await api(cfg, "/api/v1/summary/daily");
      return json(data);
    },
  });

  apiObj.registerTool({
    name: "nutrichat_get_meals_by_date",
    description: "Get all meals for a specific date",
    parameters: Type.Object({
      date: Type.String({ description: "Date in YYYY-MM-DD format" }),
    }),
    async execute(_id: string, params: { date: string }) {
      const data = await api(cfg, `/api/v1/meals?startDate=${params.date}T00:00:00&endDate=${params.date}T23:59:59&sortOrder=asc&limit=100`);
      return json(data);
    },
  });

  apiObj.registerTool({
    name: "nutrichat_get_meal_details",
    description: "Get full meal details including individual components (meal items with per-item macros)",
    parameters: Type.Object({
      meal_id: Type.String({ description: "Meal UUID" }),
    }),
    async execute(_id: string, params: { meal_id: string }) {
      const data = await api(cfg, `/api/v1/meals/${params.meal_id}`);
      return json(data);
    },
  });

  apiObj.registerTool({
    name: "nutrichat_daily_summary",
    description: "Get a daily nutrition summary with totals, goals, and daily breakdown for a date range",
    parameters: Type.Object({
      days: Type.Optional(Type.Number({ description: "Number of past days to include (default 7, max 30)" })),
    }),
    async execute(_id: string, params: { days?: number }) {
      const days = params.days ?? 7;
      const data = await api(cfg, `/api/v1/summary/daily?days=${days}`);
      return json(data);
    },
  });

  apiObj.registerTool({
    name: "nutrichat_search_meals",
    description: "Search meals by name across all history",
    parameters: Type.Object({
      query: Type.String({ description: "Search term for meal name" }),
      limit: Type.Optional(Type.Number({ description: "Max results (default 20)" })),
    }),
    async execute(_id: string, params: { query: string; limit?: number }) {
      const limit = params.limit ?? 20;
      const data = await api(cfg, `/api/v1/meals?search=${encodeURIComponent(params.query)}&limit=${limit}`);
      return json(data);
    },
  });

  apiObj.registerTool({
    name: "nutrichat_get_favorites",
    description: "Get your favorite meals",
    parameters: Type.Object({}),
    async execute() {
      const data = await api(cfg, "/api/v1/meals?isFavorite=true&limit=100&sortBy=name&sortOrder=asc");
      return json(data);
    },
  });

  apiObj.registerTool({
    name: "nutrichat_get_profile",
    description: "Get your nutrition profile and settings",
    parameters: Type.Object({}),
    async execute() {
      const data = await api(cfg, "/api/v1/profile");
      return json(data);
    },
  });

  apiObj.registerTool({
    name: "nutrichat_get_patterns",
    description: "Get eating patterns: logging streaks, top meals, and macro balance over a period",
    parameters: Type.Object({
      period: Type.Optional(Type.Number({ description: "Number of days to analyze (default 30)" })),
    }),
    async execute(_id: string, params: { period?: number }) {
      const period = params.period ?? 30;
      const data = await api(cfg, `/api/v1/patterns?period=${period}`);
      return json(data);
    },
  });
}
