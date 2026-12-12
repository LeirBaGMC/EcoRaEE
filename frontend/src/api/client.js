// Cliente HTTP central. Todas las pantallas llaman a la API solo por aqui.
import { resolverApiUrl } from './config.js';
const BASE = resolverApiUrl({
  runtimeUrl: globalThis.ECORAEE_CONFIG?.API_URL,
  buildUrl: import.meta.env.VITE_API_URL,
  development: import.meta.env.DEV,
});
const CLAVE_TOKEN = 'ecoraee_token';

export class ApiError extends Error {
  constructor(status, message, campos = []) {
    super(message);
    this.status = status;
    this.campos = campos; // [{campo, mensaje}] cuando el backend valida formato (422)
  }
}

export const sesion = {
  leer() {
    try { return sessionStorage.getItem(CLAVE_TOKEN); } catch { return null; }
  },
  guardar(t) {
    try { sessionStorage.setItem(CLAVE_TOKEN, t); } catch { /* sin almacenamiento: la sesion dura mientras la pestana */ }
    memoria = t;
  },
  borrar() {
    try { sessionStorage.removeItem(CLAVE_TOKEN); } catch { /* nada */ }
    memoria = null;
  },
  token() { return memoria ?? this.leer(); },
};
let memoria = null;

let alVencerSesion = () => {};
export function onSesionVencida(fn) { alVencerSesion = fn; }

function camposInvalidos(cuerpo, status) {
  if (status !== 422 || !Array.isArray(cuerpo?.detail)) return [];
  return cuerpo.detail.flatMap((detalle) => {
    if (!Array.isArray(detalle?.loc)) return [];
    const campo = detalle.loc.filter((parte) => parte !== 'body' && parte !== 'query').join('.');
    return campo ? [{ campo, mensaje: 'Revisa este campo.' }] : [];
  });
}

function armarUrl(path, query) {
  const u = new URL(BASE + path, globalThis.window?.location?.origin);
  Object.entries(query || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, v);
  });
  return u.toString();
}

async function manejar(resp, esLogin) {
  if (resp.ok) {
    const tipo = resp.headers.get('content-type') || '';
    return tipo.includes('application/json') ? resp.json() : resp;
  }
  let cuerpo = null;
  try { cuerpo = await resp.json(); } catch { /* sin cuerpo */ }
  const campos = camposInvalidos(cuerpo, resp.status);
  if (resp.status === 401 && !esLogin) alVencerSesion();
  throw new ApiError(resp.status, 'Intenta de nuevo.', campos);
}

export async function api(method, path, { body, query, headers } = {}) {
  const h = { Accept: 'application/json', ...(headers || {}) };
  const t = sesion.token();
  if (t) h.Authorization = `Bearer ${t}`;
  if (body !== undefined) h['Content-Type'] = 'application/json';
  let resp;
  try {
    resp = await fetch(armarUrl(path, query), { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'No se pudo conectar. Revisa tu conexión e intenta de nuevo.');
  }
  return manejar(resp, path === '/auth/login');
}

// Subida con progreso (fetch no informa el avance de subida; XMLHttpRequest si).
export function subirFormulario(path, formData, onProgreso) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', armarUrl(path));
    const t = sesion.token();
    if (t) x.setRequestHeader('Authorization', `Bearer ${t}`);
    x.setRequestHeader('Accept', 'application/json');
    x.upload.onprogress = (e) => { if (e.lengthComputable && onProgreso) onProgreso(Math.round((e.loaded / e.total) * 100)); };
    x.onerror = () => reject(new ApiError(0, 'Se corto la conexion durante la carga. Reintenta.'));
    x.onload = () => {
      let cuerpo = null;
      try { cuerpo = JSON.parse(x.responseText); } catch { /* nada */ }
      if (x.status >= 200 && x.status < 300) return resolve(cuerpo);
      if (x.status === 401) alVencerSesion();
      const campos = camposInvalidos(cuerpo, x.status);
      reject(new ApiError(x.status, 'Intenta de nuevo.', campos));
    };
    x.send(formData);
  });
}

// Descarga protegida: el archivo se pide con el token y se abre desde memoria; no se guarda ningun enlace.
export async function descargarBlob(path, query) {
  const h = {};
  const t = sesion.token();
  if (t) h.Authorization = `Bearer ${t}`;
  let resp;
  try { resp = await fetch(armarUrl(path, query), { headers: h }); }
  catch { throw new ApiError(0, 'No se pudo conectar con el servidor. Reintenta.'); }
  if (!resp.ok) {
    if (resp.status === 401) alVencerSesion();
    throw new ApiError(resp.status, 'Intenta de nuevo.');
  }
  return resp.blob();
}
