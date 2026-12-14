/**
 * The only file that knows DAS · Core (`dnd5e-combat`): its public API, its hooks and its flags. Every other file
 * asks here (`tests/das-tests.json`, rule `names`, keeps it so). The engine is optional for this module: every read falls back
 * to "no engine" (no targeting, no resolution, no flag), never to an error.
 *
 * No hook router: the engine's hooks are only named here, each file still listens to them itself (decision of 2026-12-07,
 * `prive/AUDIT_STRUCTURE_2026-12-07.md` §3.1).
 */

const ENGINE_ID = "dnd5e-combat";

/** Animations can run alone. An enabled Core must be the Legacy fork and ready before playback. */
export function legacyWorld(ready=false) {
  if ( game.system?.id !== "dnd5e" ) return false;
  try {
    if ( game.settings.get("dnd5e", "rulesVersion") !== "legacy" ) return false;
    const core = game.modules.get(ENGINE_ID);
    if ( !core?.active ) return true;
    return (core.url === "https://github.com/Janner3D/dnd5e-combat" || !!core.title?.startsWith("DAS Legacy"))
      && !!core.version && !foundry.utils.isNewerVersion("0.305.0", core.version)
      && !game.modules.get("midi-qol")?.active && (!ready || core.api?.active === true);
  } catch { return false; }
}

/** A resolution of the engine opened, moved or closed (attacks, targeted spells, heals): `(resolution, event)`. */
export const RESOLUTION_HOOK = "dnd5e-combat.resolution";

/** A use of an activity begins or ends on this client (precast): `(event)`. */
export const USAGE_HOOK = "dnd5e-combat.usage";

/** A noise the engine announces on the active GM (each attempt to force a door): `({ token, point, scene, cause, wall })`. */
export const NOISE_HOOK = "dnd5e-combat.noise";

/** A door picked, forced or opened with its key, on the active GM: `({ door, token, method })`. */
export const DOOR_UNLOCKED_HOOK = "dnd5e-combat.doorUnlocked";

/** The engine is about to sound the return of an action (return false to silence it): `({ token, action, outcome })`. */
export const FEEDBACK_HOOK = "dnd5e-combat.feedback";

/** A creature moved of its own accord and took the effect's damage, on the active GM: `({ item, targetToken })`. */
export const MOVES_WILLINGLY_HOOK = "dnd5e-combat.movesWillingly";

/**
 * The engine's current targeting (`api.ui.targeting()`): `{ activity, kind, … }` while it aims, else null. Null too when the
 * engine is absent or inactive.
 */
export function engineTargeting() {
  const engine = game.modules.get(ENGINE_ID);
  if ( !engine?.active || !engine.api?.active ) return null;
  try { return engine.api.ui?.targeting?.() ?? null; }
  catch { return null; }
}

/**
 * Does DAS · Core resolve the actions (and so announce the verdict through `RESOLUTION_HOOK`)? Not when it is absent or
 * inactive, in Theatre of the Mind, or at the « essentials » automation level.
 */
export function engineResolves() {
  const engine = game.modules.get(ENGINE_ID);
  if ( !engine?.active || !engine.api?.active ) return false;
  try {
    return !engine.api.theater.active() && engine.api.levelAtLeast("assisted");
  } catch { return false; }
}

/** The smite the engine noted on a damage card (`flags.dnd5e-combat.smite`: `{ item, target, name, … }`), or undefined. */
export function smiteFlag(message) {
  return engineMessageFlags(message).smite;
}

/** The engine's flags on a chat card (`flags.dnd5e-combat`: riders such as `sneak`), or an empty object. */
export function engineMessageFlags(message) {
  return message?.flags?.[ENGINE_ID] ?? {};
}

/** Is this active effect a mark the engine placed on a creature hit (`flags.dnd5e-combat.mark`)? */
export function isEngineMark(effect) {
  return !!effect?.flags?.[ENGINE_ID]?.mark;
}

/** The engine set an area burning in this region update (`flags.dnd5e-combat.area.burning`: oil on the ground, web). */
export function areaBurning(changes) {
  return foundry.utils.getProperty(changes, `flags.${ENGINE_ID}.area.burning`);
}
