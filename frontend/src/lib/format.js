import { conTildes } from './acentos.js';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function fecha(v) {
  if (!v) return '-';
  const s = String(v);
  const d = new Date(s.length === 10 ? `${s}T00:00:00` : s);
  if (Number.isNaN(d.getTime())) return s;
  return `${String(d.getDate()).padStart(2, '0')}/${MESES[d.getMonth()]}/${d.getFullYear()}`;
}

export function fechaHora(v) {
  if (!v) return '-';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return `${fecha(v)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function hoyISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const calendarioEcuador = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit',
});
const horaEcuador = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Guayaquil', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function diaEcuadorISO(instante = new Date()) {
  const partes = Object.fromEntries(calendarioEcuador.formatToParts(instante).map(({ type, value }) => [type, value]));
  return `${partes.year}-${partes.month}-${partes.day}`;
}

export function fechaHoraUtcEnEcuador(valor, conHora = true) {
  if (!valor) return '-';
  const texto = String(valor);
  if (texto.length === 10) return fecha(texto);
  const instante = leerInstanteUtc(texto);
  if (Number.isNaN(instante.getTime())) return texto;
  const dia = fecha(diaEcuadorISO(instante));
  return conHora ? `${dia} ${horaEcuador.format(instante)}` : dia;
}

function leerInstanteUtc(texto) {
  return new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(texto) ? texto : `${texto}Z`);
}

export function diaDeMarcaUtcEnEcuador(valor) {
  const texto = String(valor);
  return texto.length === 10 ? texto : diaEcuadorISO(leerInstanteUtc(texto));
}

export function num(v) {
  if (v === null || v === undefined || v === '') return '-';
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString('es-EC', { maximumFractionDigits: 3 }) : String(v);
}

export function texto(v) {
  return conTildes(String(v ?? '').replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()));
}

export function uuid() {
  if (globalThis.crypto && crypto.randomUUID) return crypto.randomUUID();
  return `k-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
