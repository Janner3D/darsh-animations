/**
 * Le rendu propre des attaques (SPEC §21, lot 1 : armes) : les recettes JB2A + PSFX, sans aucune référence à Foundry. Le choix se
 * fait dans core/strikes.mjs, la lecture dans runtime/strikes.mjs.
 *
 * Une recette donne des **listes de noms candidats** : le premier que Sequencer connaît est joué (`entryExists`). Les noms du JB2A
 * Premium (`jb2a_patreon`, noms Sequencer seulement, aucun fichier) viennent en tête, le nom du JB2A gratuit en dernier : un MJ qui a le
 * Premium a la couleur, les autres le blanc du gratuit. Le Premium ne garde pas tous les noms du gratuit (SPEC §21.1) : d'où la liste, et
 * jamais un nom supposé commun. `{color}` est remplacé par la couleur voulue puis ses replis (COLOR_FALLBACKS), `{element}` par la famille de
 * projectile du type de dégâts (ELEMENTS). Les tests vérifient que le dernier candidat de chaque liste existe dans le JB2A gratuit
 * (`docs/catalogue-jb2a.json`), et chaque nom Premium contre `prive/docs/catalogue-jb2a-premium.json` quand `prive/` est là.
 *
 * Inspiré, pour le seul choix des familles (arme → animation, coup qui s'oriente vers la cible, projectile étiré, morsure sur la cible),
 * du classement de JB2A d'Automated Animations 7.1.10 (MIT) ; aucun code repris. Les sons viennent de PSFX : AA n'en choisit aucun.
 */

/** Couleur voulue par type de dégâts (arme magique : le type de ses dégâts en plus, D7). Absent : pas de teinte (blanc). */
export const DAMAGE_COLORS = Object.freeze({
  acid: "green", cold: "blue", fire: "orange", force: "purple", lightning: "blue", necrotic: "dark_purple", poison: "green",
  psychic: "pink", radiant: "yellow", thunder: "blue"
});

/** Replis d'une couleur, dans l'ordre (JB2A n'a pas toutes les couleurs pour toutes les animations). Le blanc est toujours essayé en dernier. */
export const COLOR_FALLBACKS = Object.freeze({
  orange: ["orange", "red", "yellow", "dark_orangepurple"],
  blue: ["blue", "bright_blue", "purple"],
  green: ["green", "bright_green", "dark_green"],
  purple: ["purple", "dark_purple", "pinkpurple", "pink"],
  dark_purple: ["dark_purple", "purple", "pinkpurple", "dark_orangepurple"],
  pink: ["pink", "pinkpurple", "purple"],
  yellow: ["yellow", "bright_yellow", "orange"],
  red: ["red", "dark_red", "orange"],
  white: ["white"]
});

/** La famille de projectile d'un type de dégâts (flèches et carreaux du Premium : `arrow.<element>.<couleur>`). */
export const ELEMENTS = Object.freeze({
  fire: "fire", cold: "cold", lightning: "lightning", thunder: "lightning", poison: "poison", acid: "poison"
});

/** Les sons PSFX. Un groupe (sans suffixe) : Sequencer en tire un au hasard. */
export const SOUNDS = Object.freeze({
  light: "psfx.weapon-swooshes.light.v1",
  heavy: "psfx.weapon-swooshes.heavy.v1",
  fire: "psfx.weapon-swooshes.fire.v1.group01",
  cold: "psfx.weapon-swooshes.cold.v1.group01",
  necrotic: "psfx.weapon-swooshes.necrotic.v1.group01",
  psychic: "psfx.weapon-swooshes.psychic.v1.group01",
  lightning: "psfx.weapon-swooshes.lightning.v1.group01",
  bow: "psfx.ranged-weapons.longbow.v1.30ft",
  gun: "psfx.ranged-weapons.guns.single-fire.revolver",
  slashing: "psfx.impacts.slashing.v1",
  bludgeoning: "psfx.impacts.bludgeoning.v1",
  piercing: "psfx.impacts.slashing.v1"
});

/** Le souffle d'une arme selon le type de dégâts en plus (arme magique), sinon léger / lourd (propriété Lourde). */
export const SWOOSH_BY_DAMAGE = Object.freeze({
  fire: "fire", cold: "cold", necrotic: "necrotic", psychic: "psychic", lightning: "lightning", thunder: "lightning"
});

/** L'impact sur la cible touchée, par type de dégâts physiques (JB2A gratuit), et son son. */
export const STRIKE_IMPACTS = Object.freeze({
  slashing: { animation: ["jb2a.impact.008.orange"], scale: 0.9, sound: SOUNDS.slashing },
  piercing: { animation: ["jb2a.impact.007.yellow"], scale: 0.8, sound: SOUNDS.piercing },
  bludgeoning: { animation: ["jb2a.impact.005.orange"], scale: 0.9, sound: SOUNDS.bludgeoning }
});

