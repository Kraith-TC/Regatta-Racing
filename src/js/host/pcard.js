/* ============================================================
   PLAYER CARD: one card per sailor, used by the lobby, the players window and the teacher screen.
   Shows colour + hull icon, name (click the pencil to rename), status, score, and a two-step kick.
   `opt`: {pid, name, color, type, online, bot, correct, item, rank, nudge, onRename, onKick, onNudge}
   ============================================================ */
import {el} from '../core/util.js';
import {t} from '../core/i18n.js';
import {PART_ICON} from '../core/garage.js';
import {ITEMS} from '../core/config.js';

export function playerCard(o) {
  const st = o.bot ? 'bot' : o.online ? 'on' : 'off';
  const name = el('b', {class: 'pn', text: o.name, title: t('rename')});
  const edit = () => {
    const inp = el('input', {class: 'pin', value: o.name, maxlength: 20});
    const done = ok => { if (!inp.isConnected) return; const v = inp.value.normalize('NFC').trim().slice(0, 20); inp.replaceWith(name); if (ok && v && v !== o.name) { name.textContent = v; o.onRename(v); } };
    inp.onkeydown = e => { if (e.key === 'Enter') done(true); else if (e.key === 'Escape') done(false); e.stopPropagation(); };
    inp.onblur = () => done(true);
    name.replaceWith(inp); inp.focus(); inp.select();
  };
  name.onclick = edit;
  let armed = 0, kickT = null;
  const kick = el('button', {class: 'btn warn pk', text: '✕', title: t('kick')});
  kick.onclick = () => {
    if (!armed) { armed = 1; kick.textContent = t('kickSure'); kick.classList.add('armed'); kickT = setTimeout(() => { armed = 0; kick.textContent = '✕'; kick.classList.remove('armed'); }, 2500); return; }
    clearTimeout(kickT); o.onKick();
  };
  const tools = el('div', {class: 'ptools'}, el('button', {class: 'btn pe', text: '✏️', title: t('rename'), onclick: edit}));
  if (o.onNudge) tools.append(el('button', {class: 'btn', text: '⏪', onclick: () => o.onNudge(-1)}), el('button', {class: 'btn', text: '⏩', onclick: () => o.onNudge(1)}));
  tools.append(kick);
  const card = el('div', {class: 'pcard ' + st, 'data-pid': o.pid},
    el('div', {class: 'pav'}, el('span', {text: (PART_ICON.type[o.type] || '⛵')})),
    el('div', {class: 'pmid'}, name,
      el('small', {text: (st === 'bot' ? '🤖 Bot' : st === 'on' ? '🟢 ' + t('pOn') : '⚪ ' + t('pOff')) + (o.rank ? ` · #${o.rank}` : '') + (o.correct != null ? ` · ✓${o.correct}` : '') + (o.item && ITEMS[o.item] ? ' · ' + ITEMS[o.item].icon : '')})),
    tools);
  card.style.setProperty('--c', o.color);
  return card;
}

/** before a list of cards is rebuilt: cards for sailors already on screen must not replay the pop-in animation (it made names blink whenever somebody changed boat) */
export function keepCards(box, cards) {
  const shown = new Set([...box.querySelectorAll('.pcard')].map(c => c.dataset.pid));
  for (const c of cards) if (shown.has(c.dataset.pid)) c.classList.add('still');
  return cards;
}
