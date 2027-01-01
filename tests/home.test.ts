import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { active } from "@/lib/agent/model";
import { MemoryStore } from "@/lib/agent/memory";
import { executeTool } from "@/lib/agent/tools";
import { availability } from "@/lib/state/availability";
import { sampleSnapshot } from "@/lib/state/sample";
import { buildTvState } from "@/lib/state/build";
import { averageProgress, daysLeftInYear } from "@/lib/resolutions/family";
import { mockupResolutions } from "@/lib/seed/sample-resolutions";
import { projectHome } from "@/lib/views/resolutions";

const noon = new Date("2027-01-01T10:00:00.000Z");

describe("home resolutions board", () => {
  it("projects yearly rings from filled items and skips empty slots", () => {
    const snapshot = sampleSnapshot(noon);
    const home = projectHome(snapshot, noon);
    const alex = home.people.find((person) => person.id === "alex");
    assert.equal(home.people.length, 1);
    assert.equal(alex?.total, 15);
    assert.equal(alex?.done, 1);
    assert.equal(alex?.doneLabel, "🎉 1 rezoluție finalizată din 15");
    assert.equal(home.people.some((person) => person.id === "andreea" || person.id === "zian"), false);
    assert.equal(home.daysLeft, 364);
    assert.equal(home.daysLeftLabel, "Mai sunt 364 de zile din 2027");
    assert.equal(home.sample, true);
    assert.equal(home.emptyLabel, null);

    snapshot.resolutions = [...snapshot.resolutions, ...mockupResolutions];
    const full = projectHome(snapshot, noon);
    const andreea = full.people.find((person) => person.id === "andreea");
    const zian = full.people.find((person) => person.id === "zian");
    assert.equal(full.people.length, 3);
    assert.equal(andreea?.total, 21);
    assert.equal(andreea?.emoji, "🦁");
    assert.equal(andreea?.done, 2);
    assert.equal(zian?.columns.find((column) => column.id === "profesional")?.label, "Școală");
    assert.equal(zian?.total, 15);

    snapshot.resolutions = snapshot.resolutions.filter((row) => !(row.personId === "alex" && row.category === "personal" && row.slot === 5));
    const withGap = projectHome(snapshot, noon).people.find((person) => person.id === "alex");
    assert.equal(withGap?.columns[0]?.cards[4]?.empty, true);
    assert.equal(withGap?.columns[0]?.cards[4]?.text, "");
    const personalFilled = [10, 5, 100, 0];
    assert.equal(withGap?.columns[0]?.percent, averageProgress(personalFilled));
  });

  it("shows a friendly page when nobody has a resolution", () => {
    const snapshot = sampleSnapshot(noon);
    snapshot.resolutions = [];
    const home = projectHome(snapshot, noon);
    assert.equal(home.people.length, 0);
    assert.equal(home.emptyLabel, "Rezoluțiile vin în curând 🎆");
  });

  it("keeps Acasă in rotation even when lists are empty", () => {
    const snapshot = sampleSnapshot(noon);
    snapshot.tasks = [];
    snapshot.shopping = [];
    snapshot.messages = [];
    snapshot.resolutions = [];
    assert.equal(availability(snapshot, noon).home.empty, false);
  });

  it("renders the home view from the sample snapshot", () => {
    const state = buildTvState(sampleSnapshot(noon), noon, "home");
    assert.equal(state.home?.people.length, 1);
    assert.equal(state.home?.people[0]?.id, "alex");
    assert.ok((state.home?.people[0]?.columns.length ?? 0) === 3);
  });

  it("counts remaining 2027 days in Europe/Bucharest", () => {
    assert.equal(daysLeftInYear({ year: 2027, month: 1, day: 1 }), 364);
    assert.equal(daysLeftInYear({ year: 2027, month: 12, day: 31 }), 0);
  });
});

describe("home agent tools", () => {
  it("upserts, updates progress, and documents resolution tools in get_schema", async () => {
    const store = new MemoryStore();
    const created = await executeTool(
      "upsert_resolution",
      {
        externalId: "res-alex-carti",
        personId: "alex",
        category: "personal",
        text: "Citesc 12 cărți",
        emoji: "📚",
        progress: 10,
        order: 1,
      },
      { store, now: noon },
    );
    assert.equal(created.ok, true);
    const again = await executeTool(
      "upsert_resolution",
      {
        externalId: "res-alex-carti",
        personId: "alex",
        category: "personal",
        text: "Citesc 12 cărți",
        progress: 20,
        order: 1,
      },
      { store, now: noon },
    );
    assert.equal(again.ok, true);
    assert.equal(active(await store.resolutions()).length, 1);
    assert.equal(active(await store.resolutions())[0]?.progress, 20);

    const progressed = await executeTool(
      "set_resolution_progress",
      { externalId: "res-alex-carti", progress: 100 },
      { store, now: noon },
    );
    assert.equal(progressed.ok, true);
    assert.equal(active(await store.resolutions())[0]?.progress, 100);

    const schema = await executeTool("get_schema", {}, { store, now: noon });
    assert.equal(schema.ok, true);
    const body = schema.schema as {
      home?: {
        viewId?: string;
        textLimit?: { perLine?: number; max?: number };
        tools?: {
          upsert_resolution?: unknown;
          set_resolution_progress?: unknown;
          delete_resolution?: unknown;
          upsert_task?: unknown;
          upsert_message?: unknown;
        };
      };
    };
    assert.equal(body.home?.viewId, "home");
    assert.equal(body.home?.textLimit?.perLine, 26);
    assert.equal(body.home?.textLimit?.max, 26);

    const tooLong = await executeTool(
      "upsert_resolution",
      {
        externalId: "res-too-long",
        personId: "alex",
        category: "personal",
        text: "Acest text are mai mult de douăzeci și șase",
        progress: 0,
        order: 2,
      },
      { store, now: noon },
    );
    assert.equal(tooLong.ok, false);
    assert.ok(body.home?.tools?.upsert_resolution);
    assert.ok(body.home?.tools?.set_resolution_progress);
    assert.ok(body.home?.tools?.delete_resolution);
    assert.ok(body.home?.tools?.upsert_task);
    assert.ok(body.home?.tools?.upsert_message);

    const state = await executeTool("get_dashboard_state", {}, { store, now: noon });
    assert.equal(state.ok, true);
    const dash = state.state as { resolutions?: unknown[]; people?: { id: string }[] };
    assert.equal(dash.resolutions?.length, 1);
    assert.ok(dash.people?.some((person) => person.id === "andreea"));
    assert.ok(dash.people?.some((person) => person.id === "zian"));

    const removed = await executeTool("delete_resolution", { externalId: "res-alex-carti" }, { store, now: noon });
    assert.equal(removed.ok, true);
    assert.ok((await store.resolutions())[0]?.deletedAt);
  });

  it("still deletes tasks and shopping items the assistant owns", async () => {
    const store = new MemoryStore();
    await executeTool("upsert_task", { externalId: "task-test", text: "Sună medicul" }, { store, now: noon });
    await executeTool("shopping_add", { items: [{ text: "Ouă", externalId: "shop-oua" }] }, { store, now: noon });
    const dropTask = await executeTool("delete_task", { externalId: "task-test" }, { store, now: noon });
    assert.equal(dropTask.ok, true);
    assert.ok((await store.tasks())[0]?.deletedAt);
    const dropShop = await executeTool("shopping_delete", { externalIds: ["shop-oua"] }, { store, now: noon });
    assert.equal(dropShop.ok, true);
    assert.ok((await store.shopping())[0]?.deletedAt);
  });
});
