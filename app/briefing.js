// Gesprochenes Briefing: sechs Bilder mit Ton
import { $, html, DAYS_LONG, MONTHS_LONG, clockTime, euro, toDate, dayDiff, relDay, today } from './util.js';
import { icon, sky, skyName, rings, eventIcon, cleanTitle } from './draw.js';
import { morph } from './motion.js';
import { S, agenda, weekSum, openDeals, signedIn } from './data.js';
import { habitList } from './privat.js';

const el = $('#briefing');
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
let run = null;
export const briefingOpen = () => el.classList.contains('on');

function slides() {
  const now = new Date(), out = [], w = S.weather, st = S.settings;
  const hello = now.getHours() < 11 ? 'Guten Morgen' : now.getHours() < 18 ? 'Hallo' : 'Guten Abend';
  out.push({ art: w ? sky(w.dayCode, false, 260) : icon('sunrise', 220), title: `${hello}, Simon`, lines: [`${DAYS_LONG[now.getDay()]}, ${now.getDate()}. ${MONTHS_LONG[now.getMonth()]}`, w ? `${Math.round(w.t)} Grad, ${skyName(w.dayCode)}, bis ${Math.round(w.hi)} Grad` : ''],
    say: `${hello} Simon. Heute ist ${DAYS_LONG[now.getDay()]}, der ${now.getDate()}. ${MONTHS_LONG[now.getMonth()]}. ${w ? `Draußen sind es ${Math.round(w.t)} Grad, ${skyName(w.dayCode)}, höchstens ${Math.round(w.hi)}.` : ''}` });
  const ev = agenda().filter(e => dayDiff(now, e.start) <= 0 && e.end > now);
  const nextEv = agenda().find(e => e.start > now);
  out.push({ art: icon('clapper', 220), title: ev.length ? `${ev.length} ${ev.length === 1 ? 'Termin' : 'Termine'} heute` : 'Heute steht nichts im Kalender',
    list: ev.slice(0, 6).map(e => [eventIcon(e.title), cleanTitle(e.title), e.allDay ? 'ganztägig' : clockTime(e.start)]), lines: ev.length || !nextEv ? [] : [`Als Nächstes: ${cleanTitle(nextEv.title)}, ${relDay(nextEv.start)}`],
    say: ev.length ? `Im Kalender: ${ev.slice(0, 5).map(e => `${e.allDay ? '' : `um ${clockTime(e.start)} Uhr `}${cleanTitle(e.title)}`).join(', ')}.` : `Heute steht nichts im Kalender. ${nextEv ? `Als Nächstes kommt ${cleanTitle(nextEv.title)}, ${relDay(nextEv.start)}.` : ''}` });
  if (st?.dialsPerWeek) {
    const wk = weekSum(), left = Math.max(0, st.dialsPerWeek - wk.dials);
    out.push({ art: rings([{ value: wk.dials, goal: st.dialsPerWeek, from: '#FF5E7E', to: '#FA114F' }, { value: wk.qualis, goal: Math.max(1, Math.round(st.dialsPerWeek / (st.dialsPerQuali || 30))), from: '#5EE0FF', to: '#00A5D6' }], 280, `${wk.dials} von ${st.dialsPerWeek}`, 30), title: left ? `Noch ${left} Wählversuche diese Woche` : 'Wochenziel bei den Calls geschafft', lines: [`${wk.talks} Gespräche, ${wk.qualis} Quali-Calls`],
      say: left ? `Diese Woche hast du ${wk.dials} von ${st.dialsPerWeek} Wählversuchen. Es fehlen noch ${left}.` : `Du hast dein Wochenziel mit ${wk.dials} Wählversuchen geschafft.` });
  }
  const due = openDeals().filter(d => d.due).slice(0, 5);
  if (due.length) out.push({ art: icon('talk', 220), title: 'Die nächsten Schritte bei deinen Deals', list: due.map(d => ['talk', `${d.name}: ${d.next || d.phase}`, relDay(toDate(d.due))]),
    say: `Bei den Deals: ${due.slice(0, 3).map(d => `${d.name}, ${d.next || d.phase}, ${relDay(toDate(d.due))}`).join('. ')}.` });
  if (st?.goal) {
    const s = signedIn(st.year), left = Math.max(0, st.goal - s);
    out.push({ art: rings([{ value: s, goal: st.goal, from: '#7BE495', to: '#2DB84D' }], 280, `${Math.round(s / st.goal * 100)} Prozent vom Ziel`, 34), title: `${euro(s)} für ${st.year} unterschrieben`, lines: [left ? `Noch ${euro(left)} bis zum Ziel` : 'Ziel erreicht'],
      say: `Für ${st.year} sind ${Math.round(s)} Euro unterschrieben. ${left ? `Bis zum Ziel fehlen noch ${Math.round(left)} Euro.` : 'Damit ist das Ziel erreicht.'}` });
  }
  const todos = S.todos.filter(t => t.status !== 'erledigt'), T = today();
  const habits = habitList.filter(h => !(S.priv.habits?.[h.id] || []).includes(T));
  out.push({ art: icon('check', 220), title: 'Und für dich', list: [...todos.slice(0, 3).map(t => ['check', t.text, 'Aufgabe']), ...habits.map(h => [h.icon, h.name, 'offen'])].slice(0, 7), lines: todos.length + habits.length ? [] : ['Alles erledigt.'],
    say: `${todos.length ? `Du hast ${todos.length} ${todos.length === 1 ? 'offene Aufgabe' : 'offene Aufgaben'}.` : 'Keine offenen Aufgaben.'} ${habits.length ? `Heute noch offen: ${habits.map(h => h.name).join(', ')}.` : ''} Viel Erfolg heute.` });
  return out;
}

