// Validación estricta de texto escrito por personas. Mismas reglas que backend/app/domain/texto.py:
// el navegador avisa antes de enviar y el backend vuelve a validar.
// Cada función devuelve el mensaje de error, o null si el valor es aceptable.

const LETRA = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';
const PERMITIDOS = new RegExp(`^[${LETRA}0-9 .,;:()#/&'°º\\-]+$`);
const SOLO_NOMBRE = new RegExp(`^[${LETRA} .'\\-]+$`);
const PALABRA = new RegExp(`[${LETRA}]+`, 'g');
const CARACTER_AJENO_A_DIRECCION = new RegExp(`[^${LETRA}0-9 .,()#/\\-]`, 'g');
const CODIGO = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
const SERIE = /^[A-Za-z0-9][A-Za-z0-9\-_/.]*$/;
const USUARIO = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;
const CORREO = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
export const SEPARADOR_ZONA = ' · ';
export const MAX_REFERENCIA = 60;

export function filtrarReferencia(valor) {
  return valor.normalize('NFC')
    .replace(/\s/g, ' ')
    .replace(CARACTER_AJENO_A_DIRECCION, '')
    .replace(/\d{9,}/g, (numero) => numero.slice(0, 8))
    .slice(0, MAX_REFERENCIA);
}

export const limpiar = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
export const requisitosClave = (clave) => [
  ['Al menos 10 caracteres', [...clave].length >= 10],
  ['Una letra mayúscula', /\p{Lu}/u.test(clave)],
  ['Una letra minúscula', /\p{Ll}/u.test(clave)],
  ['Un número', /\p{Nd}/u.test(clave)],
  ['Un símbolo, como ! o #', /[\p{P}\p{S}]/u.test(clave)],
];
export const claveValida = (clave) => requisitosClave(clave).every(([, cumple]) => cumple) && new TextEncoder().encode(clave).length <= 72;
export const filtrarNombreUsuario = (v) => v.toLowerCase().replace(/[^a-z0-9._-]/g, '');
export const filtrarNombreVisible = (v) => [...v.normalize('NFC').replace(/\s/g, ' ')].filter((c) => PERMITIDOS.test(c)).join('');
const sinTildes = (p) => p.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function problemaTexto(valor) {
  if (!PERMITIDOS.test(valor)) return 'Usa solo letras, números, espacios y signos básicos (. , - / # ( )).';
  const palabras = valor.match(PALABRA) || [];
  if (!palabras.length) return 'Debe contener al menos una palabra.';
  for (const palabra of palabras) {
    const p = sinTildes(palabra);
    if (/(.)\1\1/.test(p)) return 'No repitas la misma letra tres veces seguidas.';
    if (/(.{2,4})\1\1/.test(p)) return 'El texto parece escrito al azar; escribe palabras reales.';
    if (p.length > 4 && !/[aeiouy]/.test(p)) return 'El texto parece escrito al azar; escribe palabras reales.';
    if (/[^aeiouy]{5,}/.test(p)) return 'El texto parece escrito al azar; escribe palabras reales.';
    if (p.length > 25) return 'Hay una palabra demasiado larga.';
  }
  return null;
}

export function textoLibre(valor, { minimo = 3, maximo = 120, opcional = false } = {}) {
  const v = limpiar(valor);
  if (!v) return opcional ? null : 'Este campo es obligatorio.';
  if (v.length < minimo) return `Escribe al menos ${minimo} caracteres.`;
  if (v.length > maximo) return `Máximo ${maximo} caracteres.`;
  return problemaTexto(v);
}

export function nombreLugar(valor, maximo = 80) {
  const e = textoLibre(valor, { minimo: 3, maximo });
  if (e) return e;
  return SOLO_NOMBRE.test(limpiar(valor)) ? null : 'Usa solo letras y espacios.';
}

export function codigo(valor, maximo = 20) {
  const v = limpiar(valor).toUpperCase();
  return v.length >= 2 && v.length <= maximo && CODIGO.test(v) ? null : `Usa de 2 a ${maximo} letras o números en mayúscula, separados por guion (ej. REC-NORTE).`;
}

export function numeroSerie(valor, maximo = 60) {
  const v = limpiar(valor);
  if (!v) return null;
  return v.length <= maximo && SERIE.test(v) ? null : 'Usa letras, números y los signos - _ / . sin espacios.';
}

export function nombreUsuario(valor) {
  const v = limpiar(valor).toLowerCase();
  return v.length >= 3 && v.length <= 50 && USUARIO.test(v) ? null : 'Usa de 3 a 50 letras minúsculas o números, separados por punto, guion o guion bajo (ej. ana.perez).';
}

export function correo(valor) {
  const v = limpiar(valor).toLowerCase();
  return v.length <= 150 && CORREO.test(v) ? null : 'Escribe un correo válido, por ejemplo nombre@dominio.com.';
}

// Aplica la regla solo cuando la persona ya escribió algo: un campo vacío no se marca en rojo al abrir el formulario.
export const siEscrito = (valor, regla, ...args) => (limpiar(valor) ? regla(valor, ...args) : null);
