// Pezzi di interfaccia condivisi tra le schermate.
import { h } from './dom.js';

/** Stati della pipeline (vincolo CHECK su prospects.stato, non una tabella). */
export const STATI = [
  { id: 'da_chiamare', nome: 'Da chiamare' },
  { id: 'non_risponde', nome: 'Non risponde' },
  { id: 'interessato', nome: 'Interessato' },
  { id: 'demo_inviata', nome: 'Demo inviata' },
  { id: 'trattativa', nome: 'Trattativa' },
  { id: 'vinto', nome: 'Vinto' },
  { id: 'perso', nome: 'Perso' },
];
const STATO_NOME = Object.fromEntries(STATI.map((s) => [s.id, s.nome]));
export const statoNome = (id) => STATO_NOME[id] ?? id;

export function statoBadge(id) {
  return h('span', { class: `badge badge-${id}` }, statoNome(id));
}

/** "0544 123 456" → "tel:0544123456". Null se non c'è un numero utilizzabile. */
export function telHref(raw) {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^00/, '+').replace(/(?!^\+)[^\d]/g, '');
  return cleaned.replace(/\D/g, '').length >= 5 ? `tel:${cleaned}` : null;
}

/** Bottone Chiama (tel:) o "Senza numero". */
export function callButton(p) {
  const tel = telHref(p.telefono);
  return tel
    ? h('a', { class: 'call', href: tel, 'aria-label': `Chiama ${p.nome_attivita}` }, phoneIcon(), h('span', {}, 'Chiama'))
    : h('span', { class: 'call call-none' }, 'Senza numero');
}

export function phoneIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M6.6 3.5h2.6l1.4 4-2 1.3a12 12 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A17 17 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z');
  svg.append(path);
  return svg;
}

/** Righe grigie durante il caricamento. */
export function skeleton(rows = 4) {
  return h('div', { class: 'skeleton', 'aria-hidden': 'true' },
    Array.from({ length: rows }, () => h('div', { class: 'skeleton-row' },
      h('div', { class: 'skeleton-lines' }, h('span'), h('span'), h('span')),
      h('div', { class: 'skeleton-call' }),
    )),
  );
}

export function errorBox(retry, what = 'i prospect') {
  return h('div', { class: 'empty empty-error', role: 'alert' },
    h('p', { class: 'empty-title' }, `Non riesco a caricare ${what}.`),
    h('p', {}, 'Controlla la connessione e riprova.'),
    h('button', { type: 'button', class: 'btn btn-secondary', onclick: retry }, 'Riprova'),
  );
}

/** Confronto testo senza maiuscole né accenti. */
export function normalize(s) {
  return (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * Dialog modale (foglio dal basso sul telefono). Esc, Annulla e tocco sullo
 * sfondo chiudono; alla chiusura il dialog si rimuove e il focus torna dove era.
 */
export function openSheet(title, body, { labelId = `sheet-${Math.random().toString(36).slice(2, 8)}`, initialFocus } = {}) {
  const opener = document.activeElement;
  const dialog = h('dialog', { class: 'sheet', 'aria-labelledby': labelId },
    h('h2', { class: 'sheet-title', id: labelId }, title),
    body);
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (opener?.isConnected) opener.focus();
  });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  (document.getElementById('main') ?? document.body).append(dialog);
  dialog.showModal();
  if (initialFocus) initialFocus.focus();
  return dialog;
}

/** Campo con etichetta: field('id', 'Etichetta', input, ...extra) */
export function field(id, label, input, ...extra) {
  return h('div', { class: 'field' }, h('label', { for: id }, label), input, ...extra);
}

// Messaggio da mostrare alla schermata successiva (es. dopo un'eliminazione)
let flash = null;
export const setFlash = (msg) => { flash = msg; };
export const takeFlash = () => { const f = flash; flash = null; return f; };

/** Il motivo perso è "altro"? Riconosciuto dal nome nella tabella motivi_perso, non dall'id. */
export function isMotivoAltro(motivoId, motivi) {
  if (motivoId == null || motivoId === '') return false;
  const m = motivi.find((x) => x.id === Number(motivoId));
  return normalize(m?.nome) === 'altro';
}

/** Testo del motivo perso: "Prezzo", oppure "Altro: <nota>" quando c'è la nota. */
export function motivoPersoTesto(prospect, motivi) {
  const m = motivi.find((x) => x.id === prospect.motivo_perso_id);
  if (!m) return null;
  const nome = m.nome.charAt(0).toUpperCase() + m.nome.slice(1);
  const nota = prospect.motivo_perso_nota?.trim();
  return isMotivoAltro(m.id, motivi) && nota ? `${nome}: ${nota}` : nome;
}

/**
 * Chi devo ancora chiamare e chi ho già chiamato:
 * - 'richiamare': stato Non risponde, oppure aperto con prossima azione "Richiamare"
 *   (l'esito "Parlato, richiamare" non cambia lo stato, quindi lo stato da solo non basta);
 * - 'da-chiamare': stato Da chiamare senza richiamo in programma (mai sentito);
 * - null: tutti gli altri.
 */
// Prossima azione quando è il prospect a ricontattarci: nessuna data, non va in Oggi.
export const AZIONE_ATTESA = 'Aspettare che ci ricontattino';
export function isInAttesa(p) {
  return normalize(p.prossima_azione).startsWith('aspett') && !p.prossima_azione_data;
}

export function categoriaChiamata(p) {
  if (p.stato === 'vinto' || p.stato === 'perso') return null;
  if (isInAttesa(p)) return null; // già sentito: né verde né arancione
  if (p.stato === 'non_risponde' || normalize(p.prossima_azione).startsWith('richiam')) return 'richiamare';
  if (p.stato === 'da_chiamare') return 'da-chiamare';
  return null;
}
