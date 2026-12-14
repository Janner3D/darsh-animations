/**
 * Le rendu autonome (SPEC §14) : quand ni BLFX ni Token Magic FX ne sont là, un anneau qui pulse autour du token, de la couleur de
 * l'humeur (vert positif, rouge négatif, bleu neutre). Rien n'est écrit dans un document : le MJ actif le dessine chez lui et le
 * diffuse par le socket du module (`module.json`, `socket: true`) ; chaque client le dessine sur son canevas, au-dessus des tokens
 * (`canvas.interface`), et seulement sur un token qu'il voit.
 *
 * Pas `canvas.ping` : il passe par l'activité de l'utilisateur (`game.user.broadcastActivity`, client/canvas/board.mjs:1871-1895),
 * qui déplace aussi le curseur du MJ chez tous les joueurs.
 */

import { MODULE_ID } from "./shared.mjs";
import { NATIVE } from "../data/consumables.mjs";

const SOCKET = `module.${MODULE_ID}`;

/** Dessine les anneaux sur ce client. `tokens` : uuids de tokens ; `color` : 0xRRGGBB. */
function draw({ tokens=[], color=0x40a0ff }={}) {
  if ( !canvas?.ready || !canvas.interface ) return 0;
  let drawn = 0;
  if ( !Array.isArray(tokens) ) return 0;
  for ( const uuid of new Set(tokens) ) {
    if ( typeof uuid !== "string" || !uuid.startsWith(canvas.scene.uuid + ".Token.") ) continue;
    const token = fromUuidSync(uuid, { strict: false })?.object;
    if ( !token || (token.scene !== canvas.scene) || !token.visible ) continue;
    pulse(token, color);
    drawn++;
  }
  return drawn;
}

/** Un anneau qui s'élargit et s'efface, `NATIVE.rings` fois, autour du token. */
function pulse(token, color) {
  const ticker = canvas.app.ticker;
  const g = new PIXI.Graphics();
  g.name = MODULE_ID + ".pulse";
  const { x, y } = token.center;
  g.position.set(x, y);
  canvas.interface.addChild(g);
  const size = Math.max(token.w, token.h);
  const start = performance.now();
  const total = NATIVE.duration * NATIVE.rings;
  const tick = () => {
    const elapsed = performance.now() - start;
    if ( g.destroyed || !canvas.ready || token.destroyed || !token.visible
      || (token.scene !== canvas.scene) || (elapsed >= total) ) {
      ticker.remove(tick);
      if ( !g.destroyed ) g.destroy();
      return;
    }
    g.clear();
    const t = (elapsed % NATIVE.duration) / NATIVE.duration;   // 0 → 1 dans chaque anneau
    const radius = size * (NATIVE.from + ((NATIVE.to - NATIVE.from) * t));
    const alpha = Math.sin(Math.PI * t);                       // apparaît, puis s'efface
    g.beginFill(color, 0.18 * alpha).drawCircle(0, 0, radius).endFill();
    g.lineStyle(NATIVE.width, color, 0.9 * alpha).drawCircle(0, 0, radius);
  };
  ticker.add(tick);
}

/** Chez le MJ actif : dessine chez soi et chez tous les autres clients. Rend le nombre d'anneaux dessinés ici. */
export function playNative(tokens, color) {
  const payload = { action: "pulse", tokens: tokens.map(t => t.document?.uuid ?? t.uuid).filter(Boolean), color };
  // A hidden target is local to the GM. Do not even send its UUID.
  const visible = tokens.filter(t => !(t.document ?? t).hidden).map(t => t.document?.uuid ?? t.uuid).filter(Boolean);
  if ( visible.length ) game.socket.emit(SOCKET, { ...payload, tokens: [...new Set(visible)] });
  return draw(payload);
}

export function registerNative() {
  game.socket.on(SOCKET, payload => {
    if ( payload?.action === "pulse" ) draw(payload);
  });
}
