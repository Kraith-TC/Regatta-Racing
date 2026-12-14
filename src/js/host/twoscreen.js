/* ============================================================
   TWO SCREENS IN ONE CLICK: teacher tab (?ctl=1) + TV tab (?tv=1).
   The TV window is opened first (needs the click), on the other monitor when the browser allows it;
   then this tab turns into the teacher tab. Popup blocked -> a box with both links.
   ============================================================ */
import {$, el} from '../core/util.js';
import {t} from '../core/i18n.js';

const net = () => (new URLSearchParams(location.search).get('net') === 'local' ? '&net=local' : '');
export const tvUrl = () => location.pathname + '?tv=1' + net();
export const ctlUrl = () => location.pathname + '?ctl=1' + net();

/** open (or focus) the TV window; null when the browser blocked it */
export async function openTvWindow() {
  let feat = 'popup=yes,width=1280,height=720';
  try {
    if ('getScreenDetails' in window) {
      const sd = await window.getScreenDetails(), other = sd.screens.find(s => s !== sd.currentScreen);
      if (other) feat = `popup=yes,left=${other.availLeft},top=${other.availTop},width=${other.availWidth},height=${other.availHeight}`;
    }
  } catch (e) { /* permission refused: normal window */ }
  return window.open(tvUrl(), 'answerregatta_tv', feat) || null;
}

function fallback() {
  const abs = p => location.origin + p;
  const box = el('div', {class: 'ovl'}, el('div', {class: 'dlg sm'},
    el('b', {text: t('twoBlocked')}),
    el('p', {}, el('a', {href: abs(tvUrl()), target: '_blank', text: '📺 ' + t('twoTv')})),
    el('p', {}, el('a', {href: abs(ctlUrl()), text: '🧑‍🏫 ' + t('twoCtl')})),
    el('div', {class: 'cf-b'}, el('button', {class: 'btn big', text: t('close'), onclick: () => box.remove()}))));
  document.body.append(box);
}

export async function launchTwoScreens() {
  const w = await openTvWindow();
  if (!w) { fallback(); return false; }
  location.href = ctlUrl();   // this tab becomes the teacher screen; the game state is kept in localStorage
  return true;
}
void $;
