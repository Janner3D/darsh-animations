/**
 * SPEC §21 : les attaques d'arme (lot 1), les sorts ciblés et les soins (lot 2) joués par ce module (JB2A gratuit ou Premium + sons
 * PSFX), pour se passer d'Automated Animations. Recettes : data/strikes.mjs ; choix : core/strikes.mjs.
 *
 * - **Avec DAS · Core** (niveau Assisté ou Complet, hors Théâtre de l'esprit) : au hook public `dnd5e-combat.resolution`. Une attaque
 *   (arme ou sort) joue une fois son verdict connu **après les réactions** (Bouclier compris : pas d'impact sur la créature) ; un sort à
 *   sauvegarde, une fois toutes les sauvegardes jetées (réussite : impact léger, D8) ; un soin ou des dégâts sans jet, au jet de dégâts.
 *   Une seule fois par résolution. Le Core a déjà attendu les dés 3D.
 * - **Sans lui** : au message d'attaque de dnd5e (touché contre la CA notée), ou à la carte d'utilisation d'une activité de sauvegarde, de
 *   soin ou de dégâts (impact plein), chez son auteur. Jamais les deux voies pour une même action.
 * - On se tait quand BLFX joue l'objet (son Auto-Rec), ou quand Automated Animations le joue (lot 5 : seulement ses animations
 *   personnalisées). Réglage de monde `strikes`. Un joueur coupe les effets chez lui par le réglage de Sequencer.
 * - Sequencer masque un effet selon la vision du spectateur : dans le noir, il ne voit que ce que voient ses tokens (voulu).
 */
import { MODULE_ID, jb2aActive, log } from "./shared.mjs";
import { RESOLUTION_HOOK, engineMessageFlags, engineResolves } from "../adapter/engine.mjs";
import { addSound, known } from "./sequencer.mjs";
import { blfxPlays } from "./blfxmap.mjs";
import { aaPlays, englishKeysOf } from "./aa.mjs";
import { strikes as registeredStrikes, silenced } from "./registry.mjs";
import { chain, domainOn, yieldBlfx } from "./sources.mjs";
import { CRITICAL_SCALE, SAVED_IMPACT, applyAliases, carriesActivity, chooseAction, chooseRider, hitDelay, judgeAgainstAc, resolutionMoment, spellTimeline,
  strikeTimeline } from "../core/strikes.mjs";

const played = new Set();
/** Les utilisations (id du message d'utilisation) dont l'incantation a déjà été jouée, avant les dés. */
const casts = new Set();
/** Les utilisations dont l'effet a été joué (par la voie du Core ou par la carte) : jamais deux fois. */
const done = new Set();
/** Téléportations en cours (Foulée brumeuse) : id du token → ce qui se joue à l'arrivée, jusqu'à `until`. */
const teleports = new Map();
/** Le délai avant de jouer un utilitaire depuis sa carte quand DAS · Core ne l'a pas résolu (il n'ouvre de résolution qu'avec des cibles). */
const UTILITY_FALLBACK_MS = 1200;



/** Le résumé que core/strikes.mjs lit. */
export function strikeSummary(item, activity=null, { attackMode=null }={}) {
  const sys = item?.system ?? {};
  const parts = activity?.damage?.parts ?? [];
  const base = sys.damage?.base?.types ? [...sys.damage.base.types] : [];
  const damageTypes = [...new Set([...base, ...parts.flatMap(p => [...(p.types ?? [])])])];
  const { keys, own, ownKey } = applyAliases(englishKeysOf(item, activity), registeredStrikes());
  return {
    itemType: item?.type, weaponType: sys.type?.value, baseItem: sys.type?.baseItem || null, own, ownKey,
    keys, properties: [...(sys.properties ?? [])], attackMode, activityType: activity?.type ?? null,
    attackType: activity?.attack?.type?.value ?? null, classification: activity?.attack?.type?.classification ?? null, damageTypes,
    affects: activity?.target?.affects?.type ?? null, school: sys.school ?? null
  };
}

/** Le premier nom que Sequencer connaît parmi des candidats. */
const firstKnown = names => (names ?? []).find(known) ?? null;

/** Le token de l'acteur qui agit, sur la scène affichée. */
function sourceTokenOf(actor, speaker=null) {
  const scene = canvas.scene;
  if ( !scene ) return null;
  if ( (speaker?.scene === scene.id) && speaker.token ) return scene.tokens.get(speaker.token)?.object ?? null;
  return actor?.getActiveTokens?.(false, false)?.find(t => t.scene === scene) ?? null;
}

