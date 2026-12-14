import { describe, expect, it } from "vitest";
import { activityNames, aliasCommand, applyParams, buildEntries, fingerprint, isOurs, mergeInto, slugify, TAG } from "../module/scripts/core/blfx.mjs";

// Un en-tête de modèle à la manière de ceux de BLFX (pas une copie : le leur est sous licence).
const TEMPLATE = [
  "const ANIMATION1 = 'blfx.a'; // commentaire",
  "const SCALE1 = 1;",
  "const ENABLED1 = false;",
  "const ANIMATION1_BIS = 'x';",
  "await new Sequence().play();"
].join("\n");

describe("slugify (celui de BLFX)", () => {
  it("retire les accents au lieu de les translittérer", () => {
    expect(slugify("Lame décapitante")).toBe("lame-dcapitante");
    expect(slugify("Rayon d'affaiblissement")).toBe("rayon-daffaiblissement");
    expect(slugify("  Coup   nécrotique ")).toBe("coup-ncrotique");
    expect(slugify(undefined)).toBe("");
  });
});

describe("applyParams", () => {
  it("remplace la valeur et garde le commentaire", () => {
    const out = applyParams(TEMPLATE, { ANIMATION1: "blfx.b", SCALE1: 2.5, ENABLED1: true });
    expect(out).toContain("const ANIMATION1 = 'blfx.b'; // commentaire");
    expect(out).toContain("const SCALE1 = 2.5;");
    expect(out).toContain("const ENABLED1 = true;");
    expect(out).toContain("const ANIMATION1_BIS = 'x';");
  });
  it("refuse un paramètre que le modèle ne déclare pas", () => {
    expect(() => applyParams(TEMPLATE, { SOUND9: "x" })).toThrow(/SOUND9/);
  });
  it("échappe les apostrophes", () => {
    expect(applyParams(TEMPLATE, { ANIMATION1: "l'a" })).toContain("const ANIMATION1 = 'l\\'a';");
  });
});

describe("aliasCommand", () => {
  it("appelle la macro de BLFX pour le type, la clé et le déclencheur", () => {
    const c = aliasCommand("weapon.claw", "afterAttack");
    expect(c).toContain('["weapon","claw","afterAttack"]');
    expect(c).toContain("animationMap.js");
    expect(() => new Function(`return (async () => { ${c} })`)).not.toThrow();
  });
  it("refuse un alias mal formé", () => {
    expect(() => aliasCommand("claw", "afterAttack")).toThrow();
  });
});

describe("buildEntries", () => {
  const table = {
    "exemple-griffes": [{ trigger: "afterAttack", activity: "attack", alias: "weapon.claw" }],
    "exemple-cri": [{ trigger: "afterItemUse", template: "target", params: { ANIMATION1: "blfx.c" } }],
    "exemple-rien": [{ trigger: "afterItemUse", activity: "summon", alias: "spell.command" }]
  };
  const items = [
    { name: "Griffes", identifier: "exemple-griffes", activities: [{ name: "Attaque", type: "attack" }, { name: "Jet", type: "save" }] },
    { name: "Cri hurlant", identifier: "exemple-cri", activities: [{ name: "Sauvegarde", type: "save" }] },
    { name: "Rien", identifier: "exemple-rien", activities: [{ name: "Attaque", type: "attack" }] },
    { name: "Autre", identifier: "autre", activities: [{ name: "Attaque", type: "attack" }] }
  ];
  const { entries, problems } = buildEntries({ items, table, templates: { target: TEMPLATE }, version: "0.1.0" });

  it("range sous le nom de l'item et de l'activité, comme BLFX les cherche", () => {
    const e = entries.griffes.attaque.afterAttack;
    expect(e.animationData.eventType).toBe("After Attack Roll");
    expect(e.note.startsWith(TAG)).toBe(true);
    expect(entries.griffes.jet).toBeUndefined();
    expect(entries["cri-hurlant"].sauvegarde.afterItemUse.animationData.command).toContain("const ANIMATION1 = 'blfx.c';");
    expect(entries["cri-hurlant"].sauvegarde.afterItemUse.animationData.macroType).toBe("On Target or Token");
  });
  it("signale une animation sans activité du bon type, et ignore les identifiants hors table", () => {
    expect(problems).toEqual([expect.stringContaining("summon")]);
    expect(entries.autre).toBeUndefined();
  });
});

describe("mergeInto", () => {
  const ours = { griffes: { attaque: { afterAttack: { note: `${TAG} 0.2.0`, animationData: { command: "neuf" } } } } };
  it("garde les entrées du MJ, remplace les nôtres", () => {
    const existing = {
      dnd5e: {
        epee: { attaque: { afterAttack: { note: "à moi", animationData: { command: "mj" } } } },
        ancienne: { attaque: { afterAttack: { note: `${TAG} 0.1.0`, animationData: { command: "vieux" } } } }
      }
    };
    const { merged, added, removed, kept } = mergeInto(existing, ours);
    expect(merged.dnd5e.epee.attaque.afterAttack.animationData.command).toBe("mj");
    expect(merged.dnd5e.ancienne).toBeUndefined();
    expect(merged.dnd5e.griffes.attaque.afterAttack.animationData.command).toBe("neuf");
    expect({ added, removed, kept }).toEqual({ added: 1, removed: 1, kept: [] });
    expect(existing.dnd5e.ancienne).toBeDefined();
  });
  it("laisse gagner le MJ au même endroit", () => {
    const existing = { dnd5e: { griffes: { attaque: { afterAttack: { note: "", animationData: { command: "mj" } } } } } };
    const { merged, kept } = mergeInto(existing, ours);
    expect(merged.dnd5e.griffes.attaque.afterAttack.animationData.command).toBe("mj");
    expect(kept).toEqual(["griffes.attaque.afterAttack"]);
  });
  it("part d'un réglage vide", () => {
    expect(mergeInto(undefined, ours).added).toBe(1);
  });
});

