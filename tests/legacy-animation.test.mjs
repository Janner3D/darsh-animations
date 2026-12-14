import { afterEach, expect, it, vi } from "vitest";
import { identifiersOf, identifierIn, silenced } from "../module/scripts/runtime/registry.mjs";
import { playNative } from "../module/scripts/runtime/native.mjs";

import { placeTokenMagic, retireDeletedFilters } from "../module/scripts/runtime/consumables.mjs";

it("never shares hidden targets through socket payloads or Token Magic flags", async () => {
  const emit = vi.fn();
  vi.stubGlobal("game", { socket: { emit } });
  vi.stubGlobal("canvas", { ready: false });
  const secret = { document: { hidden: true, uuid: "Scene.a.Token.b" } };
  const publicToken = { document: { uuid: "Scene.a.Token.c" } };
  expect(await placeTokenMagic([secret], {}, 0, "trap")).toEqual([]);
  expect(emit).not.toHaveBeenCalled();
  playNative([secret, publicToken, publicToken], 0);
  expect(emit.mock.calls[0][1].tokens).toEqual(["Scene.a.Token.c"]);
});

it("retires only DAS filters on the deleted token in the current scene", () => {
  const scene = {};
  vi.stubGlobal("canvas", { scene });
  const removeAnimationByFilterId = vi.fn();
  const active = new Map([["a", "darsh-animations.trap.1"], ["b", "darsh-animations.heal.2"], ["a", "unrelated"]]
    .map(([placeableId, filterId], i) => [i, { puppet: { placeableId, filterId }, constructor: { removeAnimationByFilterId } }]));
  vi.stubGlobal("TokenMagic", { _getAnimeMap: () => active });
  retireDeletedFilters({ id: "a", parent: {} });
  retireDeletedFilters({ id: "a", parent: scene });
  expect(removeAnimationByFilterId.mock.calls).toEqual([["a", "darsh-animations.trap.1"]]);
});

afterEach(() => vi.unstubAllGlobals());

it("keeps custom and legacy identifiers but does not match a revised copy by name", () => {
  for ( const rules of ["2014", undefined, "2024", 2024] ) {
    const item = { system: { identifier: "fireball", source: { rules } } };
    const skip = String(rules) === "2024";
    expect(silenced(item)).toBe(skip);
    expect(identifiersOf(item)).toEqual(skip ? [] : ["fireball"]);
    expect(identifierIn(item, { fireball: true })).toBe(skip ? null : "fireball");
  }
});

it.each(["hidden", "destroyed", "scene"])("drops a pulse safely when %s", reason => {
  const scene = { uuid: "Scene.a" };
  const token = { uuid: "Scene.a.Token.b", visible: true, scene, center: { x: 0, y: 0 }, w: 100, h: 100 };
  const ticker = { add: vi.fn(), remove: vi.fn() };
  const g = { position: { set() {} }, clear: vi.fn(), destroy: vi.fn() };
  vi.stubGlobal("PIXI", { Graphics: class { constructor() { return g; } } });
  vi.stubGlobal("game", { socket: { emit() {} } });
  vi.stubGlobal("canvas", { ready: true, scene, app: { ticker }, interface: { addChild() {} } });
  vi.stubGlobal("fromUuidSync", () => ({ object: token }));
  expect(playNative([token, token], 0)).toBe(1);
  if ( reason === "hidden" ) token.visible = false;
  if ( reason === "destroyed" ) g.destroyed = true;
  if ( reason === "scene" ) canvas.scene = {};
  const tick = ticker.add.mock.calls[0][0];
  tick();
  expect(ticker.remove).toHaveBeenCalledWith(tick);
  expect(g.clear).not.toHaveBeenCalled();
  expect(g.destroy).toHaveBeenCalledTimes(reason === "destroyed" ? 0 : 1);
});
