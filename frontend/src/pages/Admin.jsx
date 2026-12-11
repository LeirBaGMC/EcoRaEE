import { useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { Admin } from '../api/endpoints.js';
import { normalizar, traerTodo, useAccion, useAsync, useDebounce, useForm } from '../lib/hooks.js';
import { useCatalogos } from '../lib/catalogos.js';
import { fechaHora, num, texto } from '../lib/format.js';
import { ROLES, R_, tiene } from '../lib/permisos.js';
import * as V from '../lib/validar.js';
import { Alerta, Boton, Buscador, Carga, Casilla, Desplegable, ErrorApi, Estado, Input, Paginacion, Pagina, Select, SelectorBuscable, Seccion, Tabla } from '../components/ui.jsx';
import CampoClave from '../components/CampoClave.jsx';

const POR_PAGINA = 20;
const si = (condicion, mensaje) => (condicion ? mensaje : undefined);
const trozo = (filas, pagina) => filas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

function EditarCapacidad({ conexion, alGuardar }) {
  const [abierto, setAbierto] = useState(false);
  const [valor, setValor] = useState(String(conexion.capacidad_por_periodo));
  const acc = useAccion(() => Admin.capacidadConexion(conexion.id_conexion, valor));
  const valido = valor.trim() !== '' && Number.isFinite(Number(valor)) && Number(valor) >= 0;
  if (!abierto) return <Boton tipo="secundario" onClick={() => { acc.limpiar(); setAbierto(true); }}>Editar capacidad</Boton>;
  return <form className="capacidad-editor" noValidate onSubmit={async (e) => { e.preventDefault(); if (valido && await acc.ejecutar()) { setAbierto(false); alGuardar(); } }}>
    <Input label={`Capacidad de la conexión #${conexion.id_conexion} (${conexion.unidad_capacidad})`} type="number" min="0" step="0.01" value={valor} onChange={(e) => setValor(e.target.value)} error={!valido ? 'Introduce una capacidad no negativa.' : undefined} />
    <p className="nota">Se conserva la ruta y la unidad. La capacidad debe cubrir lo comprometido en todos los periodos registrados.</p>
    <ErrorApi error={acc.error} />
    <div className="acciones"><Boton type="submit" enviando={acc.enviando} disabled={!valido || Number(valor) === Number(conexion.capacidad_por_periodo)}>Guardar capacidad</Boton><Boton tipo="secundario" disabled={acc.enviando} onClick={() => { acc.limpiar(); setValor(String(conexion.capacidad_por_periodo)); setAbierto(false); }}>Cancelar</Boton></div>
  </form>;
}

export function Red() {
  const { usuario } = useAuth();
  const esAdmin = tiene(usuario, R_.A);
  const cen = useAsync(Admin.centros, []);
  const con = useAsync(Admin.conexiones, []);
  const cat = useCatalogos();
  const orgs = useAsync(() => (esAdmin ? traerTodo(Admin.organizaciones) : Promise.resolve([])), [esAdmin]);
  const fc = useForm({ codigo_centro: '', nombre: '', tipo_centro: '', ciudad: '', capacidad_almacenamiento: '0', id_organizacion: '' });
  const fx = useForm({ id_centro_origen: '', id_centro_destino: '', capacidad_por_periodo: '', unidad_capacidad: 'UND' });
  const nuevoCentro = useAccion(Admin.crearCentro);
  const nuevaCon = useAccion(Admin.crearConexion);
  const [qCentro, setQCentro] = useState('');
  const [qConexion, setQConexion] = useState('');
  const qCentroEstable = useDebounce(qCentro);
  const qConexionEstable = useDebounce(qConexion);
  const nombre = (id) => cen.data?.find((c) => c.id_centro === id)?.nombre || `Centro ${id}`;
  const errC = { codigo: V.siEscrito(fc.v.codigo_centro, V.codigo), nombre: V.siEscrito(fc.v.nombre, V.textoLibre), ciudad: V.siEscrito(fc.v.ciudad, V.nombreLugar) };
  const errCapCentro = si(Number(fc.v.capacidad_almacenamiento) < 0, 'La capacidad no puede ser negativa.');
  const errMismo = si(fx.v.id_centro_origen && fx.v.id_centro_origen === fx.v.id_centro_destino, 'El destino debe ser distinto del origen.');
  const errCapCon = si(fx.v.capacidad_por_periodo !== '' && Number(fx.v.capacidad_por_periodo) <= 0, 'La capacidad debe ser mayor que cero.');
  return (
    <Pagina titulo="Centros y conexiones" ayuda="La capacidad de cada conexión se mide por periodo y en una unidad (UND o KG).">
      <Seccion titulo="Centros">
        <Desplegable titulo="Listado de centros" total={cen.data?.length}>
          <Buscador label="Buscar centros" placeholder="Nombre, código o ciudad" value={qCentro} onChange={(e) => setQCentro(e.target.value)} />
          <p className="nota">Ordenados por nombre y código.</p>
          <Carga estado={cen} vacio="No hay centros.">{(l) => <Tabla titulo="Centros" clave="id_centro" filas={[...l].filter((c) => normalizar(`${c.nombre} ${c.codigo_centro} ${c.ciudad}`).includes(normalizar(qCentroEstable.trim()))).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', {numeric:true,sensitivity:'base'}) || a.codigo_centro.localeCompare(b.codigo_centro, 'es'))} columnas={[
            { titulo: 'Código', campo: 'codigo_centro' }, { titulo: 'Nombre', campo: 'nombre' }, { titulo: 'Tipo', ver: (x) => texto(x.tipo_centro) }, { titulo: 'Ciudad', campo: 'ciudad' },
            { titulo: 'Capacidad de almacenamiento', num: true, ver: (x) => num(x.capacidad_almacenamiento) }]} />}</Carga>
        </Desplegable>
        {esAdmin && (
          <form noValidate onSubmit={async (e) => { e.preventDefault(); if (await nuevoCentro.ejecutar({ ...fc.v, codigo_centro: V.limpiar(fc.v.codigo_centro), nombre: V.limpiar(fc.v.nombre), ciudad: V.limpiar(fc.v.ciudad), capacidad_almacenamiento: fc.v.capacidad_almacenamiento || '0', id_organizacion: Number(fc.v.id_organizacion) })) { fc.reiniciar(); cen.recargar(); } }}>
            <h3>Crear centro</h3>
            <div className="form-rejilla">
              <Input label="Código" requerido maxLength={20} ayuda="Mayúsculas, números y guion. Ej.: REC-NORTE." error={errC.codigo} {...fc.enlazar('codigo_centro')} onChange={(e) => fc.set('codigo_centro', e.target.value.toUpperCase())} errorApi={nuevoCentro.error} />
              <Input label="Nombre" requerido maxLength={120} error={errC.nombre} {...fc.enlazar('nombre')} errorApi={nuevoCentro.error} />
              <Carga estado={cat}>{(c) => <Select label="Tipo de centro" requerido opciones={c.tipos_centro.map((t) => ({ valor: t, texto: texto(t) }))} {...fc.enlazar('tipo_centro')} errorApi={nuevoCentro.error} />}</Carga>
              <Input label="Ciudad" requerido maxLength={80} error={errC.ciudad} {...fc.enlazar('ciudad')} errorApi={nuevoCentro.error} />
              <Input label="Capacidad de almacenamiento" type="number" min="0" error={errCapCentro} {...fc.enlazar('capacidad_almacenamiento')} errorApi={nuevoCentro.error} />
              <Select label="Organización" requerido opciones={(orgs.data || []).map((o) => ({ valor: o.id_organizacion, texto: `${o.nombre} — ${o.ruc} (#${o.id_organizacion})` }))} {...fc.enlazar('id_organizacion')} errorApi={nuevoCentro.error} />
            </div>
            <ErrorApi error={nuevoCentro.error} ayuda={{ 409: 'Ese código de centro ya existe.' }} />
            <Boton type="submit" enviando={nuevoCentro.enviando} ayudaDeshabilitado="Completa código, nombre, tipo, ciudad y organización; la capacidad no puede ser negativa." disabled={!fc.v.codigo_centro.trim() || !fc.v.nombre.trim() || !fc.v.tipo_centro || !fc.v.ciudad.trim() || !fc.v.id_organizacion || !!errCapCentro || Object.values(errC).some(Boolean)}>Crear centro</Boton>
          </form>
        )}
      </Seccion>
      <Seccion titulo="Conexiones logísticas">
        <Desplegable titulo="Listado de conexiones" total={con.data?.length}>
          <Buscador label="Buscar conexiones" placeholder="Origen, destino o número" value={qConexion} onChange={(e) => setQConexion(e.target.value)} />
          <p className="nota">Ordenadas por origen y destino. El contador indica cuántas conexiones hay; los números identificadores pueden tener saltos.</p>
          <Carga estado={con} vacio="No hay conexiones.">{(l) => <Tabla titulo="Conexiones" clave="id_conexion" filas={[...l].filter((c) => normalizar(`${nombre(c.id_centro_origen)} ${nombre(c.id_centro_destino)} ${c.id_conexion}`).includes(normalizar(qConexionEstable.trim()))).sort((a,b) => nombre(a.id_centro_origen).localeCompare(nombre(b.id_centro_origen), 'es', {numeric:true,sensitivity:'base'}) || nombre(a.id_centro_destino).localeCompare(nombre(b.id_centro_destino), 'es', {numeric:true,sensitivity:'base'}) || a.id_conexion - b.id_conexion)} columnas={[
            { titulo: 'Número', ver: (x) => `#${x.id_conexion}` }, { titulo: 'Origen', ver: (x) => nombre(x.id_centro_origen) }, { titulo: 'Destino', ver: (x) => nombre(x.id_centro_destino) },
            { titulo: 'Capacidad por periodo', num: true, ver: (x) => `${num(x.capacidad_por_periodo)} ${x.unidad_capacidad}` }, { titulo: 'Activa', ver: (x) => (x.activa ? 'Sí' : 'No') },
            ...(esAdmin ? [{titulo:'Acciones',ver:(x)=><EditarCapacidad key={`${x.id_conexion}-${x.capacidad_por_periodo}`} conexion={x} alGuardar={con.recargar}/>}]:[])]} />}</Carga>
        </Desplegable>
        {esAdmin && (
          <form noValidate onSubmit={async (e) => { e.preventDefault(); if (await nuevaCon.ejecutar({ ...fx.v, id_centro_origen: Number(fx.v.id_centro_origen), id_centro_destino: Number(fx.v.id_centro_destino) })) { fx.reiniciar(); con.recargar(); } }}>
            <h3>Crear conexión</h3>
            <div className="form-rejilla">
              <Select label="Centro de origen" requerido buscable opciones={(cen.data || []).map((c) => ({ valor: c.id_centro, texto: `${c.nombre} (${c.codigo_centro})` }))} {...fx.enlazar('id_centro_origen')} errorApi={nuevaCon.error} />
              <Select label="Centro de destino" requerido buscable error={errMismo} opciones={(cen.data || []).map((c) => ({ valor: c.id_centro, texto: `${c.nombre} (${c.codigo_centro})` }))} {...fx.enlazar('id_centro_destino')} errorApi={nuevaCon.error} />
              <Input label="Capacidad por periodo" type="number" min="0" requerido error={errCapCon} {...fx.enlazar('capacidad_por_periodo')} errorApi={nuevaCon.error} />
              <Select label="Unidad" requerido vacio="Selecciona..." opciones={[{ valor: 'UND', texto: 'Unidades (UND)' }, { valor: 'KG', texto: 'Kilogramos (KG)' }]} {...fx.enlazar('unidad_capacidad')} errorApi={nuevaCon.error} />
            </div>
            <ErrorApi error={nuevaCon.error} />
            <Boton type="submit" enviando={nuevaCon.enviando} ayudaDeshabilitado="Elige centros distintos y una capacidad positiva." disabled={!fx.v.id_centro_origen || !fx.v.id_centro_destino || fx.v.capacidad_por_periodo === '' || !!errMismo || !!errCapCon}>Crear conexión</Boton>
          </form>
        )}
      </Seccion>
    </Pagina>
  );
}