/* -------------------------------------------- */
/*  Rendus                                       */
/* -------------------------------------------- */

/** Un coup, un tir ou un lancer d'arme (lot 1). */
function playWeapon(sequence, choice, source, live) {
  const file = firstKnown(choice.animation);
  if ( !file ) return { skipped: `no known animation for ${choice.family}`, tried: choice.animation };
  const back = firstKnown(choice.back);
  const sounds = [];
  if ( addSound(sequence, choice.swoosh) ) sounds.push(choice.swoosh);
  const impactFile = firstKnown(choice.impact?.animation);
  const at = hitDelay(choice.kind);
  for ( const step of strikeTimeline(live) ) {
    const target = step.token;
    const scale = step.critical ? CRITICAL_SCALE : 1;
    const fx = sequence.effect().file(file).delay(step.delay);
    if ( choice.kind === "onTarget" ) fx.atLocation(target).scaleToObject(1.4 * scale);
    else if ( choice.kind === "shot" ) fx.atLocation(source).stretchTo(target).missed(!step.hit);
    else {
      // Coup : l'arme part de l'attaquant et s'oriente vers la cible, à cinq cases de large par case de token (taille des animations JB2A).
      const size = (source.document.width ?? 1) * 5 * scale;
      fx.atLocation(source).rotateTowards(target).anchor({ x: 0.4, y: 0.5 }).size(size, { gridUnits: true }).randomizeMirrorY()
        .missed(!step.hit);
    }
    if ( back && (choice.kind === "shot") ) {
      sequence.effect().file(back).atLocation(target).stretchTo(source).delay(step.delay + at + 100);
    }
    if ( step.impact && impactFile ) {
      const impact = sequence.effect().file(impactFile).atLocation(target).scaleToObject((choice.impact.scale ?? 1) * scale)
        .delay(step.delay + at);
      if ( step.critical ) impact.repeats(2, 180);
      if ( addSound(sequence, choice.impact.sound, { delay: step.delay + at, volume: step.critical ? 1 : 0.7 }) ) {
        sounds.push(choice.impact.sound);
      }
    }
  }
  return { played: file, back, sounds };
}

/** Un sort ciblé ou un soin (lot 2) : incantation sur le lanceur, projectile ou effet sur la cible, impact du type de dégâts. */
function playSpell(sequence, choice, source, live, { skipCast=false }={}) {
  const file = firstKnown(choice.animation);
  const castFile = skipCast ? null : firstKnown(choice.cast);
  const impactFile = firstKnown(choice.impact?.animation);
  if ( !file && !castFile && !impactFile ) return { skipped: `no known animation for ${choice.family}`, tried: choice.animation };
  const sounds = [];
  // Téléportation : on disparaît sur place ; la réapparition se joue quand le token arrive (updateToken).
  if ( choice.kind === "teleport" ) {
    if ( file ) sequence.effect().file(file).atLocation(source).scaleToObject(1.6);
    if ( choice.sound && addSound(sequence, choice.sound) ) sounds.push(choice.sound);
    teleports.set(source.document.id, { arrive: firstKnown(choice.arrive), sound: choice.arriveSound, until: Date.now() + 20000 });
    return { played: file, sounds, teleport: true };
  }
  let lead = 0;
  if ( castFile ) {
    sequence.effect().file(castFile).atLocation(source).scaleToObject(1.8).belowTokens();
    lead = 500;
  }
  if ( !skipCast && choice.castSound && addSound(sequence, choice.castSound) ) sounds.push(choice.castSound);
  const at = (choice.kind === "shot") ? hitDelay("shot") : 250;
  let first = true;
  for ( const step of spellTimeline(live) ) {
    const target = step.token;
    const scale = (step.critical ? CRITICAL_SCALE : 1) * (step.saved ? SAVED_IMPACT.scale : 1);
    const start = lead + step.delay;
    if ( file ) {
      const fx = sequence.effect().file(file).delay(start);
      if ( choice.kind === "shot" ) fx.atLocation(source).stretchTo(target).missed(!step.hit);
      else fx.atLocation(target).scaleToObject(1.5 * scale * (choice.scale ?? 1));
    }
    // Le son du sort à chaque projectile (Projectile magique), une fois sinon.
    if ( choice.sound && (first || (choice.kind === "shot")) && addSound(sequence, choice.sound, { delay: start,
      volume: step.saved ? SAVED_IMPACT.volume : choice.volume }) ) sounds.push(choice.sound);
    if ( step.impact && impactFile ) {
      const impact = sequence.effect().file(impactFile).atLocation(target).scaleToObject((choice.impact.scale ?? 1) * scale)
        .delay(start + at);
      if ( choice.impact.tint ) impact.tint(choice.impact.tint);
      if ( step.critical ) impact.repeats(2, 180);
      if ( addSound(sequence, choice.impact.sound, { delay: start + at,
        volume: step.saved ? SAVED_IMPACT.volume : (step.critical ? 1 : 0.7) }) ) sounds.push(choice.impact.sound);
    }
    first = false;
  }
  return { played: file ?? castFile ?? impactFile, cast: castFile, impact: impactFile, sounds };
}