/** Coup de contact : arme qui s'oriente de l'attaquant vers la cible. */
const melee = (...animation) => ({ kind: "swing", animation });
/** Projectile étiré de l'attaquant à la cible (flèche, carreau, bille). */
const shot = (sound, ...animation) => ({ kind: "shot", animation, sound });
/** Arme lancée : elle tourne jusqu'à la cible ; `back` pour une arme qui revient (propriété « ret »). */
const throwing = (animation, back=null) => ({ kind: "shot", animation, ...(back ? { back } : {}), sound: "light" });
/** Sur la cible (morsure, griffes). */
const onTarget = (...animation) => ({ kind: "onTarget", animation });

const SWORD = melee("jb2a.sword.melee.01.{color}", "jb2a.sword.melee.01.white");
const SPEAR = melee("jb2a.spear.melee.01.{color}", "jb2a.spear.melee.01.white");
const MACE = melee("jb2a.mace.melee.01.{color}", "jb2a.mace.melee.01.white");
const HAMMER = melee("jb2a.hammer.melee.01.{color}", "jb2a.hammer.melee.01.white");
const WARHAMMER = melee("jb2a.warhammer.melee.01.{color}", "jb2a.warhammer.melee.01.white");
const ARROW = shot("bow", "jb2a.arrow.{element}.{color}", "jb2a.arrow.physical.{color}", "jb2a.arrow.physical.white.01");
const BOLT = shot("bow", "jb2a.bolt.{element}.{color}", "jb2a.bolt.physical.{color}", "jb2a.bolt.physical.white",
  "jb2a.bolt.physical.orange");

/** Variante « feu » des armes du Premium (`<arme>.melee.fire.<couleur>`) : prise d'abord pour une arme aux dégâts de feu en plus. */
const FIRE = Object.freeze({
  sword: "jb2a.sword.melee.fire.{color}", dagger: "jb2a.dagger.melee.fire.{color}", mace: "jb2a.mace.melee.fire.{color}",
  spear: "jb2a.spear.melee.fire.{color}", greataxe: "jb2a.greataxe.melee.fire.{color}", handaxe: "jb2a.handaxe.melee.fire.{color}",
  rapier: "jb2a.rapier.melee.fire.{color}", greatclub: "jb2a.greatclub.fire.{color}", maul: "jb2a.maul.melee.fire.{color}",
  greatsword: "jb2a.greatsword.melee.fire.{color}"
});

/**
 * Les armes du PHB 2014 et les armes à feu optionnelles du DMG, par arme de base dnd5e (`system.type.baseItem`). `melee` : le coup ; `thrown` : le lancer (mode « thrown ») ;
 * `ranged` : le tir ; `fire` : la variante feu (FIRE).
 */
export const WEAPONS = Object.freeze({
  club: { melee: melee("jb2a.club.melee.01.{color}", "jb2a.club.melee.01.white") },
  dagger: {
    melee: melee("jb2a.dagger.melee.02.white"), fire: FIRE.dagger,
    thrown: throwing(["jb2a.dagger.throw.01.{color}", "jb2a.dagger.throw.01.white"],
      ["jb2a.dagger.return.01.{color}", "jb2a.dagger.return.01.white"])
  },
  greatclub: { melee: melee("jb2a.greatclub.standard.white"), fire: FIRE.greatclub, heavy: true },
  handaxe: {
    melee: melee("jb2a.handaxe.melee.standard.white"), fire: FIRE.handaxe,
    thrown: throwing(["jb2a.handaxe.throw.01", "jb2a.dagger.throw.01.white"], ["jb2a.handaxe.return.01", "jb2a.dagger.return.01.white"])
  },
  javelin: { melee: SPEAR, thrown: throwing(["jb2a.javelin.01.throw", "jb2a.arrow.physical.white.01"], ["jb2a.javelin.01.return"]) },
  lighthammer: {
    melee: HAMMER, thrown: throwing(["jb2a.hammer.throw", "jb2a.dagger.throw.01.white"], ["jb2a.hammer.return", "jb2a.dagger.return.01.white"])
  },
  mace: { melee: MACE, fire: FIRE.mace },
  quarterstaff: { melee: melee("jb2a.quarterstaff.melee.01.{color}", "jb2a.quarterstaff.melee.01.white") },
  sickle: { melee: melee("jb2a.melee_attack.01.sickle.01") },
  spear: {
    melee: SPEAR, fire: FIRE.spear,
    thrown: throwing(["jb2a.spear.throw.01", "jb2a.arrow.physical.white.01"], ["jb2a.spear.return.01"])
  },
  dart: { ranged: shot("light", "jb2a.dart.01.throw.physical.white", "jb2a.bullet.02.orange") },
  lightcrossbow: { ranged: BOLT },
  handcrossbow: { ranged: BOLT },
  heavycrossbow: { ranged: BOLT },
  shortbow: { ranged: ARROW },
  longbow: { ranged: ARROW },
  sling: { ranged: shot("light", "jb2a.slingshot", "jb2a.bullet.01.orange") },
  blowgun: { ranged: shot("light", "jb2a.dart.01.throw.physical.white", "jb2a.bullet.02.orange") },
  musket: { ranged: shot("gun", "jb2a.bullet.Snipe.{color}", "jb2a.bullet.01.orange") },
  pistol: { ranged: shot("gun", "jb2a.bullet.01.{color}", "jb2a.bullet.01.orange") },
  battleaxe: { melee: melee("jb2a.melee_attack.02.battleaxe.01") },
  flail: { melee: melee("jb2a.melee_attack.01.flail.01") },
  glaive: { melee: melee("jb2a.glaive.melee.01.{color}", "jb2a.glaive.melee.01.white"), heavy: true },
  greataxe: { melee: melee("jb2a.greataxe.melee.standard.white"), fire: FIRE.greataxe, heavy: true },
  greatsword: { melee: melee("jb2a.greatsword.melee.standard.white"), fire: FIRE.greatsword, heavy: true },
  halberd: { melee: melee("jb2a.halberd.melee.01.{color}", "jb2a.halberd.melee.01.white"), heavy: true },
  lance: { melee: SPEAR, heavy: true },
  longsword: { melee: SWORD, fire: FIRE.sword },
  maul: { melee: melee("jb2a.maul.melee.standard.white"), fire: FIRE.maul, heavy: true },
  morningstar: { melee: MACE, fire: FIRE.mace },
  pike: { melee: SPEAR, heavy: true },
  rapier: { melee: melee("jb2a.rapier.melee.01.{color}", "jb2a.rapier.melee.01.white"), fire: FIRE.rapier },
  scimitar: { melee: melee("jb2a.scimitar.melee.01.{color}", "jb2a.scimitar.melee.01.white") },
  shortsword: { melee: melee("jb2a.melee_attack.01.shortsword.01") },
  trident: { melee: SPEAR, thrown: throwing(["jb2a.spear.throw.01", "jb2a.arrow.physical.white.01"], ["jb2a.spear.return.01"]) },
  warpick: { melee: WARHAMMER },
  warhammer: { melee: WARHAMMER },
  whip: { melee: melee("jb2a.melee_generic.slash.01.{color}", "jb2a.melee_generic.slash.01.orange") }
});