function CasillasRoles({ roles, valor, onCambiar }) {
  return (
    <fieldset className="lista-check"><legend>Roles</legend>
      {roles.map((r) => <Casilla key={r} label={ROLES[r] || r} checked={valor.includes(r)} onChange={(e) => onCambiar(e.target.checked ? [...valor, r] : valor.filter((x) => x !== r))} />)}
    </fieldset>
  );
}

function FilaUsuario({ u, roles, alCambiar }) {
  const [editando, setEditando] = useState(false);
  const [sel, setSel] = useState(u.roles);
  const cambiar = useAccion(() => Admin.roles(u.id_usuario, sel).then((r) => { setEditando(false); alCambiar(); return r; }));
  const activo = useAccion(() => Admin.activo(u.id_usuario, !u.activo).then((r) => { alCambiar(); return r; }));
  const temporal = useAccion(() => Admin.claveTemporal(u.id_usuario));
  return (
    <div>
      {editando ? (<>
        <CasillasRoles roles={roles} valor={sel} onCambiar={setSel} />
        <div className="acciones"><Boton enviando={cambiar.enviando} disabled={sel.length === 0} onClick={() => cambiar.ejecutar()}>Guardar roles</Boton><Boton tipo="secundario" onClick={() => { setEditando(false); setSel(u.roles); }}>Cancelar</Boton></div>
      </>) : (
        <div className="acciones">
          <button type="button" className="btn btn-sec btn-chico" onClick={() => setEditando(true)}>Cambiar roles</button>
          <button type="button" className="btn btn-sec btn-chico" disabled={activo.enviando} onClick={() => activo.ejecutar()}>{u.activo ? 'Desactivar' : 'Activar'}</button>
          <Boton tipo="secundario" enviando={temporal.enviando} disabled={!!temporal.ok} onClick={() => {
            if (window.confirm(`¿Generar una contraseña temporal para ${u.nombre_usuario}? Se cerrarán sus sesiones actuales.`)) temporal.ejecutar();
          }}>Restablecer contraseña</Boton>
        </div>
      )}
      <ErrorApi error={cambiar.error || activo.error} ayuda={{ 422: 'No puedes desactivarte a ti mismo ni dejar un usuario sin roles.' }} />
      <ErrorApi error={temporal.error} />
      {temporal.ok && <Alerta titulo="Contraseña temporal"
        accion={<Boton tipo="secundario" onClick={temporal.limpiar}>Ocultar contraseña</Boton>}>
        Comparte esta clave con <strong>{u.nombre_usuario}</strong> por un canal privado. Deberá cambiarla al entrar.
        <p><code>{temporal.ok.clave_temporal}</code></p>
      </Alerta>}
    </div>
  );
}

