/**
 * Les animations, par identifiant dnd5e (`item.system.identifier`) : c'est la seule clé qui ne dépend pas de la langue.
 * La synchronisation retrouve dans le monde et les compendiums de SOURCES les items qui portent ces identifiants, et range
 * chaque animation sous leur nom et celui de leur activité, comme BLFX les cherche.
 *
 * Une animation :
 *   trigger      déclencheur BLFX : afterAttack, afterThrown, afterDamage, afterItemUse, afterActiveEffects, afterSummon,
 *                createTemplate (core/blfx.mjs, TRIGGERS)
 *   activity     facultatif : seulement les activités de ce type (attack, save, damage, heal, utility, summon…)
 *   activityId   facultatif : seulement cette activité (son id), quand l'item en a plusieurs du même type (Conduit divin)
 *   et SOIT
 *   alias        « type.clé » d'une animation que BLFX a déjà (weapon.claw, feat.deathly-touch, spell.command) ;
 *                aliasTrigger si son déclencheur diffère du nôtre. Seulement vers une macro VÉRIFIÉE purement visuelle :
 *                certaines de BLFX écrivent (la fuite brumeuse du vampire supprime le token, le changement de forme change
 *                son image, `demonicRestoration` le cache) — voir SPEC §3.
 *   SOIT
 *   template     un modèle de l'éditeur BLFX (core/blfx.mjs, TEMPLATES) et
 *   params       les constantes du modèle à changer (ANIMATION1, SOUND2, ENABLED3…) ; noms d'animation et de son pris
 *                dans le catalogue BLFX (`npm run catalogue` → prive/docs/catalogue-blfx.json, non publié), ou un groupe
 *                de longueurs (rayon : Sequencer choisit selon la distance)
 *   note         facultatif : pourquoi ce choix
 *
 * Choix des déclencheurs avec le moteur de combat :
 *  - une zone posée (sort, souffle, zone « sur soi » que le moteur pose d'office) → createTemplate, BLFX joue sur la région ;
 *  - une RÉACTION à zone n'a pas de région (le moteur l'utilise sans gabarit, `measuredTemplate: false`) → afterItemUse,
 *    animation sur soi, à l'échelle de la zone (rayon de 18 m = 24 cases de diamètre pour un token d'une case) ;
 *  - une attaque → afterAttack (BLFX attend la fin des dés) ; une sauvegarde sans zone → afterItemUse sur les cibles.
 *
 * D'autres modules ajoutent leurs propres entrées (créatures d'une campagne, options d'un supplément) sans toucher à ce
 * fichier : hook `darsh-animations.register` ou `api.register` (runtime/registry.mjs).
 */

/** Les compendiums parcourus en plus des items du monde (acteurs et items isolés). */
export const SOURCES = Object.freeze([
  "dnd5e.spells",
  "dnd5e.classfeatures",
  "dnd5e.monsters",
  "dnd5e.items"
]);

/* -------------------------------------------- */
/*  Gestes récurrents                           */
/* -------------------------------------------- */

const sound = (n, file) => file ? { [`SOUND_ENABLED${n}`]: true, [`SOUND${n}`]: file } : {};

/** Une entrée de modèle : `extra` donne d'autres constantes du modèle, et éventuellement sa `note`. */
const entry = (trigger, template, params, { note, ...extra }={}) =>
  ({ trigger, template, ...(note ? { note } : {}), params: { ...params, ...extra } });

/** Une animation sur le lanceur (modèle « On Target or Token », partie 1), rien sur les cibles. */
const onSelf = (animation, file, scale=2, extra={}) => entry("afterItemUse", "target",
  { ANIMATION1: animation, SCALE1: scale, ENABLED1: true, ...sound(1, file), ENABLED2: false, ENABLED3: false }, extra);

/** Une animation sur chaque cible (partie 3), avec un rayon depuis le lanceur si `beam`. */
const onTargets = (animation, file, { beam=null, scale=2, trigger="afterItemUse" }={}) => ({ trigger, template: "target",
  params: { ENABLED1: false, ...(beam ? { ENABLED2: true, ANIMATION2: beam } : { ENABLED2: false }),
    ENABLED3: true, ANIMATION3: animation, SCALE3: scale, ...sound(3, file) } });

/** Une explosion sur la zone posée autour du lanceur (cercle), sans lancement ni rayon. */
const burst = (animation, file, extra={}) => entry("createTemplate", "circle",
  { ENABLED1: false, ENABLED2: false, ENABLED3: true, ANIMATION3: animation, ...sound(3, file) }, extra);

