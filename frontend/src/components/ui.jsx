import { useId, useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { errorCampo, normalizar, useDebounce } from '../lib/hooks.js';
import { texto } from '../lib/format.js';
import { conTildes } from '../lib/acentos.js';
import './auditoria.css';

export function Alerta({ tipo = 'info', titulo, children, accion }) {
  const rol = tipo === 'error' ? 'alert' : 'status';
  const marca = { error: 'Error', exito: 'Listo', aviso: 'Atención', info: 'Información' }[tipo];
  return (
    <div className={`alerta alerta-${tipo}`} role={rol}>
      <strong>{titulo || marca}</strong>
      <div>{children}</div>
      {accion}
    </div>
  );
}

// Muestra un ApiError con ayuda segun el codigo HTTP.
export function ErrorApi({ error, ayuda }) {
  if (!error) return null;
  const comparar = (s) => normalizar(s).replace(/[^a-z0-9]+/g, ' ').trim();
  const sugerencia = ayuda?.[error.status] || '';
  const consejo = sugerencia && !comparar(error.message).includes(comparar(sugerencia)) ? sugerencia : '';
  return <Alerta tipo="error" titulo={error.status ? `No se pudo completar (${error.status})` : 'Sin conexión'}>{conTildes(String(error.message))}{consejo ? ` ${consejo}` : ''}</Alerta>;
}

export function Cargando({ texto: t = 'Cargando' }) {
  return <p className="cargando" role="status" aria-live="polite"><span className="punto" aria-hidden="true" />{t}...</p>;
}

export function Vacio({ children }) {
  return <p className="vacio">{children}</p>;
}

export function Carga({ estado, vacio, children }) {
  if (estado.cargando && !estado.data) return <Cargando />;
  if (estado.error) {
    if (estado.error.status === 403) return <Alerta tipo="aviso" titulo="Sin acceso">Tu cuenta no tiene permiso para consultar esta información. <a href="#/">Volver al inicio</a></Alerta>;
    return (
      <div>
        <ErrorApi error={estado.error} />
        <button type="button" className="btn btn-sec" onClick={estado.recargar}>Reintentar</button>
      </div>
    );
  }
  const lista = Array.isArray(estado.data) ? estado.data : estado.data?.items;
  if (vacio && Array.isArray(lista) && lista.length === 0) return <Vacio>{vacio}</Vacio>;
  return children(estado.data);
}

export function Boton({ enviando, children, tipo = 'primario', ayudaDeshabilitado, ...r }) {
  return (
    <><button {...r} type={r.type || 'button'} className={r.className || `btn btn-${tipo === 'primario' ? 'pri' : tipo === 'peligro' ? 'pel' : 'sec'}`} disabled={!!enviando || !!r.disabled} aria-busy={enviando || undefined}>
      {enviando ? 'Enviando...' : children}
    </button>{r.disabled && !enviando && ayudaDeshabilitado && <p className="nota" role="status">{ayudaDeshabilitado}</p>}</>
  );
}

function Envoltura({ id, label, ayuda, error, children, requerido }) {
  return (
    <div className={`campo${error ? ' campo-error' : ''}`}>
      <label htmlFor={id}>{label}{requerido ? <span aria-hidden="true"> *</span> : null}</label>
      {children}
      {ayuda && <small id={`${id}-ay`}>{ayuda}</small>}
      {error && <small id={`${id}-er`} className="msg-error">{error}</small>}
    </div>
  );
}

function props(id, ayuda, error) {
  const d = [ayuda ? `${id}-ay` : null, error ? `${id}-er` : null].filter(Boolean).join(' ');
  return { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': d || undefined };
}

export function Input({ label, ayuda, error, errorApi, requerido, ...r }) {
  const id = useId();
  const e = error || errorCampo(errorApi, r.name);
  return <Envoltura id={id} label={label} ayuda={ayuda} error={e} requerido={requerido}><input {...props(id, ayuda, e)} required={requerido} {...r} /></Envoltura>;
}

export function Area({ label, ayuda, error, errorApi, requerido, ...r }) {
  const id = useId();
  const e = error || errorCampo(errorApi, r.name);
  return <Envoltura id={id} label={label} ayuda={ayuda} error={e} requerido={requerido}><textarea rows={3} {...props(id, ayuda, e)} required={requerido} {...r} /></Envoltura>;
}

export function Select({ label, ayuda, error, errorApi, requerido, opciones = [], vacio = 'Selecciona...', buscable, ordenar, ...r }) {
  const id = useId();
  const [busqueda, setBusqueda] = useState('');
  const busquedaEstable = useDebounce(busqueda, 200);
  const e = error || errorCampo(errorApi, r.name);
  const entidades = opciones.length > 0 && opciones.every((o) => /^\d+$/.test(String(o.valor)));
  const permiteBuscar = buscable ?? (entidades && opciones.length > 8);
  const lista = (ordenar ?? entidades) ? [...opciones].sort((a, b) => String(a.texto).localeCompare(String(b.texto), 'es', { numeric: true, sensitivity: 'base' }) || String(a.valor).localeCompare(String(b.valor), 'es', { numeric: true })) : opciones;
  const visibles = permiteBuscar && busquedaEstable.trim() ? lista.filter((o) => normalizar(o.texto).includes(normalizar(busquedaEstable.trim()))) : lista;
  const seleccion = lista.find((o) => String(o.valor) === String(r.value));
  const fueraFiltro = seleccion && !visibles.some((o) => String(o.valor) === String(seleccion.valor));
  return (
    <Envoltura id={id} label={label} ayuda={ayuda} error={e} requerido={requerido}>
      {permiteBuscar && <input type="search" aria-label={`Buscar en ${label}`} aria-controls={id} placeholder={`Buscar por nombre o código`} value={busqueda} onChange={(ev) => setBusqueda(ev.target.value)} disabled={r.disabled} />}
      <div className={seleccion && !r.multiple ? 'seleccion-legible seleccion-nativa' : undefined}>
        <select {...props(id, ayuda, e)} required={requerido} {...r}>
          <option value="">{vacio}</option>
          {fueraFiltro && <optgroup label="Selección actual"><option value={seleccion.valor}>{seleccion.texto}</option></optgroup>}
          {visibles.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
        </select>
        {seleccion && !r.multiple && <>
          <span className="seleccion-texto" aria-hidden="true">{seleccion.texto}</span>
          <ChevronDown size={16} aria-hidden="true" />
        </>}
      </div>
      {permiteBuscar && busquedaEstable && <small role="status">{visibles.length} coincidencia(s).{fueraFiltro ? ' Se conserva la selección actual.' : ''}</small>}
    </Envoltura>
  );
}

export function SelectorBuscable({ label, ayuda, errorApi, requerido, opciones, placeholder, name, value, onChange, disabled }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [consulta, setConsulta] = useState(null);
  const [activo, setActivo] = useState(-1);
  const error = errorCampo(errorApi, name);
  const seleccion = opciones.find((o) => String(o.valor) === String(value));
  const filtro = normalizar((consulta ?? '').trim());
  const visibles = filtro ? opciones.filter((o) => normalizar(o.texto).includes(filtro)) : opciones;
  const cerrar = () => { setAbierto(false); setConsulta(null); setActivo(-1); };
  const elegir = (opcion) => {
    onChange({ target: { name, value: String(opcion.valor) } });
    cerrar();
  };
  const teclas = (ev) => {
    if (ev.key === 'Escape' && abierto) {
      ev.preventDefault();
      cerrar();
    } else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      setAbierto(true);
      if (!visibles.length) return;
      const siguiente = ev.key === 'ArrowDown' ? (activo + 1) % visibles.length : activo <= 0 ? visibles.length - 1 : activo - 1;
      setActivo(siguiente);
      ev.currentTarget.ownerDocument.getElementById(`${id}-op-${siguiente}`)?.scrollIntoView({ block: 'nearest' });
    } else if (ev.key === 'Enter' && abierto) {
      ev.preventDefault();
      if (visibles[activo]) elegir(visibles[activo]);
    }
  };
  return (
    <Envoltura id={id} label={label} ayuda={ayuda} error={error} requerido={requerido}>
      <div className={`selector-buscable${seleccion && consulta === null ? ' seleccion-legible' : ''}`}>
        <input {...props(id, ayuda, error)} role="combobox" aria-required={requerido} aria-autocomplete="list" autoComplete="off"
          aria-expanded={abierto} aria-controls={abierto ? `${id}-lista` : undefined}
          aria-activedescendant={abierto && visibles[activo] ? `${id}-op-${activo}` : undefined}
          name={name} disabled={disabled} placeholder={placeholder} value={consulta ?? seleccion?.texto ?? ''}
          onFocus={(ev) => { ev.currentTarget.select(); setAbierto(true); }} onClick={() => setAbierto(true)}
          onBlur={cerrar} onKeyDown={teclas}
          onChange={(ev) => {
            setConsulta(ev.target.value);
            if (seleccion) onChange({ target: { name, value: '' } });
            setActivo(-1);
            setAbierto(true);
          }} />
        {seleccion && consulta === null && <span className="seleccion-texto" aria-hidden="true">{seleccion.texto}</span>}
        <ChevronDown size={16} aria-hidden="true" />
        {abierto && <div className="zona-sugerencias">
          <ul id={`${id}-lista`} role="listbox" aria-label={label}>
            {visibles.map((o, i) => <li key={o.valor} id={`${id}-op-${i}`} role="option"
              aria-selected={String(o.valor) === String(value)} className={i === activo ? 'opcion-activa' : undefined}
              onMouseDown={(ev) => ev.preventDefault()} onClick={() => elegir(o)}>{o.texto}</li>)}
          </ul>
          {!visibles.length && <small role="status">Sin resultados.</small>}
        </div>}
      </div>
    </Envoltura>
  );
}

export function Casilla({ label, ...r }) {
  const id = useId();
  return (
    <div className="campo campo-check">
      <input type="checkbox" id={id} {...r} checked={!!r.checked} />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}

// El estado siempre lleva texto, el color es solo apoyo.
export function Estado({ valor }) {
  const v = String(valor || '-');
  const clase = /CERRADO|ENTREGAD|EXITOS|CONFORME|VIGENTE|REUTILIZABLE/.test(v) ? 'ok'
    : /ANULAD|FALLID|NO_RECUP|ALTA/.test(v) ? 'mal'
      : /TRANSITO|PROGRAM|PENDIENTE|AUTORIZ|TRATAMIENTO|MEDIA|REPARABLE/.test(v) ? 'ojo' : 'neutro';
  return <span className={`estado estado-${clase}`}>{texto(v)}</span>;
}

export function Tabla({ titulo, columnas, filas, clave, vacio = 'No hay registros.', className = '' }) {
  if (!filas || filas.length === 0) return <Vacio>{vacio}</Vacio>;
  return (
    <div className={`tabla-wrap ${className}`.trim()} tabIndex={0} role="region" aria-label={titulo}>
      <table>
        <caption className="solo-lector">{titulo}</caption>
        <thead><tr>{columnas.map((c) => <th key={c.titulo} scope="col" className={c.num ? 'num' : undefined}>{c.titulo}</th>)}</tr></thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={clave ? f[clave] : i}>
              {columnas.map((c) => <td key={c.titulo} className={c.num ? 'num' : undefined} data-label={c.titulo}>{c.ver ? c.ver(f) : f[c.campo]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Paginacion({ pagina, tamano, total, onCambiar }) {
  const paginas = Math.max(1, Math.ceil((total || 0) / tamano));
  if (paginas <= 1) return total ? <p className="pie-tabla">{total} registro(s)</p> : null;
  return (
    <nav className="paginacion" aria-label="Paginacion">
      <button type="button" className="btn btn-sec" disabled={pagina <= 1} onClick={() => onCambiar(pagina - 1)}>Anterior</button>
      <span>Pagina {pagina} de {paginas} ({total} registros)</span>
      <button type="button" className="btn btn-sec" disabled={pagina >= paginas} onClick={() => onCambiar(pagina + 1)}>Siguiente</button>
    </nav>
  );
}

export function Seccion({ titulo, ayuda, acciones, children }) {
  return (
    <section className="seccion">
      <header><div><h2>{titulo}</h2>{ayuda && <p className="ayuda">{ayuda}</p>}</div>{acciones && <div className="acciones">{acciones}</div>}</header>
      {children}
    </section>
  );
}

// Bloque que se abre y se cierra con una flechita. Cerrado por defecto.
export function Desplegable({ titulo, total, abierto = false, children }) {
  const [abre, setAbre] = useState(abierto);
  const id = useId();
  return (
    <section className={`desplegable${abre ? ' abierto' : ''}`}>
      <button type="button" className="desplegable-cabeza" aria-expanded={abre} aria-controls={id} onClick={() => setAbre((x) => !x)}>
        <ChevronRight className="desplegable-flecha" size={18} aria-hidden="true" />{titulo}{total !== undefined && <span className="desplegable-total">{total}</span>}
      </button>
      <div className="desplegable-marco" id={id} inert={abre ? undefined : ''}>
        <div className="desplegable-recorte"><div className="desplegable-cuerpo">{children}</div></div>
      </div>
    </section>
  );
}

export function Buscador({ label, ...r }) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{label}</label>
      <div className="buscador"><Search size={16} aria-hidden="true" /><input id={id} type="search" {...r} /></div>
    </div>
  );
}

export function Pagina({ titulo, ayuda, children, acciones }) {
  return (
    <div className="pagina">
      <header className="pagina-cab"><div><h1 tabIndex={-1} id="titulo-pagina">{titulo}</h1>{ayuda && <p className="ayuda">{ayuda}</p>}</div>{acciones && <div className="acciones">{acciones}</div>}</header>
      {children}
    </div>
  );
}

export function Datos({ pares }) {
  return (
    <dl className="datos">
      {pares.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v ?? '-'}</dd></div>))}
    </dl>
  );
}

export function Confirmar({ texto: t, children }) {
  return <p className="nota">{t}{children}</p>;
}