/**
 * Joue une action : attaque d'arme, sort ciblé, soin. `targets` : `[{ token: Token, hit, critical, reason, save, times }]`. Rend
 * `{ played, family, … }` ou `{ skipped }`.
 * @param {{ item: Item, activity?: object, source: Token, targets: object[], attackMode?: string }} action
 */
/** JB2A est-il une source utilisable des attaques (présent, pas coupé dans la fenêtre « Sources d'animation ») ? */
const ownOn = () => chain("strikes").includes("jb2a");
/** BLFX joue-t-il cet objet de lui-même, placé avant JB2A ? (Placé après : les deux jouent.) */
const blfxFirst = item => yieldBlfx("strikes", "jb2a") && blfxPlays(item);

/** Ce qui arrête un rendu avant même de choisir : `{ skipped }`, ou null. */
function gate({ item, activity, source }, force) {
  if ( !force && !domainOn("strikes") ) return { skipped: "strike animations turned off" };
  if ( !(force ? jb2aActive() : ownOn()) ) return { skipped: "JB2A (free or Premium) and Sequencer needed, and not turned off" };
  if ( !source ) return { skipped: "acting token not on the viewed scene" };
  if ( silenced(item) ) return { skipped: "no animation chosen for this object" };
  // Sort de zone : la zone est jouée ailleurs (BLFX, ou runtime/areas.mjs) ; pas d'impact par cible en plus.
  if ( activity?.target?.template?.type && (activity.type !== "attack") ) return { skipped: "area spell (played with its area)" };
  if ( !force && blfxFirst(item) ) return { skipped: "played by BLFX" };
  if ( !force && aaPlays(item, { activity, domain: "strikes" }) ) return { skipped: "played by Automated Animations" };
  return null;
}

/**
 * L'incantation seule, sur le lanceur, dès le lancement d'un sort (avant les dés : décision utilisateur, 2026-11-07). Le reste (projectile,
 * effet, impact) suit au verdict, sans la rejouer. Rien pour une attaque d'arme.
 */
export function playCast({ item, activity=null, source }, { force=false }={}) {
  const stop = gate({ item, activity, source }, force);
  if ( stop ) return stop;
  const choice = chooseAction(strikeSummary(item, activity));
  if ( choice?.action !== "spell" ) return { skipped: "not a spell" };
  const castFile = firstKnown(choice.cast);
  if ( !castFile ) return { skipped: `no known cast for ${choice.family}` };
  const sequence = new Sequence({ moduleName: MODULE_ID });
  sequence.effect().file(castFile).atLocation(source).scaleToObject(1.8).belowTokens();
  const sounds = (choice.castSound && addSound(sequence, choice.castSound)) ? [choice.castSound] : [];
  sequence.play();
  log(`cast (${choice.family}): ${item.name}`);
  return { cast: castFile, sounds, family: choice.family };
}

/**
 * Joue une action : attaque d'arme, sort ciblé, soin. `targets` : `[{ token: Token, hit, critical, reason, save, times }]`. `skipCast` :
 * l'incantation est déjà jouée (playCast). Rend `{ played, family, … }` ou `{ skipped }`.
 */
