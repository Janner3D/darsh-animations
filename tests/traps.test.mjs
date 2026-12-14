import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { checkTrapPart, trapKeys, trapParts } from "../module/scripts/core/traps.mjs";
import { TRAPS as JB2A } from "../module/scripts/data/jb2a.mjs";
import { BY_DAMAGE, TRAPS } from "../module/scripts/data/traps.mjs";

const file = path.resolve(import.meta.dirname, "../prive/docs/catalogue-blfx.json");
const names = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).map(c => c.name) : null;
const inCatalogue = name => names.includes(name) || names.some(n => n.startsWith(`${name}.`));

const all = [...Object.entries(TRAPS), ...Object.entries(BY_DAMAGE)]
  .flatMap(([key, parts]) => parts.map((p, i) => [`${key}[${i}]`, p]));

describe("table des pièges", () => {
  it("conserve les clés visuelles partagées", () => {
    for ( const id of ["dmgPoisonedDarts", "dmgFireCastingSt", "dmgFireballFungu", "dmgCollapsingRoo", "dmgFallingNetTra",
      "dmgHiddenPitTrap", "dmgPoisonedNeedl", "dmgQuicksandPit0", "dmgRollingStoneT", "dmgSpikedPitTrap"] ) {
      expect(TRAPS[id]?.length, id).toBeGreaterThan(0);
    }
  });
  it.each(all)("%s : forme", (label, part) => expect(checkTrapPart(part, label)).toEqual([]));
  it.skipIf(!names).each(all)("%s : animation et son au catalogue (prive/docs)", (_, part) => {
    expect(inCatalogue(part.animation), part.animation).toBe(true);
    if ( part.sound ) expect(inCatalogue(part.sound), part.sound).toBe(true);
  });
});

describe("choix des animations d'un piège", () => {
  it("clés : l'id, puis l'id de la source de compendium", () => {
    expect(trapKeys({ id: "abc", sourceId: "Compendium.dnd-dungeon-masters-guide.actors.Actor.dmgPoisonedDarts" }))
      .toEqual(["abc", "dmgPoisonedDarts"]);
    expect(trapKeys({ id: "dmgPoisonedDarts" })).toEqual(["dmgPoisonedDarts"]);
    expect(trapKeys({})).toEqual([]);
  });
  it("un piège du DMG importé sous un autre id garde ses animations", () => {
    expect(trapParts({ id: "x1", sourceId: "Compendium.dnd-dungeon-masters-guide.actors.Actor.dmgFallingNetTra" }, TRAPS, BY_DAMAGE))
      .toBe(TRAPS.dmgFallingNetTra);
  });
  it("sans entrée : l'impact du premier type de dégâts connu ; sans dégâts : rien", () => {
    expect(trapParts({ id: "maison", damageTypes: ["fire"] }, TRAPS, BY_DAMAGE)).toBe(BY_DAMAGE.fire);
    expect(trapParts({ id: "maison", damageTypes: ["weird", "cold"] }, TRAPS, BY_DAMAGE)).toBe(BY_DAMAGE.cold);
    expect(trapParts({ id: "maison" }, TRAPS, BY_DAMAGE)).toEqual([]);
  });
  it("refuse une partie mal formée", () => {
    expect(checkTrapPart({ at: "sky", animation: "x", delay: -1 }, "p")).toHaveLength(3);
  });
});

describe("2014 Loot trap activities", () => {
  it.each([
    ["falling-net", "dmgFallingNetTra"], ["fire-breathing-statue", "dmgFireCastingSt"],
    ["poison-needle", "dmgPoisonedNeedl"], ["poison-darts", "dmgPoisonedDarts"],
    ["rolling-sphere", "dmgRollingStoneT"], ["collapsing-roof", "dmgCollapsingRoo"],
    ["spiked-pit", "dmgSpikedPitTrap"], ["locking-pit", "dmgHiddenPitTrap"]
  ])("GM-supplied %s overrides generic damage on both backends", (identifier, key) => {
    for ( const table of [TRAPS, JB2A] ) {
      expect(trapParts({ identifier, damageTypes: ["fire"] }, table, BY_DAMAGE)).toBe(table[key]);
    }
  });
  it("recognizes an unversioned actor name when the activity has a generic identifier", () => {
    expect(trapParts({ identifier: "new-item", actorName: "Falling Net Trap" }, TRAPS, BY_DAMAGE)).toBe(TRAPS.dmgFallingNetTra);
    expect(trapParts({ identifier: "constructor", actorName: "Falling Net Maker" }, TRAPS, BY_DAMAGE)).toEqual([]);
  });
  it("excludes explicitly revised trap activities", async () => {
    const { TRAP_HOOK, playTrap } = await import("../module/scripts/runtime/traps.mjs");
    expect(playTrap({ actor: { system: { source: { rules: 2024 } } } }).skipped).toBeTruthy();
    expect(TRAP_HOOK).toBe("darsh-loot.trapFired");
    expect(playTrap({ actor: {}, activity: { item: { system: { source: { rules: "2024" } } } } }).skipped).toBeTruthy();
  });
});

it("animates a non-damaging GM-authored Loot trap once on its real target", async () => {
  const { registerTraps } = await import("../module/scripts/runtime/traps.mjs");
  const hooks = new Map();
  const play = vi.fn(), place = vi.fn();
  const recipe = TRAPS.dmgFallingNetTra[0];
  vi.stubGlobal("Hooks", { on: (name, callback) => hooks.set(name, callback) });
  vi.stubGlobal("game", { modules: new Map([["boss-loot-assets-premium", { active: true }]]), settings: { get: () => undefined } });
  vi.stubGlobal("Sequencer", { Database: { entryExists: name => name === recipe.animation } });
  vi.stubGlobal("Sequence", class {
    effect() { return this; }
    file() { return this; }
    atLocation(target) { place(target); return this; }
    scaleToObject() { return this; }
    play() { play(); }
  });
  try {
    registerTraps();
    const victim = { id: "victim" };
    const token = { object: victim };
    hooks.get("darsh-loot.trapFired")({
      actor: { id: "custom" }, activity: { type: "save", item: { system: { identifier: "falling-net", source: { rules: "2014" } } } },
      kind: "door", behavior: null, wall: {}, region: null, effectRegion: null, triggerer: { object: {} }, targets: [token, token]
    });
    expect(play).toHaveBeenCalledTimes(1);
    expect(place).toHaveBeenCalledExactlyOnceWith(victim);
  } finally { vi.unstubAllGlobals(); }
});