/** Coup à mains nues (identifiant dnd5e `unarmed-strike`), Déluge de coups. */
export const UNARMED = melee("jb2a.unarmed_strike.physical.01.{color}", "jb2a.unarmed_strike.physical.01.blue");

/**
 * Attaques naturelles : mot de l'identifiant anglais (ou du nom anglais) → recette. Le premier mot trouvé l'emporte, dans cet ordre.
 */
export const NATURAL = Object.freeze([
  ["bite", onTarget("jb2a.bite.400px.{color}", "jb2a.bite.400px.red")],
  ["fang", onTarget("jb2a.bite.400px.{color}", "jb2a.bite.400px.red")],
  ["beak", onTarget("jb2a.bite.400px.{color}", "jb2a.bite.400px.red")],
  ["claw", onTarget("jb2a.claws.400px.{color}", "jb2a.claws.400px.red")],
  ["talon", onTarget("jb2a.claws.400px.{color}", "jb2a.claws.400px.red")],
  ["rend", onTarget("jb2a.claws.400px.{color}", "jb2a.claws.400px.red")],
  ["pincer", melee("jb2a.melee_generic.creature_attack.pincer.001.{color}", "jb2a.melee_generic.creature_attack.pincer.001.red")],
  ["slam", melee("jb2a.melee_generic.creature_attack.fist.001.{color}", "jb2a.melee_generic.creature_attack.fist.001.red")],
  ["fist", melee("jb2a.melee_generic.creature_attack.fist.001.{color}", "jb2a.melee_generic.creature_attack.fist.001.red")],
  ["punch", UNARMED],
  ["unarmed", UNARMED],
  ["tentacle", melee("jb2a.melee_generic.creature_attack.fist.002.{color}", "jb2a.melee_generic.creature_attack.fist.002.blue")],
  ["tail", melee("jb2a.melee_generic.creature_attack.fist.002.{color}", "jb2a.melee_generic.creature_attack.fist.002.blue")],
  ["sting", SPEAR], ["horn", SPEAR], ["gore", SPEAR], ["tusk", SPEAR]
]);

/**
 * Repli par type de dégâts, pour une arme sans famille (arme maison sans arme de base) ou une attaque naturelle sans mot reconnu. Le
 * Premium a un coup générique par type, à une ou deux mains (`melee_generic.<type>.one_handed|two_handed`).
 */
export const GENERIC = Object.freeze({
  slashing: melee("jb2a.melee_generic.slashing.{hands}", "jb2a.melee_generic.slash.01.orange"),
  piercing: melee("jb2a.melee_generic.piercing.{hands}", "jb2a.spear.melee.01.white"),
  bludgeoning: melee("jb2a.melee_generic.bludgeoning.{hands}", "jb2a.club.melee.01.white"),
  natural: onTarget("jb2a.claws.400px.{color}", "jb2a.claws.400px.red"),
  ranged: ARROW,
  thrown: throwing(["jb2a.dagger.throw.01.{color}", "jb2a.dagger.throw.01.white"])
});