export function playStrike({ item, activity=null, source, targets=[], attackMode=null }, { force=false, skipCast=false, local=false }={}) {
  const stop = gate({ item, activity, source }, force);
  if ( stop ) return stop;
  const choice = chooseAction(strikeSummary(item, activity, { attackMode }));
  if ( !choice ) return { skipped: "nothing to animate for this activity" };
  const live = targets.filter(t => t.token);
  // A per-item recipe "on the caster": played on the caster, whatever was targeted.
  if ( choice.self ) live.splice(0, live.length, { token: source });
  // Bienfait, soin ou téléportation sans cible désignée : sur le lanceur.
  if ( !live.length && ["onTarget", "heal", "teleport"].includes(choice.kind)
    && ["utility", "heal", "teleport", "enchant", "transform", "check"].includes(activity?.type) ) live.push({ token: source });
  if ( !live.length ) return { skipped: "no target on the viewed scene" };
  const sequence = new Sequence({ moduleName: MODULE_ID });
  const result = (choice.action === "weapon") ? playWeapon(sequence, choice, source, live)
    : playSpell(sequence, choice, source, live, { skipCast });
  if ( result.skipped ) return result;
  // `local`: on this client only (a preview the GM asks for while building an object: the table does not see it).
  sequence.play(local ? { local: true } : undefined);
  log(`${choice.action} (${choice.family}): ${item.name} → ${live.map(t => `${t.token.name}${t.hit === false ? " (miss)"
    : t.critical ? " (crit)" : t.save?.success ? " (saved)" : ""}${(t.times > 1) ? ` ×${t.times}` : ""}`).join(", ")}`);
  return { ...result, family: choice.family, action: choice.action, kind: choice.kind, targets: live.map(t => t.token.name) };
}

/**
 * Ce rendu jouera-t-il cet objet (pour qu'une entrée livrée d'Automated Animations se taise, runtime/aa.mjs) ? Réglage allumé, JB2A
 * présent, pas une zone, une recette trouvée, BLFX ne le joue pas.
 */
export function strikesWouldPlay(item, activity=null) {
  if ( !domainOn("strikes") || !ownOn() ) return false;
  if ( activity?.target?.template?.type && (activity.type !== "attack") ) return false;
  if ( blfxFirst(item) ) return false;
  const acts = activity ? [activity] : [...(item?.system?.activities ?? [])];
  return acts.some(a => !!chooseAction(strikeSummary(item, a)));
}

/* -------------------------------------------- */
/*  Voie DAS · Core                              */
/* -------------------------------------------- */

async function onResolution(resolution, event) {
  const usage = resolution?.origin ?? resolution?.carrier;
  const moment = resolutionMoment(resolution, event);
  const opening = (event?.type === "opened") && usage && !casts.has(usage);
  if ( !moment && !opening ) return;
  if ( opening ) casts.add(usage);
  const activity = await fromUuid(resolution.activity).catch(() => null);
  const item = activity?.item ?? null;
  if ( !item ) return;
  // Potions et consommables sans jet d'attaque : runtime/consumables.mjs les joue à la carte d'utilisation (comme `playUsage`
  // sans le Core). Les jouer aussi ici donnait une incantation à l'ouverture, puis un second soin une fois la potion résolue.
  if ( (item.type === "consumable") && !resolution.plan?.attack ) return;
  const message = game.messages.get(resolution.attack?.messageId ?? resolution.carrier);
  const source = sourceTokenOf(item.actor, message?.speaker);
  // Incantation dès l'ouverture de la résolution (la carte d'utilisation), avant les dés.
  if ( opening && !moment ) {
    if ( playCast({ item, activity, source }).skipped ) casts.delete(usage);
    return;
  }
  if ( opening ) casts.delete(usage);   // ouverte avec son verdict (jet hors carte) : tout se joue d'un coup
  const key = `${resolution.id}:${resolution.attack?.messageId ?? moment}`;
  if ( played.has(key) ) return;
  played.add(key);
  if ( usage ) done.add(usage);
  const targets = (resolution.targets ?? []).filter(t => !t.unaffected && ((resolution.plan.darts > 0) ? (t.times ?? 0) > 0 : true))
    .map(t => ({ token: fromUuidSync(t.token, { strict: false })?.object ?? null, hit: t.hit, critical: t.critical, reason: t.reason,
      save: t.save, times: (resolution.plan.darts > 0) ? t.times : 1 }))
    .filter(t => t.token && (t.token.scene === canvas.scene));
  const attackMode = message?.rolls?.[0]?.options?.attackMode ?? message?.system?.mode ?? null;
  const result = playStrike({ item, activity, source, targets, attackMode }, { skipCast: casts.has(usage) });
  if ( result.skipped ) log(`animation skipped (${item.name}): ${result.skipped}`);
}

