export const RESOLUTION_YEAR = 2027;
export const RESOLUTION_DWELL_MS = 40_000;
export const RESOLUTION_TEXT_MAX = 26;
export const RESOLUTION_TEXT_LINE = 26;
export const RESOLUTION_SLOTS = 5;
export const RESOLUTION_TOTAL_SLOTS = 15;

export const RESOLUTION_PERSON_IDS = ["alex", "andreea", "zian"] as const;
export type ResolutionPersonId = (typeof RESOLUTION_PERSON_IDS)[number];

export const RESOLUTION_CATEGORIES = ["personal", "profesional", "familial"] as const;
export type ResolutionCategory = (typeof RESOLUTION_CATEGORIES)[number];

export type FamilyPerson = {
  id: ResolutionPersonId;
  name: string;
  color: string;
  emoji: string;
  panel: string;
  ring: string;
};

export const FAMILY_PEOPLE: FamilyPerson[] = [
  { id: "alex", name: "Alex", color: "#F5C542", emoji: "🚀", panel: "#FFD24A", ring: "#3B6CFF" },
  { id: "andreea", name: "Andreea", color: "#FF6BB5", emoji: "🦁", panel: "#FF7EBE", ring: "#3B6CFF" },
  { id: "zian", name: "Zian", color: "#3DDC97", emoji: "🧠", panel: "#4EE0B0", ring: "#3B6CFF" },
];

export function isResolutionPersonId(value: string): value is ResolutionPersonId {
  return (RESOLUTION_PERSON_IDS as readonly string[]).includes(value);
}

export function isResolutionCategory(value: string): value is ResolutionCategory {
  return (RESOLUTION_CATEGORIES as readonly string[]).includes(value);
}

export function familyPerson(id: string): FamilyPerson | null {
  return FAMILY_PEOPLE.find((person) => person.id === id) ?? null;
}

export function categoryLabel(personId: ResolutionPersonId, category: ResolutionCategory): string {
  if (category === "personal") return "Personal";
  if (category === "familial") return "Familial";
  return personId === "zian" ? "Școală" : "Profesional";
}

export function withFamilyPeople<T extends { id: string; name: string; color: string }>(people: T[]): T[] {
  const next = people.map((person) => ({ ...person }));
  for (const person of FAMILY_PEOPLE) {
    if (next.some((item) => item.id === person.id)) continue;
    next.push({ id: person.id, name: person.name, color: person.color } as T);
  }
  return next;
}

export function averageProgress(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((total, value) => total + value, 0);
  return Math.round(sum / values.length);
}

export function daysLeftInYear(nowParts: { year: number; month: number; day: number }, year = RESOLUTION_YEAR): number {
  if (nowParts.year > year) return 0;
  if (nowParts.year < year) {
    const current = Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day);
    return Math.round((Date.UTC(year, 11, 31) - current) / 86_400_000);
  }
  const end = Date.UTC(year, 11, 31);
  const current = Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day);
  return Math.max(0, Math.round((end - current) / 86_400_000));
}

export function completedLine(done: number, total = RESOLUTION_TOTAL_SLOTS): string {
  if (done === 1) return `🎉 1 rezoluție finalizată din ${total}`;
  if (done === 0) return `🎉 0 rezoluții finalizate din ${total}`;
  return `🎉 ${done} rezoluții finalizate din ${total}`;
}

export function daysLeftLine(days: number, year = RESOLUTION_YEAR): string {
  if (days === 1) return `Mai este 1 zi din ${year}`;
  if (days === 0) return `Ultima zi din ${year}`;
  return `Mai sunt ${days} de zile din ${year}`;
}

export function isSampleResolution(externalId: string | null | undefined): boolean {
  return Boolean(externalId && externalId.startsWith("res-sample-"));
}