export function Usuarios() {
  const [pagina, setPagina] = useState(1);
  const [filtro, setFiltro] = useState({ q: '', rol: '', estado: '' });
  const lista = useAsync(() => traerTodo(Admin.usuarios), []);
  const cat = useCatalogos();
  const orgs = useAsync(() => traerTodo(Admin.organizaciones), []);
  const f = useForm({ correo: '', nombre_usuario: '', nombre_visible: '', contrasena: '', id_organizacion: '' });
  const [roles, setRoles] = useState([]);
  const acc = useAccion(Admin.crearUsuario);
  const filtrar = (cambio) => { setFiltro((x) => ({ ...x, ...cambio })); setPagina(1); };
  const qEstable = useDebounce(filtro.q);
  const filas = useMemo(() => {
    const q = normalizar(qEstable.trim());
    return (lista.data || []).filter((u) => (!q || normalizar(`${u.nombre_visible} ${u.nombre_usuario} ${u.correo}`).includes(q))
      && (!filtro.rol || u.roles.includes(filtro.rol))
      && (!filtro.estado || (filtro.estado === 'ACTIVO') === u.activo)).sort((a,b) => (a.nombre_visible || a.nombre_usuario).localeCompare(b.nombre_visible || b.nombre_usuario, 'es', {numeric:true,sensitivity:'base'}) || a.id_usuario-b.id_usuario);
  }, [lista.data, filtro.rol, filtro.estado, qEstable]);
  const errores = {
    correo: V.siEscrito(f.v.correo, V.correo),
    nombre_usuario: V.siEscrito(f.v.nombre_usuario, V.nombreUsuario),
    nombre_visible: V.siEscrito(f.v.nombre_visible, V.textoLibre, { maximo: 120 }),
  };
  const listo = f.v.correo && f.v.nombre_usuario && f.v.nombre_visible.trim() && f.v.id_organizacion && roles.length
    && V.claveValida(f.v.contrasena) && !Object.values(errores).some(Boolean);
  const enviar = async (e) => {
    e.preventDefault();
    if (!listo || acc.enviando) return;
    const r = await acc.ejecutar({ ...f.v, correo: V.limpiar(f.v.correo).toLowerCase(), nombre_usuario: V.limpiar(f.v.nombre_usuario).toLowerCase(), nombre_visible: V.limpiar(f.v.nombre_visible), roles, id_organizacion: Number(f.v.id_organizacion) });
    if (r) { f.reiniciar(); setRoles([]); lista.recargar(); }
  };
  return (
    <Pagina titulo="Usuarios" ayuda="Crea cuentas y define qué rol tiene cada una. Los cambios de rol aplican de inmediato.">
      <Seccion titulo="Crear usuario">
        <Carga estado={cat}>{(c) => (
          <form onSubmit={enviar} noValidate>
            <div className="form-rejilla">
              <Input label="Correo" type="email" maxLength={150} requerido error={errores.correo} {...f.enlazar('correo')}
                onChange={(e) => f.set('correo', e.target.value.replace(/\s/g, ''))} errorApi={acc.error} />
              <Input label="Nombre de usuario" requerido maxLength={50} placeholder="Ej. ana.perez" error={errores.nombre_usuario} {...f.enlazar('nombre_usuario')}
                onChange={(e) => f.set('nombre_usuario', V.filtrarNombreUsuario(e.target.value))} errorApi={acc.error} />
              <Input label="Nombre visible" requerido maxLength={120} error={errores.nombre_visible} {...f.enlazar('nombre_visible')}
                onChange={(e) => f.set('nombre_visible', V.filtrarNombreVisible(e.target.value))} errorApi={acc.error} />
              <CampoClave label="Contraseña inicial" {...f.enlazar('contrasena')} errorApi={acc.error} />
            </div>
            <Carga estado={orgs}>{(organizaciones) => (
              <SelectorBuscable label="Organización" placeholder="Elige o busca por nombre o RUC" requerido
                opciones={[...organizaciones].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }) || String(a.ruc).localeCompare(String(b.ruc)))
                  .map((o) => ({ valor: o.id_organizacion, texto: `${o.nombre} · RUC ${o.ruc}` }))}
                {...f.enlazar('id_organizacion')} errorApi={acc.error} />
            )}</Carga>
            {!c.roles?.length && <Alerta tipo="aviso">No se pudieron cargar los roles. Actualiza la página antes de crear la cuenta.</Alerta>}
            <CasillasRoles roles={c.roles || []} valor={roles} onCambiar={setRoles} />
            <ErrorApi error={acc.error} ayuda={{ 409: 'Ese usuario o correo ya existe.' }} />
            {acc.ok && !acc.error && <Alerta tipo="exito">Usuario {acc.ok.nombre_usuario} creado.</Alerta>}
            <Boton type="submit" enviando={acc.enviando} disabled={!listo}>Crear usuario</Boton>
          </form>
        )}</Carga>
      </Seccion>
      <Desplegable titulo="Usuarios existentes" total={lista.data ? filas.length : undefined}>
        <div className="filtros">
          <Buscador label="Buscar" placeholder="Nombre, usuario o correo" value={filtro.q} onChange={(e) => filtrar({ q: e.target.value })} />
          <Select label="Rol" vacio="Todos" opciones={Object.entries(ROLES).map(([valor, t]) => ({ valor, texto: t }))} value={filtro.rol} onChange={(e) => filtrar({ rol: e.target.value })} />
          <Select label="Estado" vacio="Todos" opciones={[{ valor: 'ACTIVO', texto: 'Activos' }, { valor: 'INACTIVO', texto: 'Inactivos' }]} value={filtro.estado} onChange={(e) => filtrar({ estado: e.target.value })} />
        </div>
        <Carga estado={lista} vacio="No hay usuarios.">{() => (<>
          <Tabla titulo="Usuarios" clave="id_usuario" filas={trozo(filas, pagina)} vacio="Ningún usuario coincide con el filtro." columnas={[
            { titulo: 'Usuario', ver: (u) => <span>{u.nombre_visible}<small className="nota"> ({u.nombre_usuario})</small></span> }, { titulo: 'Correo', campo: 'correo' },
            { titulo: 'Roles', ver: (u) => u.roles.map((r) => ROLES[r] || r).join(', ') }, { titulo: 'Estado', ver: (u) => <Estado valor={u.activo ? 'ACTIVO' : 'INACTIVO'} /> },
            { titulo: 'Acciones', ver: (u) => <FilaUsuario key={`${u.id_usuario}-${u.roles.join()}-${u.activo}`} u={u} roles={cat.data?.roles || []} alCambiar={lista.recargar} /> },
          ]} />
          <Paginacion pagina={pagina} tamano={POR_PAGINA} total={filas.length} onCambiar={setPagina} />
        </>)}</Carga>
      </Desplegable>
    </Pagina>
  );
}

