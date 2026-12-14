/**
 * Les animations d'autres modules — API publique, deux chemins équivalents :
 *
 *   Hooks.once("darsh-animations.register", register => register("mon-module", { animations, without, sources, strikes }));
 *   game.modules.get("darsh-animations")?.api?.register("mon-module", { animations, without, sources });
 *
 * `animations` : `{ identifiant dnd5e: [animation…] }`, la forme de data/animations.mjs ; `without` (facultatif) : les
 * capacités volontairement sans animation ; `sources` (facultatif) : des compendiums `module.pack` où chercher les items qui
 * portent ces identifiants. Le hook est appelé une fois, à `setup` (s'y inscrire depuis son propre `init`), donc avant la
 * synchronisation de `ready` ; un appel direct plus tard demande `api.sync()` pour être versé. Chaque animation est vérifiée
 * (core/registry.mjs) : une animation fausse est écartée et dite dans la console. Réenregistrer la même source la remplace.
 */

import { combine, checkRegistration } from "../core/registry.mjs";
import { aliasChain, resolveIn } from "../core/items.mjs";
import { ANIMATIONS, SOURCES, WITHOUT } from "../data/animations.mjs";
import { BEARER } from "../data/bearer.mjs";
import { MODULE_ID, log } from "./shared.mjs";

export const REGISTER_HOOK = `${MODULE_ID}.register`;

/** source (id du module) → table validée, dans l'ordre d'enregistrement. */
const REGISTERED = new Map();
let current = combine({ animations: ANIMATIONS, without: WITHOUT, sources: SOURCES, bearer: BEARER }, []);

/**
 * @param {string} source
 * @param {{animations: object, without?: object, sources?: string[]}} data
 * @returns {{source: string, animations: string[], errors: string[]}}
 */
export function register(source, data) {
  if ( (typeof source !== "string") || !source ) throw new Error(`${MODULE_ID} | register: the source module id is required`);
  const { table, errors } = checkRegistration(data);
  REGISTERED.set(source, table);
  current = combine({ animations: ANIMATIONS, without: WITHOUT, sources: SOURCES, bearer: BEARER }, REGISTERED.values());
  if ( errors.length ) console.error(`${MODULE_ID} | animations from ${source}: rejected`, errors);
  log(`${Object.keys(table.animations).length} animation(s) registered by ${source}`);
  return { source, animations: Object.keys(table.animations), errors };
}

/** Withdraws a source's table (a preview, a module that turns its choices off). True when there was one. */
export function unregister(source) {
  const had = REGISTERED.delete(source);
  if ( had ) current = combine({ animations: ANIMATIONS, without: WITHOUT, sources: SOURCES, bearer: BEARER }, REGISTERED.values());
  return had;
}

/** À `setup` : les autres modules donnent leurs animations par le hook. */
export function collectRegistrations() {
  Hooks.callAll(REGISTER_HOOK, register);
}

/** La table en vigueur : livrée + enregistrée. */
export const animations = () => current.animations;
export const sources = () => current.sources;
/** Les exceptions du rendu propre (SPEC §21, lot 4) enregistrées par d'autres modules : `{ identifiant: like | recette }`. */
export const strikes = () => current.strikes;
/** `{ source: [identifiants] }`. */
/** Per-item choices other modules gave (`{ identifier: choice }`, core/items.mjs). */
export const items = () => current.items;
/** Identifier aliases from those choices (`{ identifier: identifier or English key }`). */
export const aliases = () => current.aliases;
/** What plays on the bearer of an object's effect when DAS · Core deals that effect's damage: `{ identifier: part }`. */
export const bearer = () => current.bearer;

/** Is this object silenced by a per-item choice (« none »)? Read by every family this module plays. */
export function revised(item) {
  return String(item?.system?.source?.rules) === "2024";
}

export function silenced(item) {
  if ( revised(item) ) return true;
  const id = item?.system?.identifier;
  return !!id && current.none.has(id);
}

/** The identifiers an object plays as, its own first (`["my-fire-bolt", "fire-bolt"]`): its aliases followed. */
export const identifiersOf = item => revised(item) ? [] : aliasChain(item?.system?.identifier ?? null, current.aliases).filter(Boolean);

/**
 * The identifier to look up in a table keyed by identifier (walls, areas, consumables, summon art): the object's own when the
 * table knows it, else the first of its aliases that it knows, else its own.
 */
export const identifierIn = (item, table) => revised(item) ? null : resolveIn(item?.system?.identifier ?? null, current.aliases, table);

export const registered = () => Object.fromEntries(Array.from(REGISTERED, ([s, t]) => [s, Object.keys(t.animations)]));
