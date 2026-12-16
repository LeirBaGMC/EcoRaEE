import { useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { Dispositivos, Lotes } from '../api/endpoints.js';
import { errorCampo, normalizar, traerTodo, useAccion, useAsync, useDebounce, useForm } from '../lib/hooks.js';
import { useCatalogos } from '../lib/catalogos.js';
import ZonaQuito, { valorZona, zonaValida } from '../components/ZonaQuito.jsx';
import { diaEcuadorISO, fecha, fechaHoraUtcEnEcuador, num, texto } from '../lib/format.js';
import { R_, tiene } from '../lib/permisos.js';
import { Alerta, Boton, Buscador, Carga, Casilla, ErrorApi, Estado, Input, Paginacion, Pagina, Select, Seccion, Tabla } from '../components/ui.jsx';

function NuevaSolicitud({ alCrear }) {
  const disp = useAsync(async () => ({ items: await traerTodo((p, t) => Dispositivos.listar(p, t, 'REGISTRADO')) }), []);
  const [elegidos, setElegidos] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [lote, setLote] = useState(null); // el lote se crea una sola vez; si la solicitud falla, se reintenta solo la solicitud
  const f = useForm({ modalidad: 'RECOLECCION', lugar: '', referencia: '' });
  const cat = useCatalogos();
  const busquedaEstable = useDebounce(busqueda, 250);
  const zonaOk = zonaValida(f.v.lugar, f.v.referencia);
  const crearLote = useAccion((ids) => Lotes.crear(ids));
  const crearSol = useAccion((b) => Lotes.crearSolicitud(b));
  const [hecho, setHecho] = useState(null);

  const alternar = (id) => setElegidos((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const enviar = async (e) => {
    e.preventDefault();
    if ((!lote && !elegidos.length) || !f.v.modalidad || !zonaOk) return;
    setHecho(null);
    let l = lote;
    if (!l) {
      l = await crearLote.ejecutar(elegidos);
      if (!l) return;
      setLote(l);
    }
    const s = await crearSol.ejecutar({ id_lote: l.id_lote, modalidad: f.v.modalidad, zona_referencial: valorZona(f.v.lugar, f.v.referencia) });
    if (s) { setHecho({ lote: l, solicitud: s }); setLote(null); setElegidos([]); f.reiniciar(); disp.recargar(); alCrear(); }
  };
  return (
    <Seccion titulo="Nueva solicitud" ayuda="Marca los equipos y elige cómo los entregarás.">
      {hecho && <Alerta tipo="exito" titulo="Solicitud creada">Lote {hecho.lote.codigo_lote} con {hecho.lote.total_dispositivos} dispositivo(s). Solicitud {hecho.solicitud.codigo_solicitud}, estado {texto(hecho.solicitud.estado_solicitud)}.</Alerta>}
      <Carga estado={disp} vacio="No tienes dispositivos en estado Registrado. Registra uno primero.">{(d) => (
        <form onSubmit={enviar} noValidate>
          <Buscador label="Buscar dispositivos registrados" placeholder="Código, marca, modelo o categoría" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          <fieldset className="lista-check lista-dispositivos" disabled={!!lote}>
            <legend>Dispositivos registrados ({elegidos.length} elegido(s))</legend>
            {[...d.items].sort((a, b) => a.codigo_trazabilidad.localeCompare(b.codigo_trazabilidad, 'es')).filter((x) => normalizar(`${x.codigo_trazabilidad} ${x.marca || ''} ${x.modelo || ''} ${x.nombre_categoria || ''}`).includes(normalizar(busquedaEstable.trim()))).map((x) => <Casilla key={x.id_dispositivo} label={<><strong>{[x.marca, x.modelo].filter(Boolean).join(' ') || `${texto(x.tipo_registro)}${x.nombre_categoria ? ` — ${x.nombre_categoria}` : ''}`}</strong><span>{x.codigo_trazabilidad}</span>{x.tipo_registro === 'GRANEL' && <small>{num(x.cantidad_unidades)} unidades · {num(x.peso_kg)} kg</small>}</>} checked={elegidos.includes(x.id_dispositivo)} onChange={() => alternar(x.id_dispositivo)} />)}
          </fieldset>
          {busquedaEstable && !d.items.some((x) => normalizar(`${x.codigo_trazabilidad} ${x.marca || ''} ${x.modelo || ''} ${x.nombre_categoria || ''}`).includes(normalizar(busquedaEstable.trim()))) && <p className="vacio">Ningún dispositivo coincide con la búsqueda. La selección anterior se conserva.</p>}
          {lote && <Alerta tipo="aviso">El lote {lote.codigo_lote} ya se creo. Falta crear la solicitud: reintenta sin volver a elegir equipos.</Alerta>}
          <div className="form-rejilla">
            <Select label="Modalidad" requerido vacio="Selecciona..." opciones={[{ valor: 'RECOLECCION', texto: 'Recolección' }, { valor: 'ENTREGA_DIRECTA', texto: 'Entrega directa en el centro' }]} {...f.enlazar('modalidad')} errorApi={crearSol.error} />
          </div>
          <Carga estado={cat}>{(c) => (c.zonas
            ? <ZonaQuito zonas={c.zonas} lugar={f.v.lugar} referencia={f.v.referencia} errorApi={errorCampo(crearSol.error, 'zona_referencial')}
                alCambiar={({ lugar, referencia }) => f.setV((x) => ({ ...x, lugar, referencia }))} />
            : <Alerta tipo="aviso">La lista de sectores no está disponible. Intenta más tarde.</Alerta>)}</Carga>
          <ErrorApi error={crearLote.error} />
          <ErrorApi error={crearSol.error} />
          <Boton type="submit" enviando={crearLote.enviando || crearSol.enviando} ayudaDeshabilitado={!lote && !elegidos.length ? 'Marca al menos un equipo.' : !f.v.modalidad ? 'Elige una modalidad.' : !f.v.lugar ? 'Selecciona un sector de Quito.' : undefined} disabled={(!lote && elegidos.length === 0) || !f.v.modalidad || !zonaOk}>{lote ? 'Reintentar solicitud' : 'Enviar solicitud'}</Boton>
        </form>
      )}</Carga>
    </Seccion>
  );
}

function FilaAcciones({ s, alCambiar }) {
  const hoy = diaEcuadorISO();
  const [fechaElegida, setFechaProg] = useState(null);
  const fechaProg = fechaElegida ?? hoy;
  const prog = useAccion((id, fch) => Lotes.programarRecoleccion(id, fch));
  const ejec = useAccion((id) => Lotes.ejecutarRecoleccion(id));
  if (s.modalidad !== 'RECOLECCION') return <span className="nota">Entrega directa</span>;
  if (s.fecha_ejecucion) return <p className="nota">Recolectado el {fechaHoraUtcEnEcuador(s.fecha_ejecucion, false)}. {s.estado_solicitud === 'ATENDIDA' ? 'Recibido en centro.' : 'Pendiente de recepción en centro.'}</p>;
  const futura = s.fecha_programada && String(s.fecha_programada).slice(0, 10) > hoy;
  return (
    <div>
      {s.estado_solicitud === 'PENDIENTE' && (
        <div className="acciones">
          <Input label="Fecha de recolección" type="date" min={hoy} value={fechaProg} onChange={(e) => setFechaProg(e.target.value)} />
          <Boton tipo="secundario" className="btn btn-sec btn-chico" disabled={!fechaProg || fechaProg < hoy} enviando={prog.enviando} onClick={async () => { if (await prog.ejecutar(s.id_solicitud, fechaProg)) alCambiar(); }}>Programar</Boton>
        </div>
      )}
      {s.estado_solicitud === 'PROGRAMADA' && <Boton tipo="secundario" className="btn btn-sec btn-chico" disabled={!!futura} ayudaDeshabilitado={`Disponible desde ${fecha(s.fecha_programada)}.`} enviando={ejec.enviando} onClick={async () => { if (await ejec.ejecutar(s.id_solicitud)) alCambiar(); }}>Marcar recolectado</Boton>}
      <ErrorApi error={prog.error || ejec.error} />
    </div>
  );
}

export default function Solicitudes() {
  const { usuario } = useAuth();
  const [pagina, setPagina] = useState(1);
  const [estado, setEstado] = useState('');
  const lista = useAsync(() => Lotes.listarSolicitudes(pagina, 20, estado || undefined), [pagina, estado]);
  const esCoord = tiene(usuario, R_.C);
  return (
    <Pagina titulo="Lotes y solicitudes">
      {tiene(usuario, R_.G) && <NuevaSolicitud alCrear={() => { if (estado === 'PENDIENTE' && pagina === 1) lista.recargar(); else { setEstado('PENDIENTE'); setPagina(1); } }} />}
      <Seccion titulo="Solicitudes" ayuda={esCoord ? 'Programa las recolecciones pendientes. Cuando retires los equipos, pulsa «Marcar recolectado».' : undefined}>
        <Select label="Filtrar por estado" value={estado} vacio="Todos" onChange={(e) => { setEstado(e.target.value); setPagina(1); }} opciones={['PENDIENTE', 'PROGRAMADA', 'ATENDIDA'].map((x) => ({ valor: x, texto: texto(x) }))} />
        <Carga estado={lista} vacio="No hay solicitudes.">{(d) => (<>
          <Tabla titulo="Solicitudes" className="tabla-solicitudes" clave="id_solicitud" filas={d.items} columnas={[
            { titulo: 'Solicitud', ver: (f) => <span className="codigo-lote">{f.codigo_solicitud}</span> },
            { titulo: 'Lote', ver: (f) => <span className="codigo-lote">{f.codigo_lote || `#${f.id_lote}`}</span> },
            { titulo: 'Modalidad', ver: (f) => texto(f.modalidad) },
            { titulo: 'Zona', campo: 'zona_referencial' },
            { titulo: 'Estado', ver: (f) => <Estado valor={f.estado_solicitud} /> },
            { titulo: 'Fechas', ver: (f) => <div className="fechas-solicitud">
              <span><strong>Solicitud</strong> {fechaHoraUtcEnEcuador(f.fecha_solicitud)}</span>
              {f.fecha_programada && <span><strong>Programada</strong> {fecha(f.fecha_programada)}</span>}
              {f.fecha_ejecucion && <span><strong>Recolectada</strong> {fechaHoraUtcEnEcuador(f.fecha_ejecucion, false)}</span>}
            </div> },
            ...(esCoord ? [{ titulo: 'Acción', ver: (f) => <FilaAcciones s={f} alCambiar={lista.recargar} /> }] : []),
          ]} />
          <Paginacion pagina={d.pagina} tamano={d.tamano} total={d.total} onCambiar={setPagina} />
        </>)}</Carga>
      </Seccion>
    </Pagina>
  );
}