/* -------------------------------------------- */
/*  Voie dnd5e (sans DAS · Core)                 */
/* -------------------------------------------- */

/** Les cibles notées sur un message dnd5e (`system.targets`), sur la scène affichée. */
function notedTargets(message) {
  return (message.system?.targets ?? []).map(t => {
    const doc = fromUuidSync(t.token ?? t.actor, { strict: false });
    return { token: doc?.object ?? doc?.getActiveTokens?.(false, false)?.[0] ?? null, ac: t.ac };
  });
}

function onMessage(message) {
  if ( !message.isAuthor || played.has(message.id) ) return;
  if ( message.type === "damage" ) return onRiders(message);
  if ( !carriesActivity(message) ) return;   // carte de tour, de repos… : pas d'activité à lire (et dnd5e 6.1 lève sur une carte de tour)
  // DAS · Core ne résout pas un utilitaire sans cible : la carte le joue, sauf si le Core l'a fait entre-temps.
  if ( engineResolves() ) {
    const activity = message.getAssociatedActivity?.() ?? null;
    if ( (message.type !== "usage") || !["utility", "teleport", "enchant", "transform", "check"].includes(activity?.type) ) return;
    played.add(message.id);
    setTimeout(() => { if ( !done.has(message.id) ) playUsage(message, activity); }, UTILITY_FALLBACK_MS);
    return;
  }
  const activity = message.getAssociatedActivity?.() ?? null;
  if ( message.type === "attack" ) {
    played.add(message.id);
    const item = activity?.item ?? message.getAssociatedItem?.() ?? null;
    if ( !item ) return;
    const roll = message.rolls?.[0];
    const targets = judgeAgainstAc(roll, notedTargets(message)).filter(t => t.token && (t.token.scene === canvas.scene));
    const usage = message.system?.origin ?? message.getFlag?.("dnd5e", "originatingMessage") ?? null;
    const result = playStrike({ item, activity, source: sourceTokenOf(item.actor, message.speaker), targets,
      attackMode: roll?.options?.attackMode ?? message.system?.mode ?? null }, { skipCast: !!usage && casts.has(usage) });
    if ( result.skipped ) log(`animation skipped (${item.name}): ${result.skipped}`);
    return;
  }
  // Carte d'utilisation d'un sort à jet d'attaque : l'incantation tout de suite, avant le jet ; le projectile suivra au message d'attaque.
  if ( (message.type === "usage") && (activity?.type === "attack") ) {
    played.add(message.id);
    const item = activity.item;
    if ( !playCast({ item, activity, source: sourceTokenOf(item?.actor, message.speaker) }).skipped ) casts.add(message.id);
    return;
  }
  // Carte d'utilisation d'une activité sans jet d'attaque : sauvegarde (résultats inconnus ici), soin, dégâts, utilitaire.
  if ( (message.type !== "usage") || !["save", "heal", "damage", "utility", "teleport", "enchant", "transform", "check"].includes(activity?.type) ) return;
  played.add(message.id);
  playUsage(message, activity);
}

/** Joue l'effet d'une carte d'utilisation (sauvegarde, soin, dégâts, utilitaire), une fois. */
function playUsage(message, activity) {
  done.add(message.id);
  const item = activity.item;
  if ( item?.type === "consumable" ) return;   // potions et consommables : runtime/consumables.mjs
  const targets = notedTargets(message).filter(t => t.token && (t.token.scene === canvas.scene));
  const result = playStrike({ item, activity, source: sourceTokenOf(item.actor, message.speaker), targets });
  if ( result.skipped ) log(`animation skipped (${item.name}): ${result.skipped}`);
}