/** Temps (ms) : où tombe le coup dans l'animation (impact, son), l'écart entre deux cibles, et l'échelle d'un critique (D6). */
export const TIMING = Object.freeze({ swingHit: 450, shotHit: 600, onTargetHit: 250, between: 250, criticalScale: 1.3 });

/* -------------------------------------------- */
/*  Lot 2 : sorts ciblés et soins                */
/* -------------------------------------------- */

/** Sons PSFX des sorts. */
export const SPELL_SOUNDS = Object.freeze({
  cast: "psfx.casting.generic.002.001",
  castFire: "psfx.casting.fire.001",
  castWater: "psfx.casting.water.001",
  castEarth: "psfx.casting.earth.001",
  castSound: "psfx.casting.sound.001",
  projectile: "psfx.ranged-magic.generic.projectile.ranged.001",
  beam: "psfx.ranged-magic.generic.beam.001",
  heal: "psfx.1st-level-spells.cure-wounds.v1.001",
  magical: "psfx.impacts.magicaleffects.generic.002.001"
});

/** Projectile d'un sort à jet d'attaque à distance, par type de dégâts (sans exception par identifiant). */
export const SPELL_PROJECTILES = Object.freeze({
  fire: ["jb2a.fire_bolt.{color}", "jb2a.fire_bolt.orange"],
  cold: ["jb2a.ray_of_frost.{color}", "jb2a.ray_of_frost.blue"],
  lightning: ["jb2a.witch_bolt.{color}", "jb2a.witch_bolt.blue"],
  thunder: ["jb2a.ranged.02.projectile.01.{color}", "jb2a.ranged.02.projectile.01.yellow"],
  acid: ["jb2a.ranged.04.projectile.01.{color}", "jb2a.ranged.04.projectile.01.green"],
  poison: ["jb2a.spell_projectile.poison.greenyellow", "jb2a.ranged.04.projectile.01.green"],
  necrotic: ["jb2a.ranged.01.projectile.01.dark_purple", "jb2a.eldritch_blast.{color}", "jb2a.eldritch_blast.purple"],
  radiant: ["jb2a.guiding_bolt.01.{color}", "jb2a.guiding_bolt.01.blueyellow"],
  force: ["jb2a.eldritch_blast.{color}", "jb2a.eldritch_blast.purple"],
  psychic: ["jb2a.ranged.03.projectile.01.pinkpurple", "jb2a.eldritch_blast.{color}", "jb2a.eldritch_blast.purple"],
  none: ["jb2a.ranged.02.projectile.01.{color}", "jb2a.ranged.02.projectile.01.yellow"]
});

/** Incantation sur le lanceur d'un sort sans projectile (sauvegarde, contact, soin), par type de dégâts, et son son. */
export const SPELL_CASTS = Object.freeze({
  fire: { animation: ["jb2a.cast_generic.fire.01.orange"], sound: SPELL_SOUNDS.castFire },
  cold: { animation: ["jb2a.cast_generic.ice.01.blue", "jb2a.cast_generic.water.02.blue"], sound: SPELL_SOUNDS.castWater },
  acid: { animation: ["jb2a.cast_generic.earth.01.browngreen"], sound: SPELL_SOUNDS.castEarth },
  poison: { animation: ["jb2a.cast_generic.earth.01.browngreen"], sound: SPELL_SOUNDS.castEarth },
  thunder: { animation: ["jb2a.cast_generic.sound.01.pinkteal"], sound: SPELL_SOUNDS.castSound },
  psychic: { animation: ["jb2a.cast_generic.sound.01.pinkteal"], sound: SPELL_SOUNDS.castSound },
  necrotic: { animation: ["jb2a.cast_generic.dark.01.red", "jb2a.cast_generic.01.yellow"], sound: SPELL_SOUNDS.cast },
  radiant: { animation: ["jb2a.cast_generic.01.yellow"], sound: SPELL_SOUNDS.cast },
  heal: { animation: ["jb2a.cast_generic.01.yellow"], sound: SPELL_SOUNDS.cast },
  none: { animation: ["jb2a.cast_generic.02.blue"], sound: SPELL_SOUNDS.cast }
});

/** Soin sur chaque soigné (sans exception). */
export const HEAL = Object.freeze({
  kind: "heal", animation: ["jb2a.healing_generic.400px.{color}", "jb2a.healing_generic.400px.yellow"], color: "yellow",
  sound: SPELL_SOUNDS.heal
});

/**
 * Sorts par identifiant dnd5e (exceptions). `kind` : "shot" (projectile du lanceur à la cible), "onTarget" (sur la cible), "heal".
 * `color` : couleur voulue ; `cast` / `castSound` : sur le lanceur ; `sound` : son du sort ; `impact: false` : l'animation porte déjà
 * l'impact (pas d'impact du type de dégâts en plus).
 */
