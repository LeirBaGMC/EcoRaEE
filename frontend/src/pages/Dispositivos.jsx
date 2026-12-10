import { useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { Dispositivos as Api } from '../api/endpoints.js';
import { useAccion, useAsync, useForm } from '../lib/hooks.js';
import { useCatalogos } from '../lib/catalogos.js';
import { MODELOS_POR_CATEGORIA } from '../lib/modelosDispositivo.js';
import { fecha, fechaHora, num, texto } from '../lib/format.js';
import { ir } from '../lib/router.jsx';
import { tiene, R_ } from '../lib/permisos.js';
import * as V from '../lib/validar.js';
import { Alerta, Area, Boton, Carga, Datos, ErrorApi, Estado, Input, Paginacion, Pagina, Select, Seccion, Tabla } from '../components/ui.jsx';

export const ESTADOS_DISPOSITIVO = ['REGISTRADO', 'EN_RECOLECCION', 'RECIBIDO', 'EVALUADO', 'EN_TRANSITO', 'EN_TRATAMIENTO', 'REACONDICIONADO', 'ASIGNADO', 'CERRADO'];
const CONDICIONES = [['ENCIENDE', 'Enciende'], ['NO_ENCIENDE', 'No enciende'], ['DANO_FISICO', 'Dano físico'], ['INCOMPLETO', 'Incompleto']].map(([valor, t]) => ({ valor, texto: t }));

export function Dispositivos() {
  const { usuario } = useAuth();
  const [pagina, setPagina] = useState(1);
  const [estado, setEstado] = useState('');
  const est = useAsync(() => Api.listar(pagina, 20, estado || undefined), [pagina, estado]);
  const puedeRegistrar = tiene(usuario, R_.G, R_.O);
  return (
    <Pagina titulo="Dispositivos" ayuda="Equipos dentro de tu alcance. El estado indica en que parte del proceso va cada uno."
      acciones={puedeRegistrar && <a className="btn btn-pri" href="#/dispositivos/nuevo">Registrar dispositivo</a>}>
      <Seccion titulo="Tus dispositivos">
        <Select label="Filtrar por estado" value={estado} onChange={(e) => { setEstado(e.target.value); setPagina(1); }}
          vacio="Todos los estados" opciones={ESTADOS_DISPOSITIVO.map((x) => ({ valor: x, texto: texto(x) }))} />
        <Carga estado={est} vacio={estado ? "No hay dispositivos en este estado. Prueba con Todos los estados." : "Aún no hay dispositivos. Usa Registrar dispositivo para agregar el primero."}>
          {(d) => (<>
            <Tabla titulo="Dispositivos" clave="id_dispositivo" filas={d.items} columnas={[
              { titulo: 'Código', ver: (f) => <a href={`#/dispositivos/${f.id_dispositivo}`}>{f.codigo_trazabilidad}</a> },
              { titulo: 'Tipo', ver: (f) => texto(f.tipo_registro) },
              { titulo: 'Equipo', ver: (f) => [f.marca, f.modelo].filter(Boolean).join(' ') || '-' },
              { titulo: 'Condición declarada', ver: (f) => texto(f.condicion_declarada) },
              { titulo: 'Estado', ver: (f) => <Estado valor={f.estado_actual} /> },
              { titulo: 'Centro', ver: (f) => f.nombre_centro || '-' },
              { titulo: 'Registrado', ver: (f) => fechaHora(f.fecha_registro) },
            ]} />
            <Paginacion pagina={d.pagina} tamano={d.tamano} total={d.total} onCambiar={setPagina} />
          </>)}
        </Carga>
      </Seccion>
    </Pagina>
  );
}

export function DispositivoNuevo() {
  const cat = useCatalogos();
  const f = useForm({ tipo_registro: 'INDIVIDUAL', id_categoria: '', condicion_declarada: '', marca: '', modelo: '', peso_kg: '', cantidad_unidades: '' });
  const serie = useRef(null);
  const [creado, setCreado] = useState(null);
  const acc = useAccion(Api.registrar);
  const granel = f.v.tipo_registro === 'GRANEL';
  const pesoValido = Number.isFinite(Number(f.v.peso_kg)) && Number(f.v.peso_kg) > 0;
  const cantidadValida = Number.isInteger(Number(f.v.cantidad_unidades)) && Number(f.v.cantidad_unidades) > 0;
  const requisitos = [
    !f.v.id_categoria && 'selecciona una categoría',
    !f.v.tipo_registro && 'selecciona el tipo de registro',
    !f.v.condicion_declarada && 'selecciona la condición declarada',
    ...(granel ? [!pesoValido && 'ingresa un peso mayor que cero', !cantidadValida && 'ingresa una cantidad entera de al menos una unidad']
      : []),
  ].filter(Boolean);
  const enviar = async (e) => {
    e.preventDefault();
    if (requisitos.length || creado || acc.enviando) return;
    setCreado(null);
    const b = { tipo_registro: f.v.tipo_registro, id_categoria: Number(f.v.id_categoria), condicion_declarada: f.v.condicion_declarada };
    if (granel) { b.peso_kg = f.v.peso_kg; b.cantidad_unidades = Number(f.v.cantidad_unidades); }
    else {
      serie.current ??= globalThis.crypto.randomUUID();
      b.numero_serie = serie.current;
      if (f.v.marca) b.marca = f.v.marca;
      if (f.v.modelo) b.modelo = f.v.modelo;
    }
    const r = await acc.ejecutar(b);
    if (r) setCreado(r);
  };
  return (
    <Pagina titulo="Registrar dispositivo" ayuda="Elige qué vas a entregar y dinos en qué estado está.">
      {creado && (
        <Alerta tipo="exito" titulo="Dispositivo registrado" accion={<p><a href={`#/dispositivos/${creado.id_dispositivo}`}>Ver dispositivo</a>{' '}
          <Boton tipo="secundario" onClick={() => { serie.current = null; f.reiniciar(); setCreado(null); }}>Registrar otro</Boton></p>}>
          Código de trazabilidad {creado.codigo_trazabilidad}.
        </Alerta>
      )}
      {!creado && <Seccion titulo="Datos del equipo">
        <Carga estado={cat}>{(c) => {
          const categoria = c.categorias.find((x) => String(x.id_categoria) === f.v.id_categoria);
          const marcas = MODELOS_POR_CATEGORIA[categoria?.nombre_categoria] || {};
          const opciones = (valores) => valores.map((valor) => ({ valor, texto: valor }));
          return (
          <form onSubmit={enviar} noValidate>
            <div className="form-rejilla">
              <Select label="¿Qué vas a entregar?" requerido opciones={[{ valor: 'INDIVIDUAL', texto: 'Un equipo' }, { valor: 'GRANEL', texto: 'Varios equipos (peso y cantidad)' }]} {...f.enlazar('tipo_registro')} errorApi={acc.error} />
              <Select label="Tipo de equipo" requerido vacio="Elige una categoría" opciones={c.categorias.map((x) => ({ valor: x.id_categoria, texto: texto(x.nombre_categoria) }))} {...f.enlazar('id_categoria')}
                onChange={(e) => f.setV({ ...f.v, id_categoria: e.target.value, marca: '', modelo: '' })} errorApi={acc.error} />
              <Select label="¿En qué estado está?" requerido vacio="Elige la condición" opciones={CONDICIONES} {...f.enlazar('condicion_declarada')} errorApi={acc.error} />
              {!granel && <>
                <Select label="Marca" vacio="No sé / No está en la lista" disabled={!categoria || !Object.keys(marcas).length}
                  opciones={opciones(Object.keys(marcas))} {...f.enlazar('marca')}
                  onChange={(e) => f.setV({ ...f.v, marca: e.target.value, modelo: '' })} errorApi={acc.error} />
                <Select label="Modelo o familia" vacio="No sé / No está en la lista" disabled={!f.v.marca}
                  opciones={opciones(marcas[f.v.marca] || [])} {...f.enlazar('modelo')} errorApi={acc.error} />
              </>}
              {granel && <>
                <Input label="Peso total (kg)" type="number" step="0.001" min="0.001" requerido ayuda="Peso del registro completo, mayor que cero." {...f.enlazar('peso_kg')} error={f.v.peso_kg !== '' && !pesoValido ? 'El peso debe ser un número mayor que cero.' : undefined} errorApi={acc.error} />
                <Input label="Cantidad de unidades" type="number" step="1" min="1" requerido ayuda="Cuenta los equipos físicos; usa un entero de al menos 1." {...f.enlazar('cantidad_unidades')} error={f.v.cantidad_unidades !== '' && !cantidadValida ? 'La cantidad debe ser un entero de al menos 1.' : undefined} errorApi={acc.error} />
              </>}
            </div>
            {!granel && <p className="nota">EcoRAEE genera el número de serie automáticamente al guardar.</p>}
            <ErrorApi error={acc.error} ayuda={{ 409: 'Revisa el listado de dispositivos antes de volver a registrar.' }} />
            {requisitos.length > 0 && <p className="nota" role="status">Para registrar: {requisitos.join('; ')}.</p>}
            <Boton type="submit" enviando={acc.enviando} disabled={requisitos.length > 0}>Guardar dispositivo</Boton>
          </form>
        ); }}</Carga>
      </Seccion>}
    </Pagina>
  );
}

function Evaluar({ id, alTerminar }) {
  const cat = useCatalogos();
  const f = useForm({ condicion_constatada: 'ENCIENDE', diagnostico: '', id_clasificacion: '' });
  const acc = useAccion((b) => Api.evaluar(id, b));
  const errDiag = V.siEscrito(f.v.diagnostico, V.textoLibre, { minimo: 5, maximo: 2000 });
  const enviar = async (e) => {
    e.preventDefault();
    const r = await acc.ejecutar({ condicion_constatada: f.v.condicion_constatada, diagnostico: V.limpiar(f.v.diagnostico), id_clasificacion: Number(f.v.id_clasificacion) });
    if (r) { f.reiniciar(); alTerminar(); }
  };
  return (
    <Seccion titulo="Registrar evaluación técnica" ayuda="Solo el técnico evaluador clasifica. Una reevaluacion no se permite mientras el dispositivo tenga un movimiento activo.">
      <Carga estado={cat}>{(c) => (
        <form onSubmit={enviar} noValidate>
          <div className="form-rejilla">
            <Select label="Condición constatada" requerido opciones={CONDICIONES} {...f.enlazar('condicion_constatada')} errorApi={acc.error} />
            <Select label="Clasificación técnica" requerido opciones={c.clasificaciones.map((x) => ({ valor: x.id_clasificacion, texto: `${texto(x.nombre_clasificacion)}${x.permite_asignacion ? '' : ' (no se asigna a beneficiarios)'}` }))} {...f.enlazar('id_clasificacion')} errorApi={acc.error} />
          </div>
          <Area label="Diagnóstico" requerido maxLength={2000} ayuda="Describe lo que encontraste, por ejemplo: pantalla rota, batería hinchada." error={errDiag} {...f.enlazar('diagnostico')} errorApi={acc.error} />
          <ErrorApi error={acc.error} ayuda={{ 409: 'Si hay un movimiento programado o autorizado, anulalo primero desde Movimientos.' }} />
          {acc.ok && !acc.error && <Alerta tipo="exito">Evaluacion {acc.ok.nro_evaluacion} guardada. Clasificacion {texto(acc.ok.clasificacion)}, estado {texto(acc.ok.estado_actual)}.</Alerta>}
          <Boton type="submit" enviando={acc.enviando} disabled={!f.v.id_clasificacion || !f.v.diagnostico.trim() || !!errDiag}>Guardar evaluación</Boton>
        </form>
      )}</Carga>
    </Seccion>
  );
}

export function DispositivoDetalle({ params }) {
  const { usuario } = useAuth();
  const id = params.id;
  const det = useAsync(() => Api.obtener(id), [id]);
  const hist = useAsync(() => Api.historial(id), [id]);
  const cierre = useAsync(() => Api.cierre(id).catch((e) => (e.status === 404 ? null : Promise.reject(e))), [id]);
  const recargar = () => { det.recargar(); hist.recargar(); cierre.recargar(); };
  return (
    <Pagina titulo={`Dispositivo ${det.data?.codigo_trazabilidad || id}`} acciones={<a className="btn btn-sec" href="#/dispositivos">Volver al listado</a>}>
      <Seccion titulo="Datos">
        <Carga estado={det}>{(d) => (<>
          <Datos pares={[
            ['Código', d.codigo_trazabilidad], ['Tipo', texto(d.tipo_registro)], ['Categoría', d.nombre_categoria || (d.id_categoria ? `#${d.id_categoria}` : undefined)],
            ...(d.tipo_registro === 'GRANEL' ? [['Peso total (kg)', num(d.peso_kg)], ['Cantidad de unidades', num(d.cantidad_unidades)]] : [['Número de serie', d.numero_serie], ['Marca', d.marca], ['Modelo', d.modelo]]),
            ['Condición declarada', texto(d.condicion_declarada)], ['Estado actual', <Estado key="e" valor={d.estado_actual} />],
            ['Centro actual', d.nombre_centro], ['Registrado', fechaHora(d.fecha_registro)],
          ]} />
          {d.estado_actual === 'EN_TRANSITO' && <p className="nota">Durante el tránsito, «Centro actual» conserva el centro de origen. Se actualizará al centro de destino cuando se confirme la recepción del movimiento.</p>}
          <Acciones d={d} usuario={usuario} />
        </>)}</Carga>
      </Seccion>
      {det.data && <Seccion titulo="Última evaluación técnica">
        {det.data.nombre_clasificacion ? <Datos pares={[
          ['Clasificación', texto(det.data.nombre_clasificacion)], ['Diagnóstico', det.data.diagnostico], ['Fecha de evaluación', fechaHora(det.data.ultima_evaluacion_fecha)],
          ['Asignación a beneficiarios', det.data.permite_asignacion ? 'Permitida según clasificación; también requiere un estado asignable y no tener un movimiento activo.' : 'No permitida por esta clasificación.'],
        ]} /> : <p className="nota">Aún no hay una evaluación técnica registrada.</p>}
      </Seccion>}
      {det.data?.ultimo_tratamiento && <Seccion titulo="Último tratamiento">
        <Datos pares={[
          ['Tratamiento', `#${det.data.ultimo_tratamiento.id_tratamiento}`], ['Tipo', texto(det.data.ultimo_tratamiento.tipo_tratamiento)],
          ['Resultado', <Estado key="r" valor={det.data.ultimo_tratamiento.resultado} />], ['Inicio', fechaHora(det.data.ultimo_tratamiento.fecha_inicio)], ['Fin', fechaHora(det.data.ultimo_tratamiento.fecha_fin)],
        ]} />
        {det.data.ultimo_tratamiento.resultado === 'FALLIDO' && <p className="nota">El último intento terminó como fallido. El estado del dispositivo puede seguir En tratamiento; esto no significa que ese intento siga en curso. Un reacondicionador puede iniciar un nuevo intento compatible con la clasificación si no existe otro tratamiento en curso.</p>}
      </Seccion>}
      <Seccion titulo="Historial de estados" ayuda="Historial de negocio, en orden. No incluye los registros tecnicos del sistema.">
        <Carga estado={hist} vacio="Sin cambios de estado todavia.">{(h) => (
          <ol className="linea-tiempo">{h.map((x) => (
            <li key={x.nro_cambio}><strong>{x.estado_anterior ? `${texto(x.estado_anterior)} a ` : 'Inicio: '}{texto(x.estado_nuevo)}</strong>
              <small>{fechaHora(x.fecha_hora)} - usuario {x.id_usuario}{x.observacion ? ` - ${x.observacion}` : ''}</small></li>
          ))}</ol>
        )}</Carga>
      </Seccion>
      <Seccion titulo="Cierre de trazabilidad">
        <Carga estado={cierre}>{(c) => (c
          ? <><Datos pares={[['Destino final', texto(c.destino_final)], ['Fecha confirmada', fecha(c.fecha_confirmacion)], ['Cierre', c.id_cierre]]} />{tiene(usuario, R_.C, R_.T, R_.R, R_.A) && <a href={`#/evidencias?destino=id_cierre&id=${c.id_cierre}`}>Consultar evidencias del cierre</a>}</>
          : <><p className="nota">Todavía no se ha cerrado. Se requiere un tratamiento terminado con resultado exitoso o una asignación cuya entrega haya confirmado la entidad beneficiaria. La fecha de confirmación debe ser igual o posterior al destino y no puede ser futura.</p>{tiene(usuario, R_.C) && <a href={`#/cierres?dispositivo=${id}`}>Revisar requisitos de cierre</a>}</>)}</Carga>
      </Seccion>
      {tiene(usuario, R_.T) && det.data && ['RECIBIDO', 'EVALUADO'].includes(det.data.estado_actual) && <Evaluar id={id} alTerminar={recargar} />}
    </Pagina>
  );
}

// Enlaces a las acciones que el proceso permite segun estado y rol. El backend decide al final.
function Acciones({ d, usuario }) {
  const e = d.estado_actual;
  const a = [];
  if (tiene(usuario, R_.C) && ['EVALUADO', 'REACONDICIONADO'].includes(e)) a.push(<a key="m" className="btn btn-sec" href="#/movimientos/nuevo">Programar movimiento</a>);
  if (tiene(usuario, R_.C) && d.permite_asignacion && ['EVALUADO', 'REACONDICIONADO'].includes(e)) a.push(<a key="a" className="btn btn-sec" href="#/asignaciones">Asignar a beneficiario</a>);
  if (tiene(usuario, R_.R) && ['EVALUADO', 'EN_TRATAMIENTO'].includes(e)) a.push(<a key="t" className="btn btn-sec" href="#/tratamientos">Ir a tratamientos</a>);
  if (!a.length) return null;
  return <div className="acciones" style={{ marginTop: '1rem' }}>{a}</div>;
}
export { ir };