export function Organizaciones() {
  const [pagina, setPagina] = useState(1);
  const [q, setQ] = useState('');
  const qOrgEstable = useDebounce(q);
  const lista = useAsync(() => traerTodo(Admin.organizaciones), []);
  const cat = useCatalogos();
  const f = useForm({ ruc: '', nombre: '', tipo_persona: 'JURIDICA', ciudad: '' });
  const [tipos, setTipos] = useState([]);
  const acc = useAccion(Admin.crearOrganizacion);
  const filas = useMemo(() => {
    const b = normalizar(qOrgEstable.trim());
    return (lista.data || []).filter((o) => !b || normalizar(`${o.nombre} ${o.ruc} ${o.ciudad}`).includes(b)).sort((a,c) => a.nombre.localeCompare(c.nombre, 'es', {numeric:true,sensitivity:'base'}) || a.ruc.localeCompare(c.ruc));
  }, [lista.data, qOrgEstable]);
  const ruc = f.v.ruc.trim();
  const errRuc = si(ruc && !/^\d{13}$/.test(ruc), 'El RUC debe tener exactamente 13 dígitos.');
  const errNombre = V.siEscrito(f.v.nombre, V.textoLibre, { maximo: 150 });
  const errCiudad = V.siEscrito(f.v.ciudad, V.nombreLugar);
  const enviar = async (e) => {
    e.preventDefault();
    if (await acc.ejecutar({ ...f.v, ruc, nombre: V.limpiar(f.v.nombre), ciudad: V.limpiar(f.v.ciudad), tipos_actor: tipos })) { f.reiniciar(); setTipos([]); lista.recargar(); }
  };
  return (
    <Pagina titulo="Organizaciones" ayuda="Cada organización puede cumplir uno o varios papeles en el proceso.">
      <Seccion titulo="Crear organización">
        <Carga estado={cat}>{(c) => (
          <form onSubmit={enviar} noValidate>
            <div className="form-rejilla">
              <Input label="RUC (13 dígitos)" requerido inputMode="numeric" maxLength={13} error={errRuc} {...f.enlazar('ruc')} errorApi={acc.error} />
              <Input label="Nombre" requerido maxLength={150} error={errNombre} {...f.enlazar('nombre')} errorApi={acc.error} />
              <Select label="Tipo de persona" requerido vacio="Selecciona..." opciones={[{ valor: 'JURIDICA', texto: 'Jurídica' }, { valor: 'NATURAL', texto: 'Natural' }]} {...f.enlazar('tipo_persona')} errorApi={acc.error} />
              <Input label="Ciudad" requerido maxLength={80} error={errCiudad} {...f.enlazar('ciudad')} errorApi={acc.error} />
            </div>
            <fieldset className="lista-check"><legend>Papeles (tipo de actor)</legend>
              {(c.tipos_actor || []).map((t) => <Casilla key={t} label={texto(t)} checked={tipos.includes(t)} onChange={(e) => setTipos(e.target.checked ? [...tipos, t] : tipos.filter((x) => x !== t))} />)}
            </fieldset>
            <ErrorApi error={acc.error} ayuda={{ 409: 'Ya existe una organización con ese RUC.' }} />
            <Boton type="submit" enviando={acc.enviando} ayudaDeshabilitado="Completa un RUC de 13 dígitos, nombre, ciudad y al menos un papel; selecciona el tipo de persona." disabled={!tipos.length || ruc.length !== 13 || !!errRuc || !f.v.nombre.trim() || !f.v.ciudad.trim() || !f.v.tipo_persona || !!errNombre || !!errCiudad}>Crear organización</Boton>
          </form>
        )}</Carga>
      </Seccion>
      <Desplegable titulo="Organizaciones existentes" total={lista.data ? filas.length : undefined}>
        <div className="filtros">
          <Buscador label="Buscar" placeholder="Nombre, RUC o ciudad" value={q} onChange={(e) => { setQ(e.target.value); setPagina(1); }} />
        </div>
        <Carga estado={lista} vacio="No hay organizaciones.">{() => (<>
          <Tabla titulo="Organizaciones" clave="id_organizacion" filas={trozo(filas, pagina)} vacio="Ninguna organización coincide con la búsqueda." columnas={[{ titulo: 'Número', ver: (o) => `#${o.id_organizacion}` }, { titulo: 'RUC', campo: 'ruc' }, { titulo: 'Nombre', campo: 'nombre' }, { titulo: 'Persona', ver: (o) => texto(o.tipo_persona) }, { titulo: 'Ciudad', campo: 'ciudad' }]} />
          <Paginacion pagina={pagina} tamano={POR_PAGINA} total={filas.length} onCambiar={setPagina} />
        </>)}</Carga>
      </Desplegable>
    </Pagina>
  );
}

