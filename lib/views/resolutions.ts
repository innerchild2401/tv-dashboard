import { ro } from "@/i18n/ro";
import {
  FAMILY_PEOPLE,
  RESOLUTION_CATEGORIES,
  RESOLUTION_PERSON_IDS,
  RESOLUTION_SLOTS,
  averageProgress,
  categoryLabel,
  completedLine,
  daysLeftInYear,
  daysLeftLine,
  familyPerson,
  isSampleResolution,
  type ResolutionCategory,
  type ResolutionPersonId,
} from "@/lib/resolutions/family";
import type { HomeModel, ResolutionCard, ResolutionColumn, ResolutionPersonPage, Snapshot } from "@/lib/state/types";
import { zonedParts } from "@/lib/time/bucharest";

export function projectHome(snapshot: Snapshot, now: Date): HomeModel {
  const people = RESOLUTION_PERSON_IDS.map((personId) => projectPerson(snapshot, personId)).filter(
    (person) => person.filled > 0,
  );
  const parts = zonedParts(now);
  const daysLeft = daysLeftInYear(parts);
  return {
    title: ro.resolutionsTitle,
    year: 2027,
    people,
    daysLeft,
    daysLeftLabel: daysLeftLine(daysLeft),
    cheer: ro.resolutionsCheer,
    sample: snapshot.resolutions.some((row) => isSampleResolution(row.externalId)),
    emptyLabel: people.length === 0 ? ro.resolutionsEmpty : null,
  };
}

function projectPerson(snapshot: Snapshot, personId: ResolutionPersonId): ResolutionPersonPage {
  const meta = familyPerson(personId)!;
  const rows = snapshot.resolutions.filter((row) => row.personId === personId);
  const columns = RESOLUTION_CATEGORIES.map((category) => projectColumn(personId, category, rows));
  const filled = columns.flatMap((column) => column.cards.filter((card) => !card.empty));
  const total = averageProgress(filled.map((card) => card.progress));
  const done = filled.filter((card) => card.progress >= 100).length;
  return {
    id: personId,
    name: meta.name,
    emoji: meta.emoji,
    color: meta.color,
    panel: meta.panel,
    ring: meta.ring,
    total,
    done,
    filled: filled.length,
    doneLabel: completedLine(done),
    progressLabel: ro.resolutionsProgress,
    columns,
  };
}

function projectColumn(
  personId: ResolutionPersonId,
  category: ResolutionCategory,
  rows: Snapshot["resolutions"],
): ResolutionColumn {
  const inCategory = rows.filter((row) => row.category === category);
  const cards: ResolutionCard[] = [];
  for (let slot = 1; slot <= RESOLUTION_SLOTS; slot += 1) {
    const row = inCategory.find((item) => item.slot === slot) ?? null;
    if (!row) {
      cards.push({
        id: `${personId}-${category}-${slot}`,
        slot,
        empty: true,
        text: "",
        emoji: "",
        progress: 0,
        done: false,
      });
      continue;
    }
    cards.push({
      id: row.id,
      slot,
      empty: false,
      text: row.text,
      emoji: row.emoji || "⭐",
      progress: clampProgress(row.progress),
      done: clampProgress(row.progress) >= 100,
    });
  }
  const filled = cards.filter((card) => !card.empty);
  return {
    id: category,
    label: categoryLabel(personId, category),
    percent: averageProgress(filled.map((card) => card.progress)),
    cards,
  };
}

function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function peopleSwitcher(activeId: string) {
  return FAMILY_PEOPLE.map((person, index) => ({
    id: person.id,
    name: person.name,
    emoji: person.emoji,
    active: person.id === activeId,
    index: index + 1,
  }));
}