/** Legacy Turn Undead is a separate save feature. Keep the exact activity filter for combined sheets. */
const turnUndead = activityId => ({ trigger: "afterItemUse", template: "target", activity: "save", ...(activityId ? { activityId } : {}),
  note: "Turn Undead: holy ring on the cleric, holy light on each undead",
  params: { ENABLED1: true, ANIMATION1: "blfx.spell.impact.ring_rays.1.color1", SCALE1: 3, ...sound(1, "blfx.sound.spell.cast.bless.1"),
    ENABLED2: false, ENABLED3: true, SCALE3: 1.5,
    ANIMATION3: "blfx.spell.cast.impact.holy_light1.color1",
    ...sound(3, "blfx.sound.misc.impact.radiant1.1") } });

/**
 * Une invocation (modèle « Summon » de BLFX, déclencheur « After Summon ») : un tourbillon sur le lanceur, puis la créature apparaît
 * (partie 3 : `HIDDEN_TARGET3`, BLFX la cache et la révèle dans l'éclat). Pas de rayon (partie 2).
 */
const summon = (cast, castSound, appear, appearSound, { scale=2, note }={}) => entry("afterSummon", "summon",
  { ENABLED1: true, ANIMATION1: cast, SCALE1: 2, ...sound(1, castSound), ENABLED2: false,
    ENABLED3: true, ANIMATION3: appear, SCALE3: scale, ...sound(3, appearSound) }, note ? { note } : {});

/* -------------------------------------------- */
/*  La table                                    */
/* -------------------------------------------- */

