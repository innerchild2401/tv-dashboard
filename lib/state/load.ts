import { readCalendarFetchedAt, readWeather, refreshDueIntegrations } from "@/lib/adapters/run";
import { createServiceClient, databaseConfigured } from "@/lib/db/server";
import { signPhotoMap } from "@/lib/photos/access";
import { hasRemoteMemory, memorySnapshot } from "@/lib/remote/memory";
import { cardSchema, configSchema } from "@/lib/schemas";
import { withFamilyPeople } from "@/lib/resolutions/family";
import { sampleConfig } from "@/lib/seed/sample-config";
import { sampleSnapshot } from "@/lib/state/sample";
import type { Snapshot, SnapshotCard, SnapshotMetric, SnapshotPriority } from "@/lib/state/types";
import { addDays, zonedParts, zonedTimeToUtc } from "@/lib/time/bucharest";

export async function loadSnapshot(now = new Date()): Promise<Snapshot> {
  if (!databaseConfigured()) {
    if (process.env.NODE_ENV === "development" && hasRemoteMemory()) {
      return memorySnapshot(now) ?? sampleSnapshot(now);
    }
    return sampleSnapshot(now);
  }
  try {
    await refreshDueIntegrations(now);
  } catch {
    // The last stored events and weather stay on screen.
  }
  return loadDatabaseSnapshot(now);
}

