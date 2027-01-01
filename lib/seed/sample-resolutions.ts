import type { SnapshotResolution } from "@/lib/state/types";

type Seed = Omit<SnapshotResolution, "id"> & { id: string };

function row(
  n: number,
  personId: SnapshotResolution["personId"],
  category: SnapshotResolution["category"],
  slot: number,
  text: string,
  emoji: string,
  progress: number,
): Seed {
  return {
    id: `b${String(n).padStart(7, "0")}-2027-4111-8111-${String(n).padStart(12, "0")}`,
    personId,
    category,
    slot,
    text,
    emoji,
    progress,
    externalId: `res-sample-${personId}-${category}-${slot}`,
  };
}

/** Alex sample board matching the approved mockup. Andreea and Zian start empty until Panou writes via MCP. */
export const sampleResolutions: SnapshotResolution[] = [
  row(1, "alex", "personal", 1, "Citesc 12 cărți", "📚", 10),
  row(2, "alex", "personal", 2, "Două alergări săptămânal", "🏃", 5),
  row(3, "alex", "personal", 3, "Învăț o abilitate nouă", "🧩", 100),
  row(4, "alex", "personal", 4, "Desenez în weekend", "🎨", 0),
  row(5, "alex", "personal", 5, "Explorăm locuri noi", "🥾", 15),
  row(6, "alex", "profesional", 1, "Notez idei noi", "💡", 20),
  row(7, "alex", "profesional", 2, "Urmez un curs nou", "🎓", 10),
  row(8, "alex", "profesional", 3, "Construiesc un proiect", "🛠️", 5),
  row(9, "alex", "profesional", 4, "Învăț instrumente noi", "💻", 15),
  row(10, "alex", "profesional", 5, "Împărtășesc cunoștințe", "🤝", 0),
  row(11, "alex", "familial", 1, "Seară de jocuri în familie", "🎲", 20),
  row(12, "alex", "familial", 2, "Gătim împreună", "🍳", 10),
  row(13, "alex", "familial", 3, "Facem picnicuri", "🌳", 0),
  row(14, "alex", "familial", 4, "Seri de film împreună", "🎬", 15),
  row(15, "alex", "familial", 5, "Creez albumul familiei", "📷", 5),
];

/** Mockup boards for Andreea and Zian. Not seeded; used to check those pages. */
export const mockupResolutions: SnapshotResolution[] = [
  row(16, "andreea", "personal", 1, "Citesc o carte pe lună", "📚", 10),
  row(17, "andreea", "personal", 2, "Cresc flori în grădină", "🌷", 100),
  row(18, "andreea", "personal", 3, "Învăț să cânt la pian", "🎹", 5),
  row(19, "andreea", "personal", 4, "Înot în fiecare săptămână", "🏊", 0),
  row(20, "andreea", "personal", 5, "Pictez un tablou", "🖌️", 15),
  row(21, "andreea", "profesional", 1, "Particip la un atelier", "🎓", 15),
  row(22, "andreea", "profesional", 2, "Dezvolt o idee creativă", "💡", 10),
  row(23, "andreea", "profesional", 3, "Țin o prezentare", "🗣️", 0),
  row(24, "andreea", "profesional", 4, "Lucrez cu echipa", "🤝", 20),
  row(25, "andreea", "profesional", 5, "Împărtășesc idei", "📝", 5),
  row(26, "andreea", "familial", 1, "Seară de jocuri în familie", "🎲", 20),
  row(27, "andreea", "familial", 2, "Facem prăjituri împreună", "🧁", 100),
  row(28, "andreea", "familial", 3, "Plimbări cu bicicleta", "🚲", 0),
  row(29, "andreea", "familial", 4, "O escapadă în natură", "🏕️", 5),
  row(30, "andreea", "familial", 5, "Seri de film împreună", "🎬", 10),
  row(31, "zian", "personal", 1, "Citesc 12 cărți", "📚", 10),
  row(32, "zian", "personal", 2, "Construiesc un robot", "🤖", 20),
  row(33, "zian", "personal", 3, "Joc fotbal cu prietenii", "⚽", 15),
  row(34, "zian", "personal", 4, "Învăț cântece la chitară", "🎸", 0),
  row(35, "zian", "personal", 5, "Desenez benzi desenate", "🎨", 5),
  row(36, "zian", "profesional", 1, "Rezolv probleme noi", "🧮", 15),
  row(37, "zian", "profesional", 2, "Fac un experiment", "🔬", 100),
  row(38, "zian", "profesional", 3, "Scriu un joc simplu", "💻", 5),
  row(39, "zian", "profesional", 4, "Învăț despre alte țări", "🌍", 10),
  row(40, "zian", "profesional", 5, "Particip la un concurs", "🏆", 0),
  row(41, "zian", "familial", 1, "Seară de jocuri în familie", "🎲", 20),
  row(42, "zian", "familial", 2, "Gătim împreună", "🍳", 5),
  row(43, "zian", "familial", 3, "Facem un puzzle mare", "🧩", 10),
  row(44, "zian", "familial", 4, "Plantăm ceva împreună", "🌱", 0),
  row(45, "zian", "familial", 5, "Seri de film împreună", "🎬", 15),
];