export const ANIMATIONS = Object.freeze({

  // Initial puff only. The 2014 cloud remains in place.
  "fetid-cloud": [burst("blfx.spell.template.circle.dust.puff.poison.gas.smoke.radial.1.color1", "blfx.sound.ability.breath.1",
    { note: "puff of poison gas over the cloud" })],

  /* ---- Lanternes (Manuel des joueurs, SRD) ---- */
  // Le moteur de combat les allume (effet lumineux, durée, huile, main libre : son SPEC §121). L'Auto-Rec intégrée de BLFX les
  // reconnaît par leur identifiant et ÉCRIT la lumière du token (`EquipmentMacros.lanternBullseyeUse`, macros/equipment/
  // equipmentMacros.js:150) : en double avec l'effet du moteur. L'Auto-Rec personnalisée passe avant l'intégrée
  // (BlfxMacroExecutor.js:194) — ces entrées la remplacent par un simple éclat de lumière sur le porteur, sans rien écrire.
  ...Object.fromEntries(["lantern-hooded", "hooded-lantern", "lantern-bullseye", "bullseye-lantern"].map(id => [id, [{
    ...onSelf("blfx.spell.cast.light_flare.1.center.color1", null, 1), activity: "utility",
    note: "replaces BLFX's built-in lantern macro, which writes the token light (the combat engine owns it)" }]])),

  /* ---- Murs posés par points (runtime/walls.mjs) ---- */
  // BLFX reconnaît le Mur de vent à la pose de son gabarit et l'étire sur la région du moteur, d'elle à elle-même (« stretching over
  // a distance of 0 ») — en double avec le mur que nous dessinons (data/walls.mjs). L'Auto-Rec personnalisée passe avant l'intégrée
  // (BlfxMacroExecutor.js:194) : au même déclencheur, une bourrasque sur le lanceur.
  "wind-wall": [{ ...entry("createTemplate", "target", { ANIMATION1: "blfx.misc.nature.air.wind.1.color1", SCALE1: 1.5, ENABLED1: true,
    ENABLED2: false, ENABLED3: false }), note: "replaces BLFX's built-in template animation: the wall itself is drawn along its points" }],
  // BLFX 3.5.4 reconnaît aussi le Mur de feu : à la pose de son gabarit, un mur de 60 ft qui ne suit pas le tracé ; aux dégâts, un
  // impact en double du nôtre (data/walls.mjs, `hit`). Ces deux déclencheurs : rien. Son animation de lancement reste ; son retrait
  // (`destroyTemplate`) écoute `destroyMeasuredTemplate` (bossLootFx.js:77), que nos régions ne déclenchent pas.
  "wall-of-fire": ["createTemplate", "afterDamage"].map(trigger => ({ ...entry(trigger, "target",
    { ENABLED1: false, ENABLED2: false, ENABLED3: false }), note: "silences BLFX's built-in wall: drawn along its points, hits played on damage" })),

  /* ---- Dhampir (Ravenloft) ---- */
  // Morsure vampirique : les crocs et le son de morsure de BLFX sur la cible, à l'attaque seulement (pas sur les activités Absorption
  // et Vigueur). Pas d'alias vers « blfx-bite-vampire » : sa partie afterDamage pose un effet de PV max réduits (Morsure infectieuse
  // du vampire de Boss Loot), le moteur s'occupe du drain. L'item du module premium n'a pas d'identifiant : dnd5e le tire du nom à
  // la création, traduit ou non — d'où les deux clés.
  ...Object.fromEntries(["vampiric-bite", "morsure-vampirique"].map(id => [id, [{ ...onTargets("blfx.ability.bite1.fangs1.attack1.color1",
    "blfx.sound.ability.bite.1", { scale: 1.5, trigger: "afterAttack" }), activity: "attack", note: "dhampir bite: fangs on the target" }]])),

  /* ---- Clerc (Manuel des joueurs) ---- */
  "channel-divinity": [turnUndead("aOptL5pMaj3WtR8S")],
  "channel-divinity-cleric": [turnUndead("aOptL5pMaj3WtR8S")],
  "turn-undead": [turnUndead()],
  "channel-divinity-turn-undead": [turnUndead()],

  /* ---- Invocations sans animation BLFX (issue dnd5e-combat#38) ---- */
  // BLFX 3.5.4 anime à la pose (« After Summon ») Bête, Fée, Mort-vivant, Aberration, Élémentaire, Construct, Animation des morts…
  // (animationMap.js), pas ces sorts-ci : la créature apparaissait sans rien. Le profil choisi (Vengeur / Défenseur…) ne change rien.
  "summon-celestial": [summon("blfx.spell.cast.swirl1.magic1.light_wheels.1.color1", "blfx.sound.spell.cast.bless.1",
    "blfx.spell.cast.impact.holy_light2.color1", "blfx.sound.misc.impact.radiant1.1", { note: "celestial spirit: holy light" })],
  "summon-fiend": [summon("blfx.spell.cast.swirl1.fire1.orange", "blfx.sound.spell.cast.fire.1",
    "blfx.misc.spell.bubble1.explosion1.fire.above.orange", "blfx.sound.misc.impact.fire1.2", { note: "fiendish spirit: hellfire" })],
  ...Object.fromEntries(["summon-draconic-spirit", "summon-dragon"].map(id => [id, [summon("blfx.spell.cast.swirl1.magic1.light_wheels.1.color1", "blfx.sound.misc.impact.summon1.3",
    "blfx.spell.impact.thunderous_smite.1.color1", "blfx.sound.ability.roar.dragon.4", { scale: 2.5, note: "draconic spirit: roar" })]])),
  ...Object.fromEntries(["conjure-animals", "conjure-woodland-beings", "conjure-minor-elementals", "conjure-celestial", "conjure-elemental", "conjure-fey"].map(id => [id, [summon("blfx.spell.cast.swirl1.magic1.light_wheels.1.color1", "blfx.sound.misc.impact.summon1.3",
    "blfx.spell.template.circle.school.conjuration1.loop.color1", "blfx.sound.misc.teleport1.conjure1.summon1.2")]])),
  "animate-objects": [summon("blfx.spell.cast.swirl1.magic1.light_wheels.1.color1", "blfx.sound.misc.impact.summon1.1",
    "blfx.spell.template.circle.school.conjuration1.loop.color1", "blfx.sound.misc.teleport1.conjure1.summon1.4", { scale: 1.5 })],
  "create-undead": [summon("blfx.spell.template.circle.school.necromancy1.loop.color1", "blfx.sound.spell.summon_undead1.complete.1",
    "blfx.spell.impact.damage.necrotic.1.color1", null, { note: "undead rising" })],

  /* ---- Sorts sans animation BLFX (Xanathar's, haut niveau) ---- */
  "absorb-elements": [onSelf("blfx.spell.misc.shield5.magic.protection.energy.fire1.loop.color1", "blfx.sound.spell.resistance.1", 1.5)],
  "cause-fear": [onTargets("blfx.condition.frightened1.dread.fear.skull.loop.red", "blfx.sound.spell.cast.bane.1")],
  "eyebite": [onSelf("blfx.spell.cast.eye1.color1", "blfx.sound.spell.cast.charm_person.3", 1.5)],
  "commune": [onSelf("blfx.spell.cast.divination.1.color1", "blfx.sound.spell.magic_light1.3")],
  "raise-dead": [onTargets("blfx.spell.cast.revivify1.color1", "blfx.sound.spell.cast.heal.2")],
  "finger-of-death": [{ ...onTargets("blfx.spell.impact.damage.necrotic.1.color1", "blfx.sound.spell.cast.inflict_wounds.3",
    { beam: "blfx.spell.range.ray.burst5.missile.sinusoidal.impact.intro.black" }), activity: "save" }]
});

/**
 * Les capacités volontairement sans animation : rien à montrer (un déplacement, une règle), ou une animation qui gênerait
 * plus qu'elle n'aide. `npm run inventaire` les compte comme traitées.
 */
export const WITHOUT = Object.freeze({
  "mask-of-the-wild": "species trait (hiding), nothing to show"
});
