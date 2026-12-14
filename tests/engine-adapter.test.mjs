import { afterEach, describe, expect, it } from "vitest";
import {
  DOOR_UNLOCKED_HOOK, FEEDBACK_HOOK, MOVES_WILLINGLY_HOOK, NOISE_HOOK, RESOLUTION_HOOK, USAGE_HOOK, areaBurning,
  engineMessageFlags, engineResolves, engineTargeting, isEngineMark, legacyWorld, smiteFlag
} from "../module/scripts/adapter/engine.mjs";

function withEngine(mod, rules="legacy", midi=false) {
  globalThis.game = {
    system: { id: "dnd5e" },
    modules: new Map([["dnd5e-combat", mod], ["midi-qol", { active: midi }]]),
    settings: { get: (scope, key) => {
      if ( scope !== "dnd5e" || key !== "rulesVersion" || !rules ) throw new Error("not registered");
      return rules;
    } }
  };
  globalThis.foundry = { utils: { isNewerVersion: (a, b) => a.localeCompare(b, "en", { numeric: true }) > 0 } };
}

afterEach(() => {
  delete globalThis.game;
  delete globalThis.foundry;
});

describe("adapter/engine.mjs — the only reader of DAS · Core", () => {
  it("names the engine's hooks", () => {
    expect(RESOLUTION_HOOK).toBe("dnd5e-combat.resolution");
    expect(USAGE_HOOK).toBe("dnd5e-combat.usage");
    expect(NOISE_HOOK).toBe("dnd5e-combat.noise");
    expect(DOOR_UNLOCKED_HOOK).toBe("dnd5e-combat.doorUnlocked");
    expect(FEEDBACK_HOOK).toBe("dnd5e-combat.feedback");
    expect(MOVES_WILLINGLY_HOOK).toBe("dnd5e-combat.movesWillingly");
  });

  it("allows standalone legacy worlds with or without Midi and rejects unconfirmed 2014 rules", () => {
    withEngine(undefined, "legacy", true);
    expect(legacyWorld(true)).toBe(true);
    withEngine({ active: false });
    expect(legacyWorld(true)).toBe(true);
    game.system.id = "other";
    expect(legacyWorld()).toBe(false);
    withEngine(undefined, "modern");
    expect(legacyWorld()).toBe(false);
    withEngine(undefined, null);
    expect(legacyWorld()).toBe(false);
  });

  it("requires the active Legacy fork at 0.305.0 or newer and checks API readiness only at ready", () => {
    const core = { active: true, version: "0.305.0", title: "DAS Legacy · Core (2014)" };
    withEngine(core);
    expect(legacyWorld()).toBe(true);
    expect(legacyWorld(true)).toBe(false);
    core.api = { active: true };
    expect(legacyWorld(true)).toBe(true);
    withEngine(core, "legacy", true);
    expect(legacyWorld()).toBe(false);
    withEngine({ ...core, version: "0.304.99" });
    expect(legacyWorld()).toBe(false);
    withEngine({ ...core, title: "DAS Core" });
    expect(legacyWorld()).toBe(false);
    withEngine({ ...core, title: "", url: "https://github.com/Janner3D/dnd5e-combat", version: "0.306.0" });
    expect(legacyWorld(true)).toBe(true);
  });

  it("uses only active targeting and handles missing or failed APIs", () => {
    const state = { activity: "Activity.x", kind: "area" };
    const api = { active: true, ui: { targeting: () => state } };
    withEngine({ active: true, api });
    expect(engineTargeting()).toBe(state);
    for ( const mod of [undefined, { active: false, api }, { active: true, api: { ...api, active: false } },
      { active: true, api: { active: true } }, { active: true, api: { active: true, ui: {
        targeting: () => { throw new Error("unavailable"); }
      } } }] ) {
      withEngine(mod);
      expect(engineTargeting()).toBeNull();
    }
  });

  it("defers cards only to an active resolver in assisted or higher, outside Theatre of the Mind", () => {
    const api = { active: true, theater: { active: () => false }, levelAtLeast: min => min === "assisted" };
    withEngine({ active: true, api });
    expect(engineResolves()).toBe(true);
    for ( const mod of [undefined, { active: false, api }, { active: true, api: { ...api, active: false } },
      { active: true, api: { ...api, levelAtLeast: () => false } },
      { active: true, api: { ...api, theater: { active: () => true } } },
      { active: true, api: { ...api, theater: { active: () => { throw new Error("unavailable"); } } } }] ) {
      withEngine(mod);
      expect(engineResolves()).toBe(false);
    }
  });

  it("reads the engine's flags on chat cards", () => {
    const smite = { item: "Item.a", target: "Token.b" };
    const message = { flags: { "dnd5e-combat": { smite, sneak: { target: "Token.b" } } },
      getFlag: (scope, key) => message.flags[scope]?.[key] };
    expect(smiteFlag(message)).toBe(smite);
    expect(smiteFlag({ getFlag: () => { throw new Error("unknown scope"); } })).toBeUndefined();
    expect(engineMessageFlags(message)).toBe(message.flags["dnd5e-combat"]);
    expect(engineMessageFlags({ flags: {} })).toEqual({});
  });

  it("isEngineMark: an effect flagged flags.dnd5e-combat.mark", () => {
    expect(isEngineMark({ flags: { "dnd5e-combat": { mark: { item: "Item.a" } } } })).toBe(true);
    expect(isEngineMark({ flags: { "dnd5e-combat": {} } })).toBe(false);
    expect(isEngineMark({ flags: {} })).toBe(false);
    expect(isEngineMark(null)).toBe(false);
  });

  it("areaBurning: an update setting flags.dnd5e-combat.area.burning", () => {
    globalThis.foundry = { utils: { getProperty: (object, key) => key.split(".").reduce((o, k) => o?.[k], object) } };
    expect(areaBurning({ flags: { "dnd5e-combat": { area: { burning: true } } } })).toBe(true);
    expect(areaBurning({ flags: { "dnd5e-combat": { area: {} } } })).toBeUndefined();
    expect(areaBurning({ shapes: [] })).toBeUndefined();
  });
});