export const SPELLS = Object.freeze({
  "fire-bolt": { kind: "shot", animation: ["jb2a.fire_bolt.{color}", "jb2a.fire_bolt.orange"], color: "orange",
    sound: "psfx.cantrips.fire-bolt.v1" },
  "ray-of-frost": { kind: "shot", animation: ["jb2a.ray_of_frost.{color}", "jb2a.ray_of_frost.blue"], color: "blue",
    sound: "psfx.cantrips.ray-of-frost.v1" },
  "eldritch-blast": { kind: "shot", animation: ["jb2a.eldritch_blast.{color}", "jb2a.eldritch_blast.purple"], color: "purple",
    sound: "psfx.cantrips.eldritch-blast.v1" },
  "guiding-bolt": { kind: "shot", animation: ["jb2a.guiding_bolt.01.{color}", "jb2a.guiding_bolt.01.blueyellow"], color: "yellow",
    sound: SPELL_SOUNDS.projectile },
  "magic-missile": { kind: "shot", animation: ["jb2a.magic_missile.{color}", "jb2a.magic_missile.purple"], color: "purple",
    sound: "psfx.1st-level-spells.magic-missile.v1", impact: false },
  "scorching-ray": { kind: "shot", animation: ["jb2a.scorching_ray.01.{color}", "jb2a.scorching_ray.01.orange"], color: "orange",
    sound: "psfx.2nd-level-spells.scorching-ray.v1" },
  "witch-bolt": { kind: "shot", animation: ["jb2a.witch_bolt.{color}", "jb2a.witch_bolt.blue"], color: "blue", sound: SPELL_SOUNDS.beam },
  "disintegrate": { kind: "shot", animation: ["jb2a.disintegrate.{color}", "jb2a.disintegrate.green"], color: "green",
    sound: SPELL_SOUNDS.beam },
  "sacred-flame": { kind: "onTarget", animation: ["jb2a.sacred_flame.target.{color}", "jb2a.sacred_flame.target.yellow"], color: "yellow",
    cast: ["jb2a.sacred_flame.source.{color}", "jb2a.sacred_flame.source.yellow"], castSound: "psfx.cantrips.sacred-flame.v1.001.caster",
    sound: "psfx.cantrips.sacred-flame.v1.001.target", impact: false },
  "toll-the-dead": { kind: "onTarget", animation: ["jb2a.toll_the_dead.{color}.complete", "jb2a.toll_the_dead.green.complete"],
    color: "green", sound: "psfx.cantrips.toll-the-dead.v1.001", impact: false },
  "shocking-grasp": { kind: "onTarget", animation: ["jb2a.static_electricity.01.{color}", "jb2a.static_electricity.01.blue"], color: "blue",
    sound: "psfx.cantrips.shocking-grasp.v1.001", impact: false },
  "mind-sliver": { kind: "onTarget", animation: ["jb2a.icon.runes.{color}", "jb2a.icon.runes.orange"], color: "pink",
    sound: "psfx.cantrips.mind-sliver.v1" },
  "vicious-mockery": { kind: "onTarget", animation: ["jb2a.icon.music_note.{color}", "jb2a.icon.music_note.blue"], color: "purple",
    sound: "psfx.1st-level-spells.dissonant-whispers.v1.001" },
  "dissonant-whispers": { kind: "onTarget", animation: ["jb2a.icon.music_note.{color}", "jb2a.icon.music_note.blue"], color: "purple",
    sound: "psfx.1st-level-spells.dissonant-whispers.v1.001" },
  "poison-spray": { kind: "onTarget", animation: ["jb2a.icon.poison.{color}", "jb2a.icon.poison.dark_green"], color: "dark_green",
    sound: "psfx.cantrips.poison-spray.v1" },
  "cure-wounds": { kind: "heal", animation: ["jb2a.cure_wounds.400px.{color}", "jb2a.cure_wounds.400px.blue"], color: "blue",
    sound: SPELL_SOUNDS.heal },
  "mass-cure-wounds": { kind: "heal", animation: ["jb2a.cure_wounds.400px.{color}", "jb2a.cure_wounds.400px.blue"], color: "blue",
    sound: SPELL_SOUNDS.heal },
  "healing-word": { kind: "heal", animation: ["jb2a.healing_generic.200px.{color}", "jb2a.healing_generic.200px.green"], color: "green",
    sound: SPELL_SOUNDS.heal },
  "mass-healing-word": { kind: "heal", animation: ["jb2a.healing_generic.200px.{color}", "jb2a.healing_generic.200px.green"], color: "green",
    sound: SPELL_SOUNDS.heal },
  "heal": { kind: "heal", animation: ["jb2a.healing_generic.burst.yellowwhite", "jb2a.healing_generic.400px.yellow"], color: "yellow",
    sound: SPELL_SOUNDS.heal },
  "mass-heal": { kind: "heal", animation: ["jb2a.healing_generic.burst.yellowwhite", "jb2a.healing_generic.400px.yellow"], color: "yellow",
    sound: SPELL_SOUNDS.heal },
  "prayer-of-healing": { kind: "heal", animation: ["jb2a.healing_generic.03.burst.bluegreen"], color: "green", sound: SPELL_SOUNDS.heal }
});