async function loadDatabaseSnapshot(now: Date): Promise<Snapshot> {
  const supabase = createServiceClient();
  const parts = zonedParts(now);
  const windowStart = zonedTimeToUtc({ ...addDays(parts, -45), hour: 0, minute: 0 }).toISOString();
  const windowEnd = zonedTimeToUtc({ ...addDays(parts, 45), hour: 23, minute: 59 }).toISOString();

  const [
    configResult,
    eventsResult,
    tasksResult,
    shoppingResult,
    messagesResult,
    resolutionsResult,
    cardsResult,
    spotlightsResult,
    recapsResult,
    prioritiesResult,
    metricsResult,
    inboxResult,
  ] = await Promise.all([
    supabase.from("config").select("*").eq("id", 1).maybeSingle(),
    supabase
      .from("events")
      .select("id, title, starts_at, ends_at, all_day, person_id")
      .is("deleted_at", null)
      .lte("starts_at", windowEnd)
      .gte("ends_at", windowStart)
      .order("starts_at"),
    supabase.from("tasks").select("id, text, done, assignee_id, due_date").is("deleted_at", null),
    supabase.from("shopping_items").select("id, text, qty, unit, category, checked").is("deleted_at", null),
    supabase
      .from("messages")
      .select("id, text, author, color, created_at")
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("resolutions")
      .select("id, person_id, category, slot, text, emoji, progress, external_id")
      .is("deleted_at", null)
      .order("person_id")
      .order("category")
      .order("slot"),
    supabase
      .from("cards")
      .select("id, view_id, kind, title, body, color, tilt, grid_col, grid_row, grid_col_span, grid_row_span, expires_at, pinned, source, locked, external_id, data")
      .eq("view_id", "vision")
      .is("deleted_at", null),
    supabase
      .from("spotlights")
      .select("id, title, kind, starts_at, note, pinned")
      .is("deleted_at", null)
      .order("starts_at"),
    supabase
      .from("recaps")
      .select("id, text, highlights, expires_at, created_at")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("priorities")
      .select("text, reason, due_at, expires_at, source, locked, updated_at")
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(10),
    supabase.from("metrics").select("key, value, previous, fetched_at, source").is("deleted_at", null),
    supabase.from("inbox_items").select("id").eq("status", "new").is("deleted_at", null),
  ]);

  if (
    configResult.error ||
    eventsResult.error ||
    tasksResult.error ||
    shoppingResult.error ||
    messagesResult.error ||
    resolutionsResult.error ||
    cardsResult.error ||
    spotlightsResult.error ||
    recapsResult.error ||
    prioritiesResult.error ||
    metricsResult.error ||
    inboxResult.error
  ) {
    throw new Error("Dashboard data is unavailable");
  }

  const parsedConfig = configSchema.safeParse({
    theme: configResult.data?.theme,
    people: configResult.data?.people,
    views: configResult.data?.views,
    pages: (configResult.data as { pages?: unknown } | null)?.pages ?? [],
    profiles: configResult.data?.profiles,
    quietHours: configResult.data?.quiet_hours,
    location: configResult.data?.location,
    rules: configResult.data?.rules,
  });
  const config = parsedConfig.success
    ? { ...parsedConfig.data, people: withFamilyPeople(parsedConfig.data.people) }
    : configSchema.parse(sampleConfig);

  const cards: SnapshotCard[] = [];
  for (const row of cardsResult.data ?? []) {
    const parsed = cardSchema.safeParse({
      id: row.id,
      viewId: row.view_id,
      kind: row.kind,
      title: row.title ?? undefined,
      body: row.body ?? undefined,
      color: row.color,
      tilt: Number(row.tilt),
      grid: {
        col: row.grid_col,
        row: row.grid_row,
        colSpan: row.grid_col_span,
        rowSpan: row.grid_row_span,
      },
      expiresAt: row.expires_at ?? undefined,
      pinned: row.pinned,
      source: row.source,
      locked: row.locked,
      externalId: row.external_id ?? undefined,
      data: isRecord(row.data) ? row.data : {},
    });
    if (!parsed.success) continue;
    cards.push({
      id: parsed.data.id,
      kind: parsed.data.kind,
      title: parsed.data.title ?? null,
      body: parsed.data.body ?? null,
      color: parsed.data.color,
      tilt: parsed.data.tilt,
      grid: parsed.data.grid,
      expiresAt: parsed.data.expiresAt ?? null,
      data: parsed.data.data,
      photoUrl: null,
    });
  }
  const signed = await signPhotoMap(
    cards.flatMap((card) => (typeof card.data.storagePath === "string" ? [card.data.storagePath] : [])),
  );
  for (const card of cards) {
    const path = card.data.storagePath;
    if (typeof path === "string") card.photoUrl = signed.get(path) ?? null;
  }

  const metrics = eventsToMetrics(metricsResult.data ?? []);
  const recapRow = (recapsResult.data ?? []).find((row) => !row.expires_at || new Date(row.expires_at).getTime() > now.getTime());
  const weather = await readWeather(supabase, config.location.name).catch(() => ({
    location: config.location.name,
    tempC: null,
    label: null,
    fetchedAt: null,
    hours: [],
  }));
  const calendarFetchedAt = await readCalendarFetchedAt(supabase).catch(() => null);

  return {
    config,
    events: (eventsResult.data ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      start: row.starts_at,
      end: row.ends_at,
      allDay: row.all_day,
      personId: row.person_id,
    })),
    tasks: (tasksResult.data ?? []).map((row) => ({
      id: row.id,
      text: row.text,
      done: row.done,
      assigneeId: row.assignee_id,
      dueDate: row.due_date,
    })),
    shopping: (shoppingResult.data ?? []).map((row) => ({
      id: row.id,
      text: row.text,
      qty: asNumber(row.qty),
      unit: row.unit,
      category: row.category,
      checked: row.checked,
    })),
    messages: (messagesResult.data ?? []).map((row) => ({
      id: row.id,
      text: row.text,
      author: row.author,
      color: row.color,
      createdAt: row.created_at,
    })),
    resolutions: (resolutionsResult.data ?? []).flatMap((row) => {
      if (row.person_id !== "alex" && row.person_id !== "andreea" && row.person_id !== "zian") return [];
      if (row.category !== "personal" && row.category !== "profesional" && row.category !== "familial") return [];
      return [
        {
          id: row.id,
          personId: row.person_id,
          category: row.category,
          slot: row.slot,
          text: row.text,
          emoji: row.emoji,
          progress: row.progress,
          externalId: row.external_id,
        },
      ];
    }),
    cards,
    spotlights: (spotlightsResult.data ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      kind: row.kind,
      startsAt: row.starts_at,
      note: row.note,
      pinned: row.pinned,
    })),
    recap: recapRow
      ? {
          id: recapRow.id,
          text: recapRow.text,
          highlights: Array.isArray(recapRow.highlights)
            ? recapRow.highlights.filter((item): item is string => typeof item === "string")
            : [],
          expiresAt: recapRow.expires_at,
        }
      : null,
    priorities: (prioritiesResult.data ?? []).map(
      (row): SnapshotPriority => ({
        text: row.text,
        reason: row.reason,
        dueAt: row.due_at,
        expiresAt: row.expires_at,
        source: row.source,
        locked: row.locked,
        updatedAt: row.updated_at,
      }),
    ),
    metrics,
    inboxWaiting: inboxResult.data?.length ?? 0,
    weather,
    calendarFetchedAt,
  };
}

function eventsToMetrics(
  rows: { key: string; value: number; previous: number | null; fetched_at: string; source: SnapshotMetric["source"] }[],
): SnapshotMetric[] {
  return rows.map((row) => ({
    key: row.key,
    value: asNumber(row.value),
    previous: row.previous === null ? null : asNumber(row.previous),
    fetchedAt: row.fetched_at,
    source: row.source,
  }));
}

function asNumber(value: number | string): number {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