export function startBriefing() {
  const audio = new Audio(SILENCE);
  audio.play().catch(() => {}); // muss im Tipp passieren, sonst bleibt iOS stumm
  try { speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch { /* kein Sprachmodul */ }
  run = { list: slides(), i: 0, audio, timer: 0, token: 0, clips: {}, paused: false };
  el.innerHTML = ''; show(); el.classList.add('on');
}
export function stopBriefing() {
  if (!run) return;
  clearTimeout(run.timer); run.token++; run.audio.pause(); try { speechSynthesis.cancel(); } catch { /* egal */ }
  run = null; el.classList.remove('on');
}
export function briefingAct(a) {
  if (!run) return;
  if (a === 'pause') { run.paused = !run.paused; if (run.paused) { halt(); draw(); } else show(); return; }
  run.paused = false;
  go(a === 'back' ? -1 : 1);
}
function halt() { clearTimeout(run.timer); run.token++; run.audio.pause(); try { speechSynthesis.cancel(); } catch { /* egal */ } }
function go(n) { if (run.i + n >= run.list.length) return stopBriefing(); run.i = Math.max(0, run.i + n); show(); }

function draw() {
  const s = run.list[run.i];
  morph(el, html`<div class="bprog">${run.list.map((_, i) => html`<i class="${i < run.i ? 'past' : i === run.i ? 'cur' : ''}"></i>`)}</div>
<button class="round x" data-act="bstop" aria-label="Briefing beenden">${icon('close', 26)}</button>
<div class="slide" data-key="s${run.i}"><div class="art">${s.art}</div><div><h1>${s.title}</h1>${(s.lines || []).filter(Boolean).map(l => html`<p>${l}</p>`)}${s.list?.length ? html`<ul>${s.list.map(([i, t, r]) => html`<li>${icon(i, 26)}<b>${t}</b><span>${r}</span></li>`)}</ul>` : ''}</div></div>
<div class="bnav"><button data-act="bnav" data-v="back" aria-label="Zurück" ${run.i ? '' : 'disabled'}>${icon('back', 28)}</button><button data-act="bnav" data-v="pause" aria-label="${run.paused ? 'Weiter abspielen' : 'Pause'}">${icon(run.paused ? 'play' : 'pause', 28)}</button><button data-act="bnav" data-v="next" aria-label="Weiter">${icon('next', 28)}</button></div>`);
}
const clip = i => run.clips[i] ||= fetch('/api/speak', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: run.list[i].say }) }).then(r => (r.ok ? r.json() : Promise.reject(new Error('stumm')))).then(d => d.audio);
async function show() {
  halt(); draw();
  const token = run.token, i = run.i, text = run.list[i].say;
  const alive = () => run && run.token === token;
  const done = () => { if (alive()) run.timer = setTimeout(() => alive() && go(1), 700); };
  const readTime = 2500 + text.length * 70;
  try {
    const audio = await clip(i); if (!alive()) return;
    if (i + 1 < run.list.length) clip(i + 1).catch(() => {});
    run.audio.src = `data:audio/mp3;base64,${audio}`; run.audio.onended = done;
    await run.audio.play();
  } catch {
    if (!alive()) return;
    const voice = window.speechSynthesis?.getVoices().find(v => v.lang.startsWith('de'));
    if (voice) { const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.voice = voice; const t0 = Date.now(); u.onend = () => { if (alive()) { clearTimeout(run.timer); run.timer = setTimeout(() => alive() && go(1), Math.max(700, readTime * 0.6 - (Date.now() - t0))); } }; speechSynthesis.speak(u); }
    run.timer = setTimeout(() => alive() && go(1), voice ? readTime * 2 : readTime);
  }
}