/** Sauvegarde réussie (D8, défaut retenu) : impact plus petit et plus bas. */
export const SAVED = Object.freeze({ scale: 0.6, volume: 0.35 });

/** Écart entre deux projectiles d'un même sort (Projectile magique, Rayon ardent). */
export const DART_GAP = 220;

/* -------------------------------------------- */
/*  Lot 3 : aptitudes, marques, bénédictions     */
/* -------------------------------------------- */

/** Sons PSFX des aptitudes. */
export const FEATURE_SOUNDS = Object.freeze({
  boon: "psfx.conditions.boon.002.01",
  bane: "psfx.conditions.generic-layer.002",
  bless: "psfx.1st-level-spells.bless.v1.001",
  shield: "psfx.1st-level-spells.shield-spell.intro.v1.003",
  mistyOut: "psfx.2nd-level-spells.misty-step.v1.intro.generic",
  mistyIn: "psfx.2nd-level-spells.misty-step.v1.outro.generic",
  inspiration: "psfx.class-features.bardic-inspiration.v1.keyOfC.001",
  smiteCaster: "psfx.class-features.divine-smite.v1.001.caster",
  smiteTarget: "psfx.class-features.divine-smite.v1.001.target"
});

/**
 * Aptitudes et sorts sans dégâts, par identifiant dnd5e (exceptions, même forme que SPELLS). `kind` "onTarget" : sur chaque cible (le
 * lanceur s'il n'en désigne pas) ; "teleport" : disparition sur place, réapparition à l'arrivée (Foulée brumeuse) ; `noCast` : pas
 * d'incantation (aptitude de classe, réaction).
 */
