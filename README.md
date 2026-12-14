# DAS Legacy · Animations (`darsh-animations`)

[![Tests](https://github.com/Janner3D/darsh-animations/actions/workflows/tests.yml/badge.svg?branch=codex%2F2014-rules)](https://github.com/Janner3D/darsh-animations/actions/workflows/tests.yml)

**[Website](https://darshyne.github.io)** · **[Discord](https://discord.gg/PDSq8dYdTP)** (questions, bugs, ideas)

> **Beta.** Darshyne's Automation Suite is still in beta: not every spell and feature is covered yet, and things may change
> between versions. If something doesn't behave as it should, tell us on [Discord](https://discord.gg/PDSq8dYdTP) or
> [open an issue](https://github.com/Janner3D/darsh-animations/issues).

Part of **Darshyne's Automation Suite (DAS)**. BLFX (Boss Loot) animations for the abilities BLFX does not
recognise by itself: Ravenloft: The Horrors Within, third-party creatures, high-level Player's Handbook spells.

The module adds its animations to BLFX's **Custom Auto-Rec** when the world loads, on the GM's client; BLFX then
plays them. Your own custom animations are kept.

Two things BLFX cannot see are played by the module itself, through Sequencer: traps (no source token), and
**walls drawn point by point** by DAS Legacy · Core (Wall of Fire: a looping wall of flames along each segment, or a
ring, for as long as the spell's region is on the scene).

**Potions and consumables** get visual feedback too, played by the module when the item is used: a potion drunk
or administered, a poison applied, a flask thrown (Alchemist's Fire, Acid, Holy Water, Oil), a scroll read, food and
drink. Every Player's Handbook and Dungeon Master's Guide potion has its own colour, and the striking ones a
signature effect (Invisibility fades, Gaseous Form turns to mist, Flying spreads wings, Growth and Diminution
swell or shrink…). Four renderers, in this order by default (change it in the **"Animation sources"** window, below):

1. **Boss Loot (BLFX)** — drinking sounds, glows, splashes and signature animations from the BLFX asset pack;
2. **JB2A + PSFX** — animations from the **free** JB2A module (`JB2A_DnD5e`; the Patreon version works too, it keeps
   the same names) and sounds from **PSFX** (`psfx` or `psfx-patreon`, optional: without it the animations play silently);
3. **Token Magic FX** — a pulsing glow on the token (plus fade, blur, scale, bloom or shockwave), which removes
   itself;
4. **Built-in** — with none of them: a coloured ring pulsing around the token, **green** for a beneficial effect,
   **red** for a harmful one, **blue** for a neutral one.

Traps follow the same order (with JB2A: falling rocks, spikes, fumes, fire, impacts by damage type; with Token Magic
FX: a red glow and shockwave; built-in: a red ring on each victim). Spell walls are drawn with BLFX or JB2A. **Spell
areas** that nothing else animates (no BLFX, or a spell BLFX does not know) get a JB2A animation fitted to the area
(a cone or line stretched from its origin, the rest sized to the area; looping for as long as a lasting area such as
Moonbeam or Web stays), otherwise a Token Magic FX effect by damage type. The Custom Auto-Rec needs BLFX.

### Automated Animations

[Automated Animations](https://github.com/theripper93/autoanimations) recognises items by their **English name**, so
in a translated world it finds nothing. With this module active (world setting **"Automated Animations in every
language"**, on by default), when Automated Animations finds nothing with the translated name, it is given the matching
entry of its own list, found from the item's English name kept by Babele, its dnd5e identifier, its base weapon
(*Épée longue* → *Longsword*), or the translation table of the world's language — `module/names/fr.json` for French
(3 700 names of the SRD, from [dnd5e_fr-FR](https://github.com/adgranger/foundryvtt-dnd5e-lang-fr-fr), MIT). Names with
apostrophes (*Hunter's Mark*) and placed areas work too. Your own entries in another language still win. This replaces
the "Automated Animation for Babele" module. Other languages: add `module/names/<code>.json`
(same shape), or call `game.modules.get("darsh-animations").api.aaNames({ "Local name": "English Name" })`.

**Automated Animations is not needed.** Without BLFX, this module alone animates weapon attacks, targeted spells, healing,
features and conditions with Sequencer, JB2A (free or Premium) and PSFX sounds. Automated Animations stays useful as an
optional **customisation tool**: the animations you customise in it (on an item, or an entry you add or edit in its
Auto-Rec) still play, before this module, which then stays silent for that item; its built-in entries stay silent whenever
this module or BLFX animates the item. With BLFX also active, **"Automated Animations: customised only, gives way to BLFX"**
(on by default) keeps your customised animations silent for the items BLFX animates, since BLFX cannot be silenced item by
item. Not covered: Automated Animations' critical-hit animation, active effects and ammunition (it only looks at their
own, translated, names).

## Animation sources

Module settings → **"Animation sources"** (GM only; a tool of the DAS settings window when DAS Legacy · Core is active) shows:

- **Detection** — BLFX, JB2A (free or Premium), PSFX, Token Magic FX, Automated Animations and Sequencer, with their
  state and version, and what to fix (Sequencer missing, both JB2A versions active, PSFX missing, the BLFX setting
  "Custom Auto-Rec Updates" not ticked, a module installed but not enabled).
- **Source order** — drag the rows or use the arrows; untick a source so DAS Legacy · Animations stops using it. Default:
  BLFX, Automated Animations + JB2A + PSFX (your **customised** AA animations only), DAS Legacy · Animations + JB2A + PSFX, Token
  Magic FX, built-in.
- **By domain** — attacks and spells, conditions, consumables, traps, spell walls, spell areas, door locks, summons:
  the source that will play with what is installed, and a box to turn the domain off.

BLFX always stays first when it is active: it plays whatever its Auto-Rec recognises by itself, and the other sources
give way to it for those items. Unticking it only stops what DAS Legacy · Animations asks of it (consumables, traps, walls,
doors, smites).

## Animated tokens for summons

When a spell summons its creature, the new token gets **JB2A's animated art** instead of the compendium image: Spiritual
Weapon, Mordenkainen's Sword, Flaming Sphere, Bigby's Hand (SRD: Arcane Hand), Mage Hand and Dancing Lights. Free JB2A is
enough; JB2A Premium offers many more looks (weapons, styles, colours).

- **Only that token changes**, never an actor (neither the compendium's nor a world one). Its previous image is kept in the
  token's flags.
- **Your own choice wins**: nothing changes when the spell's summon profile points to a world actor, or when the token image
  is not the compendium's (for instance you changed the image of the summoned actor's world copy).
- **Choosing the look**: right after the summon, a small window on the summoner's screen offers the looks your animation packs
  provide (weapon, then style and colour, with a preview). **"Same as last summon"** comes first: each character remembers its
  last look per spell.
- Settings: **"Animated token for summons (JB2A)"** (world, on by default) and **"Choose the summon's look each time"** (per
  user; off = the last look is reused without asking). The **Summons** domain of the "Animation sources" window must be on, with
  JB2A available.

## Reporting a bug

DAS Legacy · Core has a built-in bug report. Right after the problem, before reloading: *Game Settings* tab → **DAS Settings** →
*General* → **DAS bug report** → *Open the report* (or right-click a token → **Bug report…**). It gathers your Foundry,
dnd5e and DAS versions, your active modules, the errors DAS recorded (on the active GM, the players' too) and the engine's
latest actions. Player names become roles and the world name is hidden; nothing leaves your computer until you click.

Then [open a bug report](https://github.com/Janner3D/darsh-animations/issues/new?template=bug-report.yml): say what happens, what you
expected and how to make it happen again, and paste the report (**Copy** in its window). The window's **Open on GitHub**
button also opens a new issue with the report already in it. Never paste text from a book: this tracker is public.

Without DAS Legacy · Core (this module can run without it), copy the red lines of the browser console (F12) instead.

Questions are welcome on [Discord](https://discord.gg/PDSq8dYdTP); a bug reported there is copied here, so GitHub stays the
one list to follow.

## Legacy 2014 development build

This fork adapts [Darshyne’s original module](https://github.com/Darshyne/darsh-animations). Copy the module directory from codex/2014-rules to Data/modules/darsh-animations. Use Foundry 14 and dnd5e 6.x with Legacy rules. Only one edition can use this module ID. It works standalone. If using Core, enable Legacy Core 0.305.0 or later and disable Midi-QOL.

The default search uses the legacy SRD. The module recognizes 2014 potions, thrown flasks, Turn Undead, conjuration spells and GM-authored traps. Exact choices depend on installed providers. Explicit 2024 items are excluded from Legacy matching. No commercial assets or private catalogues are bundled.

> **Install an animation source yourself.** The module declares no dependency (not even a recommended one), so
> installing it offers nothing else to install. None of these is required:
> add **Boss Loot** (premium, through [its Patreon](https://www.patreon.com/BossLoot): once your Patreon is linked to
> your Foundry account, *BLFX Animation Editor Premium* and *BLFX Assets Pack-01* show up in *Install Module*), or the
> free **JB2A** and **PSFX** modules. The module uses whichever it finds.

- Recommended: **BLFX Animation Editor Premium** (`boss-loot-assets-premium`), and therefore Sequencer and the BLFX
  asset pack (`blfx-assets-pack01`). Without it, potions, consumables, traps, walls and areas use **JB2A** (free, `JB2A_DnD5e`) and
  **PSFX** (`psfx` or `psfx-patreon`) if present, otherwise **Token Magic FX** (`tokenmagic`), otherwise the built-in ring; nothing else
  is needed.
- With BLFX: in the Boss Loot module settings, tick **"BLFX Custom Auto-Rec Updates"**, then reload.
- Enable "DAS Legacy · Animations". On the next load, the console reports what was added.

## Translations

The module ships in English, French, Brazilian Portuguese (pt-BR translation by Henrique, [@henriquebot](https://github.com/henriquebot)), Italian, and Simplified Chinese (cn). To add a language, copy `module/lang/en.json` to
`module/lang/<code>.json`, translate the values (keep the keys and the `{placeholders}` as they are), and add an
entry to `languages` in `module/module.json`. Any key missing from a translation falls back to English.

## Adding animations from another module

A module (campaign creatures, a supplement) can add its own entries alongside these, without touching this
repository:

```js
Hooks.once("init", () => {
  Hooks.once("darsh-animations.register", register => register("my-module", {
    animations: { "my-identifier": [{ trigger: "afterAttack", activity: "attack", alias: "weapon.claw" }] },
    without: { "other-identifier": "nothing to show" },     // optional
    sources: ["my-module.creatures"]                        // optional: compendiums to search for these items
  }));
});
```

The hook is called once, at `setup` (so before the `ready` sync). The same is available as a direct call:
`game.modules.get("darsh-animations")?.api.register(source, table)`, followed by `api.sync()` if it comes after
`ready`; `api.registered()` tells what is registered. The shape of an animation is documented at the top of
`module/scripts/data/animations.mjs`; a malformed animation is dropped and reported in the console.

## Development

- `npm test` — core, registry, tables (animations, traps, walls, consumables). Checks against the BLFX catalogue (existing aliases, animations and
  sounds) read `prive/docs/` and are skipped when those files are missing.
- `npm run catalogue` — regenerates `prive/docs/catalogue-blfx.json` and `prive/docs/blfx-autorec.json` from the
  local BLFX install (`FOUNDRY_DATA` for a path other than `F:/Foundry V14/Data`). Indexes of a premium module:
  not published.
- `npm run catalogue:libre` — regenerates `docs/catalogue-jb2a.json` and `docs/catalogue-psfx.json`: every
  animation of the free JB2A module and every PSFX sound registered in Sequencer, with size and duration (`ffprobe`,
  if installed). These two modules are free, so the catalogues are published; `npm test` checks every JB2A and PSFX
  name the module uses against them.
- `npm run noms:fr` — regenerates `module/names/fr.json` from the local `dnd5e_fr-FR` module.
- `npm run inventaire` — regenerates `prive/docs/inventaire.md` and `prive/docs/table.md` (what is covered, what
  is missing), from the sibling repositories.

In-game checks run through the DAS Legacy · Core scenario runner (MCP connector), from the engine's repository:
`node tools/scenario.mjs "../Foundry dnd5e animations/tools/scenarios"`.

## License

Code under the MIT license (see `LICENSE`). Works best with the premium Boss Loot (BLFX) module, which is not provided:
this module contains none of its files, only names of animations to request from it. Not affiliated with, nor
endorsed by, Wizards of the Coast.

## Cross-module regression tests

[View GitHub Actions runs](https://github.com/Janner3D/darsh-animations/actions/workflows/tests.yml?query=branch%3Acodex%2F2014-rules)

Every push to `codex/2014-rules` and every pull request using this workflow runs the Core, Combat UI, Loot & Trade, Shadows & Ambience, Animations and Homebrew suites on Ubuntu with Node 22. The triggering repository uses the event commit (the proposed merge for a pull request). The other five repositories use their latest `codex/2014-rules` commits. Check the run summary for the six exact revisions.

To repeat the checks manually, select **Tests** in GitHub Actions, choose **Run workflow** and select **codex/2014-rules**. From GitHub CLI use `gh workflow run tests.yml --repo Janner3D/darsh-animations --ref codex/2014-rules`.

The runner installs locked dependencies, runs Vitest and ESLint in each repository, checks Core's generated reference and tests the companion contracts against that checkout. Release testing still needs an isolated Foundry installation for multiplayer, licensed content and the installed dnd5e stylesheet. This workflow has read-only repository access and does not publish releases.