// Muestra el cambio en lenguaje normal (campo: antes -> despues) en vez de JSON crudo.
function ResumenCambio({ antes, despues }) {
  const plano = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
  const a = plano(antes) || {};
  const d = plano(despues) || {};
  const campos = [...new Set([...Object.keys(a), ...Object.keys(d)])];
  if (campos.length === 0) return <span>-</span>;
  const valor = (v) => (v === null || v === undefined || v === '' ? '-' : typeof v === 'object' ? '(varios datos)' : texto(v));
  return (
    <ul className="cambio-lista">
      {campos.map((c) => (
        <li key={c}>
          <strong>{texto(c)}:</strong>{' '}
          {c in a && c in d && valor(a[c]) !== valor(d[c]) ? `${valor(a[c])} → ${valor(d[c])}` : valor(c in d ? d[c] : a[c])}
        </li>
      ))}
    </ul>
  );
}

const nombreTablaAuditoria = (tabla) => tabla === 'cierre_trazabilidad' ? 'Cierre de trazabilidad' : texto(tabla);

export function Auditoria() {
  const [pagina, setPagina] = useState(1);
  const f = useForm({ tabla: '', clave: '' });
  const [filtro, setFiltro] = useState({ tabla: '', clave: '' });
  const lista = useAsync(() => Admin.auditoria(pagina, 20, filtro.tabla || undefined, filtro.clave || undefined), [pagina, filtro]);
  const tablas = useAsync(Admin.tablasAuditoria, []);
  return (
    <Pagina titulo="Auditoría" ayuda="Cambios registrados por el sistema. Los datos sensibles, como contrasenas, nunca aparecen.">
      <Seccion titulo="Filtros">
        <form className="acciones" onSubmit={(e) => { e.preventDefault(); setPagina(1); setFiltro({ tabla: f.v.tabla.trim(), clave: f.v.clave.trim() }); }}>
          <Carga estado={tablas}>{(nombres) => (
            <SelectorBuscable label="Tipo de registro" placeholder="Busca un tipo de registro"
              opciones={[{ valor: '', texto: 'Todos los tipos' }, ...nombres.map((tabla) => ({ valor: tabla, texto: nombreTablaAuditoria(tabla) }))
                .sort((a, b) => a.texto.localeCompare(b.texto, 'es'))]} {...f.enlazar('tabla')} />
          )}</Carga>
          <Input label="Clave del registro" placeholder="Opcional" {...f.enlazar('clave')} />
          <Boton type="submit" tipo="secundario">Filtrar</Boton>
        </form>
      </Seccion>
      <Seccion titulo="Registros">
        <Carga estado={lista} vacio="No hay registros con ese filtro.">{(d) => (<>
          <Tabla titulo="Auditoría" clave="id_auditoria" filas={d.items} columnas={[
            { titulo: 'Fecha', ver: (x) => fechaHora(x.fecha_hora) }, { titulo: 'Tipo de registro', ver: (x) => nombreTablaAuditoria(x.tabla_afectada) }, { titulo: 'Operación', campo: 'operacion' }, { titulo: 'Registro', campo: 'clave_registro' }, { titulo: 'Usuario', ver: (x) => `#${x.id_usuario}` },
            { titulo: 'Detalle', ver: (x) => <ResumenCambio antes={x.valor_anterior} despues={x.valor_nuevo} /> },
          ]} />
          <Paginacion pagina={d.pagina} tamano={d.tamano} total={d.total} onCambiar={setPagina} />
        </>)}</Carga>
      </Seccion>
    </Pagina>
  );
}