describe("divers", () => {
  it("isOurs et fingerprint", () => {
    expect(isOurs({ note: `${TAG} x` })).toBe(true);
    expect(isOurs({ note: "autre" })).toBe(false);
    expect(fingerprint({ a: 1 })).toBe(fingerprint({ a: 1 }));
    expect(fingerprint({ a: 1 })).not.toBe(fingerprint({ a: 2 }));
  });
});

describe("buildEntries : une activité désignée par son id", () => {
  const TEMPLATE_ID = "const ENABLED1 = false;\nconst ANIMATION1 = \"\";";
  it("seule l'activité nommée reçoit l'animation (Conduit divin : le Renvoi, pas l'Étincelle divine)", () => {
    const items = [{ name: "Channel Divinity", identifier: "channel-divinity", activities: [
      { id: "UdbUwbvrWwgDuNy9", name: "Divine Spark: Heal", type: "heal" },
      { id: "OY9UrTXvlRL0JUoI", name: "Divine Spark: Save", type: "save" },
      { id: "aOptL5pMaj3WtR8S", name: "Turn Undead", type: "save" }] }];
    const table = { "channel-divinity": [{ trigger: "afterItemUse", template: "target", activity: "save", activityId: "aOptL5pMaj3WtR8S", params: { ENABLED1: true } }] };
    const { entries, problems } = buildEntries({ items, table, templates: { target: TEMPLATE_ID }, version: "0.1.0" });
    expect(problems).toEqual([]);
    expect(Object.keys(entries["channel-divinity"])).toEqual([slugify("Turn Undead")]);
  });

  it("animates standalone legacy Turn Undead and skips revised-only activities", async () => {
    const { ANIMATIONS } = await import("../module/scripts/data/animations.mjs");
    const keys = new Set(ANIMATIONS["channel-divinity-cleric"].flatMap(a => Object.keys(a.params)));
    const templates = { target: [...keys].map(k => `const ${k} = "";`).join("\n") };
    const channel61 = [{ name: "Channel Divinity", identifier: "channel-divinity-cleric", activities: [
      { id: "OY9UrTXvlRL0JUoI", name: "Divine Spark: Save", type: "save" },
      { id: "aOptL5pMaj3WtR8S", name: "Turn Undead", type: "save" },
      { id: "rprxorXdFoHbRERZ", name: "Sear Undead", type: "save" }] }];
    const now = buildEntries({ items: channel61, table: ANIMATIONS, templates, version: "0.1.0" });
    expect(now.problems).toEqual([]);
    expect(Object.keys(now.entries[slugify("Channel Divinity")])).toEqual([slugify("Turn Undead")]);
    expect(ANIMATIONS["sear-undead"]).toBeUndefined();
    const legacy = buildEntries({ items: [{ name: "Turn Undead", identifier: "turn-undead",
      activities: [{ id: "legacy", name: "Turn", type: "save" }] }], table: ANIMATIONS, templates, version: "0.1.0" });
    expect(legacy.problems).toEqual([]);
    expect(Object.keys(legacy.entries[slugify("Turn Undead")])).toEqual([slugify("Turn")]);
  });
});

describe("activityNames : une activité sans nom, dans chaque langue installée (issue dnd5e-combat#38)", () => {
  const titles = { summon: ["Summon", "Invoquer", "Invocar"] };
  it("une activité nommée garde son nom seul", () => {
    expect(activityNames({ name: "Créer une illusion", ownName: "Créer une illusion", type: "summon" }, titles)).toEqual(["Créer une illusion"]);
  });
  it("une activité sans nom : le nom vu ici, puis le titre de son type dans chaque langue, sans doublon", () => {
    expect(activityNames({ name: "Summon", ownName: null, type: "summon" }, titles)).toEqual(["Summon", "Invoquer", "Invocar"]);
    expect(activityNames({ name: "Invoquer", type: "summon" }, titles)).toEqual(["Invoquer", "Summon", "Invocar"]);
  });
  it("buildEntries range l'animation sous chacun de ces noms", () => {
    const { entries } = buildEntries({ items: [{ name: "Convocation de céleste", identifier: "x", activities: [{ name: "Summon", type: "summon" }] }],
      table: { x: [{ trigger: "afterSummon", activity: "summon", alias: "spell.find-steed" }] }, templates: {}, version: "0.1.0", titles });
    expect(Object.keys(entries["convocation-de-cleste"]).sort()).toEqual(["invocar", "invoquer", "summon"]);
  });
});
