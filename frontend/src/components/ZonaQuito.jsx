import { useId, useMemo, useRef, useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import { normalizar } from '../lib/hooks.js';
import { filtrarReferencia, MAX_REFERENCIA, SEPARADOR_ZONA, siEscrito, textoLibre } from '../lib/validar.js';

const MAX_SUGERENCIAS = 8;
// Barrios conocidos que no son parroquias: se buscan por su nombre y llevan a la parroquia correcta.
const BARRIOS = {
  'La Carolina': 'Iñaquito',
  'La Floresta': 'Mariscal Sucre',
  'La Mariscal': 'Mariscal Sucre',
  Carapungo: 'Calderón',
};

// Arma la lista plana "Iñaquito (Quito Norte)" a partir del catálogo { zona: [parroquias] } del backend.
export function opcionesZona(zonas) {
  return Object.entries(zonas || {}).flatMap(([zona, parroquias]) => parroquias.map((p) => ({ parroquia: p, zona, valor: `${p} (${zona})` })));
}

export function valorZona(lugar, referencia) {
  const r = String(referencia ?? '').replace(/\s+/g, ' ').trim();
  return lugar ? (r ? `${lugar}${SEPARADOR_ZONA}${r}` : lugar) : '';
}

export function filtrarZonas(opciones, consulta) {
  const q = normalizar(consulta.trim());
  if (!q) return [];
  const empieza = [];
  const contiene = [];
  for (const o of opciones) {
    const p = normalizar(o.parroquia);
    if (p.startsWith(q)) empieza.push(o);
    else if (p.includes(q) || normalizar(o.zona).includes(q)) contiene.push(o);
  }
  const porBarrio = Object.entries(BARRIOS).filter(([b]) => q.length >= 3 && normalizar(b).includes(q));
  const barrios = opciones.flatMap((o) => {
    const coincidencia = porBarrio.find(([, parroquia]) => parroquia === o.parroquia);
    return coincidencia && !empieza.includes(o) && !contiene.includes(o) ? [{ ...o, barrio: coincidencia[0] }] : [];
  });
  return [...empieza, ...barrios, ...contiene].slice(0, MAX_SUGERENCIAS);
}

// Buscador de sectores de Quito: se escribe, aparecen coincidencias y se elige una.
// No acepta texto libre como sector; la referencia (calle, punto conocido) es opcional y se valida.
export default function ZonaQuito({ zonas, lugar, referencia, alCambiar, errorApi }) {
  const id = useId();
  const opciones = useMemo(() => opcionesZona(zonas), [zonas]);
  const [consulta, setConsulta] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const sugerencias = useMemo(() => filtrarZonas(opciones, consulta), [opciones, consulta]);
  const entrada = useRef(null);
  const errRef = siEscrito(referencia, textoLibre, { maximo: MAX_REFERENCIA });
  const sinCoincidencias = consulta.trim() && !sugerencias.length;

  const elegir = (o) => { alCambiar({ lugar: o.valor, referencia }); setConsulta(''); setAbierto(false); };
  const teclas = (e) => {
    if (!sugerencias.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setAbierto(true); setActivo((i) => (i + 1) % sugerencias.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActivo((i) => (i - 1 + sugerencias.length) % sugerencias.length); }
    else if (e.key === 'Enter' && abierto) { e.preventDefault(); elegir(sugerencias[activo]); }
    else if (e.key === 'Escape') setAbierto(false);
  };

  return (
    <div className="zona-quito">
      <div className="campo">
        <label htmlFor={`${id}-q`}>Sector de Quito <span aria-hidden="true">*</span></label>
        {lugar ? (
          <div className="zona-elegida">
            <MapPin size={16} aria-hidden="true" />
            <span>{lugar}</span>
            <button type="button" className="btn btn-sec btn-chico btn-icono" aria-label="Cambiar sector" onClick={() => { alCambiar({ lugar: '', referencia }); setTimeout(() => entrada.current?.focus(), 0); }}><X size={14} aria-hidden="true" /></button>
          </div>
        ) : (
          <div className="buscador">
            <Search size={16} aria-hidden="true" />
            <input ref={entrada} id={`${id}-q`} type="search" autoComplete="off" placeholder="Ej. La Floresta, Solanda o Cumbayá"
              role="combobox" aria-expanded={abierto && sugerencias.length > 0} aria-controls={`${id}-lista`} aria-autocomplete="list"
              aria-activedescendant={abierto && sugerencias[activo] ? `${id}-op-${activo}` : undefined}
              value={consulta} onChange={(e) => { setConsulta(e.target.value); setAbierto(true); setActivo(0); }}
              onKeyDown={teclas} onBlur={() => setTimeout(() => setAbierto(false), 150)} onFocus={() => setAbierto(true)} />
            {abierto && sugerencias.length > 0 && (
              <ul id={`${id}-lista`} role="listbox" className="zona-sugerencias">
                {sugerencias.map((o, i) => (
                  <li key={o.valor} id={`${id}-op-${i}`} role="option" aria-selected={i === activo}
                    onMouseDown={(e) => e.preventDefault()} onClick={() => elegir(o)} onMouseEnter={() => setActivo(i)}>
                    <strong>{o.barrio || o.parroquia}</strong><small>{o.barrio ? `${o.parroquia} · ${o.zona}` : o.zona}</small>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {!lugar && sinCoincidencias && <small role="status">Sin resultados. Busca por parroquia.</small>}
        {!lugar && !consulta && <small>Busca y selecciona tu sector.</small>}
        {errorApi && !lugar && <small className="msg-error">{errorApi}</small>}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-ref`}>Referencia (opcional)</label>
        <input id={`${id}-ref`} maxLength={MAX_REFERENCIA} placeholder="Ej. Av. 12 de Octubre #123" value={referencia}
          aria-invalid={errRef ? true : undefined} aria-describedby={errRef ? `${id}-ref-er` : undefined}
          onChange={(e) => alCambiar({ lugar, referencia: filtrarReferencia(e.target.value) })} />
        {errRef && <small id={`${id}-ref-er`} className="msg-error">Escribe una calle o un punto de referencia.</small>}
      </div>
    </div>
  );
}

export const zonaValida = (lugar, referencia) => !!lugar && !siEscrito(referencia, textoLibre, { maximo: MAX_REFERENCIA });