export const FEATURES = Object.freeze({
  "hunters-mark": { kind: "onTarget", animation: ["jb2a.hunters_mark.pulse.01.{color}", "jb2a.hunters_mark.pulse.01.green"], color: "green",
    sound: FEATURE_SOUNDS.bane },
  "hex": { kind: "onTarget", animation: ["jb2a.icon.skull.{color}", "jb2a.icon.skull.purple"], color: "purple", sound: FEATURE_SOUNDS.bane },
  "bless": { kind: "onTarget", animation: ["jb2a.bless.400px.intro.{color}", "jb2a.bless.400px.intro.yellow"], color: "yellow",
    sound: FEATURE_SOUNDS.bless },
  "bane": { kind: "onTarget", animation: ["jb2a.markers.fear.dark_purple.01"], color: "dark_purple", sound: FEATURE_SOUNDS.bane },
  "shield": { kind: "onTarget", animation: ["jb2a.shield.01.complete.01.{color}", "jb2a.shield.01.complete.01.blue"], color: "blue",
    sound: FEATURE_SOUNDS.shield, noCast: true },
  "shield-of-faith": { kind: "onTarget", animation: ["jb2a.shield.01.complete.01.{color}", "jb2a.shield.01.complete.01.blue"],
    color: "yellow", sound: FEATURE_SOUNDS.boon },
  "bardic-inspiration": { kind: "onTarget", animation: ["jb2a.bardic_inspiration.{color}", "jb2a.bardic_inspiration.greenorange"],
    color: "orange", sound: FEATURE_SOUNDS.inspiration, noCast: true },
  "misty-step": { kind: "teleport", animation: ["jb2a.misty_step.01.{color}", "jb2a.misty_step.01.blue"],
    arrive: ["jb2a.misty_step.02.{color}", "jb2a.misty_step.02.blue"], color: "blue", sound: FEATURE_SOUNDS.mistyOut,
    arriveSound: FEATURE_SOUNDS.mistyIn, noCast: true },
  "lay-on-hands": { kind: "heal", animation: ["jb2a.healing_generic.burst.yellowwhite", "jb2a.healing_generic.400px.yellow"],
    color: "yellow", sound: SPELL_SOUNDS.heal, noCast: true },
  "second-wind": { kind: "heal", animation: ["jb2a.healing_generic.burst.greenorange"], color: "orange", sound: SPELL_SOUNDS.heal,
    noCast: true },
  "eyebite": { kind: "onTarget", animation: ["jb2a.eyes.01.{color}.single", "jb2a.eyes.01.dark_green.single"], color: "dark_green",
    sound: FEATURE_SOUNDS.bane },
  "cause-fear": { kind: "onTarget", animation: ["jb2a.markers.fear.dark_purple.01"], color: "dark_purple", sound: FEATURE_SOUNDS.bane },
  "finger-of-death": { kind: "onTarget", animation: ["jb2a.toll_the_dead.{color}.skull_smoke", "jb2a.toll_the_dead.green.skull_smoke"],
    color: "green", sound: "psfx.impacts.magicaleffects.necrotic", impact: false },
  "absorb-elements": { kind: "onTarget", animation: ["jb2a.energy_strands.overlay.{color}.01", "jb2a.energy_strands.overlay.blue.01"],
    color: "blue", sound: FEATURE_SOUNDS.boon, noCast: true },
  "channel-divinity": { kind: "onTarget", animation: ["jb2a.sacred_flame.target.{color}", "jb2a.sacred_flame.target.yellow"],
    color: "yellow", cast: ["jb2a.sacred_flame.source.{color}", "jb2a.sacred_flame.source.yellow"],
    castSound: "psfx.cantrips.sacred-flame.v1.001.caster", sound: "psfx.cantrips.sacred-flame.v1.001.target", impact: false },
  "channel-divinity-cleric": { kind: "onTarget", animation: ["jb2a.sacred_flame.target.{color}", "jb2a.sacred_flame.target.yellow"],
    color: "yellow", cast: ["jb2a.sacred_flame.source.{color}", "jb2a.sacred_flame.source.yellow"],
    castSound: "psfx.cantrips.sacred-flame.v1.001.caster", sound: "psfx.cantrips.sacred-flame.v1.001.target", impact: false },
  "charm-person": { kind: "onTarget", animation: ["jb2a.markers.heart.pink.03"], color: "pink", sound: FEATURE_SOUNDS.bane },
  "charm-monster": { kind: "onTarget", animation: ["jb2a.markers.heart.pink.03"], color: "pink", sound: FEATURE_SOUNDS.bane },
  "friends": { kind: "onTarget", animation: ["jb2a.markers.heart.pink.01"], color: "pink", sound: FEATURE_SOUNDS.bane },
  "animal-friendship": { kind: "onTarget", animation: ["jb2a.markers.heart.pink.01"], color: "pink", sound: FEATURE_SOUNDS.boon },
  "hold-person": { kind: "onTarget", animation: ["jb2a.markers.chain.spectral_standard.complete.02.blue"], color: "blue",
    sound: FEATURE_SOUNDS.bane },
  "hold-monster": { kind: "onTarget", animation: ["jb2a.markers.chain.spectral_standard.complete.02.blue"], color: "blue",
    sound: FEATURE_SOUNDS.bane },
  "tashas-hideous-laughter": { kind: "onTarget", animation: ["jb2a.markers.music.greenorange"], color: "green", sound: FEATURE_SOUNDS.bane },
  "ottos-irresistible-dance": { kind: "onTarget", animation: ["jb2a.markers.music.greenorange"], color: "green", sound: FEATURE_SOUNDS.bane },
  "crown-of-madness": { kind: "onTarget", animation: ["jb2a.markers.horror.purple.03"], color: "purple", sound: FEATURE_SOUNDS.bane },
  "blindness-deafness": { kind: "onTarget", animation: ["jb2a.smoke.puff.centered.grey"], color: "white", sound: FEATURE_SOUNDS.bane },
  "banishment": { kind: "onTarget", animation: ["jb2a.portals.vertical.ring.bright_yellow"], color: "yellow", sound: FEATURE_SOUNDS.bane },
  "imprisonment": { kind: "onTarget", animation: ["jb2a.portals.vertical.ring.bright_yellow"], color: "yellow", sound: FEATURE_SOUNDS.bane },
  "maze": { kind: "onTarget", animation: ["jb2a.portals.vertical.ring.bright_yellow"], color: "yellow", sound: FEATURE_SOUNDS.bane },
  "polymorph": { kind: "onTarget", animation: ["jb2a.smoke.puff.centered.grey"], color: "white", sound: FEATURE_SOUNDS.bane },
  "true-polymorph": { kind: "onTarget", animation: ["jb2a.smoke.puff.centered.grey"], color: "white", sound: FEATURE_SOUNDS.bane },
  "flesh-to-stone": { kind: "onTarget", animation: ["jb2a.markers.shield_cracked.purple.03"], color: "purple", sound: FEATURE_SOUNDS.bane },
  "animal-shapes": { kind: "onTarget", animation: ["jb2a.smoke.puff.centered.grey"], color: "white", sound: FEATURE_SOUNDS.boon },
  "shapechange": { kind: "onTarget", animation: ["jb2a.smoke.puff.centered.grey"], color: "white", sound: FEATURE_SOUNDS.boon },
  "enlarge-reduce": { kind: "onTarget", animation: ["jb2a.energy_strands.complete.blue.01"], color: "blue", sound: FEATURE_SOUNDS.boon },
  "levitate": { kind: "onTarget", animation: ["jb2a.energy_strands.complete.blue.01"], color: "blue", sound: FEATURE_SOUNDS.boon },
  "telekinesis": { kind: "onTarget", animation: ["jb2a.energy_strands.complete.blue.01"], color: "blue", sound: FEATURE_SOUNDS.boon },
  // Booming Blade (Tasha's, DAS · Core §594): cast on the caster's own weapon — a thunder charge crackles on the caster (the
  // weapon's swing follows with the attack; the burst when the target moves: data/bearer.mjs).
  "booming-blade": { kind: "onTarget", animation: ["jb2a.static_electricity.01.{color}", "jb2a.static_electricity.01.blue"], color: "blue",
    sound: "psfx.impacts.magicaleffects.lightning" },
  "heat-metal": { kind: "onTarget", animation: ["jb2a.flames.01.orange"], color: "orange", sound: "psfx.impacts.magicaleffects.fire" },
  "ray-of-enfeeblement": { kind: "shot", animation: ["jb2a.ranged.04.projectile.01.{color}", "jb2a.ranged.04.projectile.01.green"],
    color: "green", sound: SPELL_SOUNDS.projectile },
  "divine-smite": { kind: "onTarget", animation: ["jb2a.divine_smite.target.{color}", "jb2a.divine_smite.target.blueyellow"],
    color: "yellow", cast: ["jb2a.divine_smite.caster.blueyellow"], castSound: FEATURE_SOUNDS.smiteCaster, sound: FEATURE_SOUNDS.smiteTarget,
    impact: false }
});