/** Dégâts ajoutés au jet d'une arme par DAS · Core (Attaque sournoise : `flags.dnd5e-combat.sneak`), sur la cible. */
function onRiders(message) {
  const flags = engineMessageFlags(message);
  for ( const key of ["sneak"] ) {
    const rider = flags[key];
    if ( !rider?.target ) continue;
    played.add(message.id);
    const item = rider.item ? fromUuidSync(rider.item, { strict: false }) : null;
    if ( !domainOn("strikes") || !ownOn() || (item && blfxFirst(item)) ) continue;
    const doc = fromUuidSync(rider.target, { strict: false });
    const target = doc?.object ?? doc?.getActiveTokens?.(false, false)?.[0] ?? null;
    const choice = chooseRider(key);
    const file = firstKnown(choice?.animation);
    if ( !target || !file || (target.scene !== canvas.scene) ) continue;
    const sequence = new Sequence({ moduleName: MODULE_ID });
    sequence.effect().file(file).atLocation(target).scaleToObject(choice.scale);
    addSound(sequence, choice.sound);
    sequence.play();
    log(`rider ${key}: ${target.name}`);
  }
}

/** Arrivée d'une téléportation : la réapparition sur la nouvelle case. */
function onTokenMoved(doc, changes) {
  const pending = teleports.get(doc.id);
  if ( !pending || !(("x" in changes) || ("y" in changes)) ) return;
  teleports.delete(doc.id);
  if ( (Date.now() > pending.until) || !pending.arrive || (doc.parent !== canvas.scene) ) return;
  const size = canvas.grid.size;
  const at = { x: doc._source.x + (doc._source.width * size / 2), y: doc._source.y + (doc._source.height * size / 2) };
  const sequence = new Sequence({ moduleName: MODULE_ID });
  sequence.effect().file(pending.arrive).atLocation(at).size(doc._source.width * 1.6 * size).delay(150);
  addSound(sequence, pending.sound, { delay: 150 });
  sequence.play();
  log(`teleport: ${doc.name} arrives`);
}

/* -------------------------------------------- */
/*  Entrées                                      */
/* -------------------------------------------- */

/**
 * Pour vérifier en jeu (MJ, connecteur MCP), sans jet : `previewStrike({ item, activity, source, targets, miss, critical, saved, times,
 * attackMode })`. `item` : uuid, ou nom / identifiant d'un objet de l'acteur de `source` ; `activity` : id, ou type ("attack", "save",
 * "heal") ; `source`, `targets` : tokens de la scène affichée, par nom ou id.
 */
export async function previewStrike({ item, activity=null, source, targets=[], miss=false, critical=false, saved=false, times=1,
  attackMode=null }={}) {
  const find = ref => canvas.scene?.tokens.find(t => (t.id === ref) || (t.name === ref))?.object ?? null;
  const owned = find(source)?.actor?.items.find(i => (i.name === item) || (i.system?.identifier === item)) ?? null;
  const doc = owned ?? await fromUuid(item).catch(() => null);
  if ( !doc ) {
    const list = find(source)?.actor?.items.filter(i => [...(i.system?.activities ?? [])].length).map(i => i.name) ?? [];
    throw new Error(`item not found: ${item} (items with activities on ${source}: ${list.join(", ")})`);
  }
  const acts = doc.system?.activities;
  const act = (activity ? (acts?.get(activity) ?? acts?.find?.(a => a.type === activity)) : null)
    ?? acts?.find?.(a => ["attack", "save", "heal", "damage"].includes(a.type)) ?? acts?.find?.(a => ["utility", "teleport", "enchant", "transform", "check"].includes(a.type)) ?? null;
  return playStrike({ item: doc, activity: act, source: find(source), attackMode,
    targets: targets.map(find).filter(Boolean).map(token => ({ token, hit: (act?.type === "attack") ? !miss : null,
      critical: critical && !miss, reason: miss ? "miss" : "hit", save: (act?.type === "save") ? { success: saved } : null, times })) },
  { force: true });
}

export function registerStrikes() {
  game.settings.register(MODULE_ID, "strikes", {
    name: "DARSHANIM.Settings.Strikes.Name", hint: "DARSHANIM.Settings.Strikes.Hint",
    scope: "world", config: false, type: Boolean, default: true
  });
  Hooks.on(RESOLUTION_HOOK, (resolution, event) => {
    onResolution(resolution, event).catch(err => console.error(`${MODULE_ID} | strike animation`, err));
  });
  Hooks.on("createChatMessage", message => {
    try { onMessage(message); } catch(err) { console.error(`${MODULE_ID} | strike animation`, err); }
  });
  Hooks.on("updateToken", (doc, changes) => {
    try { onTokenMoved(doc, changes); } catch(err) { console.error(`${MODULE_ID} | teleport animation`, err); }
  });
}