/**
 * Sort ou aptitude utilitaire sans exception (activité « utility » d'un sort) : bienfait sur un allié ou soi, marque sur un ennemi.
 * Les actions de base (Foncer, Esquiver…) et les objets ne sont jamais animés par cette règle.
 */
export const UTILITY = Object.freeze({
  boon: { kind: "onTarget", animation: ["jb2a.condition.boon.01.001.green"], color: "green", sound: FEATURE_SOUNDS.boon },
  bane: { kind: "onTarget", animation: ["jb2a.condition.curse.01.001.red"], color: "red", sound: FEATURE_SOUNDS.bane }
});

/**
 * Dégâts ajoutés au jet d'une arme par DAS · Core (carte de dégâts `flags.dnd5e-combat.<clé>`) : joués sur la cible au jet de dégâts.
 * Les châtiments (`smite`) passent par runtime/smites.mjs (BLFX, sinon AA, sinon `SMITES`).
 */
export const RIDERS = Object.freeze({
  sneak: { animation: ["jb2a.sneak_attack.{color}", "jb2a.sneak_attack.dark_green"], color: "dark_green", scale: 1.3,
    sound: "psfx.impacts.slashing.v1" }
});

/** Châtiments joués par ce module quand ni BLFX ni AA ne les jouent, par identifiant ; sinon l'impact de leur type de dégâts. */
export const SMITES = Object.freeze({
  "divine-smite": { animation: ["jb2a.divine_smite.target.{color}", "jb2a.divine_smite.target.blueyellow"], color: "yellow",
    sound: FEATURE_SOUNDS.smiteTarget },
  "searing-smite": { damage: "fire" }, "thunderous-smite": { damage: "thunder" }, "wrathful-smite": { damage: "psychic" },
  "blinding-smite": { damage: "radiant" }, "staggering-smite": { damage: "psychic" },
  "branding-smite": { damage: "radiant" }, "banishing-smite": { damage: "force" }
});

/* -------------------------------------------- */
/*  Lot 4 : exceptions par identifiant            */
/* -------------------------------------------- */

/**
 * Identifiant → identifiant anglais qui a déjà sa recette (« joue comme ») : une arme (`scimitar`), un mot d'attaque naturelle (`bite`,
 * `claw`), un sort ou une aptitude des tables ci-dessus. Pour les capacités de suppléments (Ravenloft) qui ressemblent à une capacité
 * connue. D'autres modules en ajoutent par le champ `strikes` du hook `darsh-animations.register` (créatures de campagne, identifiants
 * dans leur langue : `cos-morsure` → `bite`), ou y donnent une recette complète (même forme que `FEATURES`).
 */
export const ALIASES = Object.freeze({
  "vampiric-bite": "bite",
  "morsure-vampirique": "bite",
  "turn-undead": "channel-divinity-cleric",
  "channel-divinity-turn-undead": "channel-divinity-cleric",
  "hideous-laughter": "tashas-hideous-laughter",
  "raise-dead": "heal"
});

/** Les formes de recette qu'une table enregistrée peut donner (rendues par le rendu des sorts). */
export const RECIPE_KINDS = Object.freeze(["shot", "onTarget", "heal", "teleport"]);

/* -------------------------------------------- */
/*  Écoles de magie (sorts sans dégâts)           */
/* -------------------------------------------- */

/**
 * Par école dnd5e (`system.school`) : le cercle de l'école sur le lanceur, la rune de l'école sur la cible. Pour les sorts sans dégâts ni
 * exception (Injonction, Suggestion, Détection de la magie, Arme magique…), au lieu d'une incantation et d'un impact neutres.
 */
export const SCHOOLS = Object.freeze({
  abj: { name: "abjuration", color: "blue" },
  con: { name: "conjuration", color: "yellow" },
  div: { name: "divination", color: "blue" },
  enc: { name: "enchantment", color: "pink" },
  evo: { name: "evocation", color: "red" },
  ill: { name: "illusion", color: "purple" },
  nec: { name: "necromancy", color: "green" },
  trs: { name: "transmutation", color: "yellow" }
});

/** Le cercle et la rune d'une école (noms Sequencer du JB2A gratuit). */
export const schoolSign = s => `jb2a.magic_signs.circle.02.${s.name}.complete.${s.color}`;
export const schoolRune = s => `jb2a.magic_signs.rune.${s.name}.complete.${s.color}`;
