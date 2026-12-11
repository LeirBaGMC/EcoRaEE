import { useEffect, useRef, useState } from 'react';
import { FileText } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { Evidencias as Api } from '../api/endpoints.js';
import { useAccion, useAsync, useDebounce, useForm } from '../lib/hooks.js';
import { fechaHora, texto } from '../lib/format.js';
import { R_, tiene } from '../lib/permisos.js';
import * as V from '../lib/validar.js';
import { Alerta, Boton, ErrorApi, Input, Pagina, Select, Seccion, Tabla } from '../components/ui.jsx';

export const TIPOS_EVIDENCIA = ['FOTO_REGISTRO', 'ACTA_RECEPCION', 'INFORME_EVALUACION', 'GUIA_TRASLADO', 'CERTIFICADO_TRATAMIENTO', 'ACTA_ENTREGA'];
const PROPOSITOS = [['AUDITORIA', 'Auditoría'], ['VERIFICACION_CIERRE', 'Verificación de cierre'], ['EVALUACION', 'Evaluación']].map(([valor, t]) => ({ valor, texto: t }));
const MAX_MB = 10;

// destino: objeto con EXACTAMENTE una entidad, p. ej. {id_movimiento: 5}
export function SubirEvidencia({ destino, tipos = TIPOS_EVIDENCIA, tipoInicial, alSubir }) {
  const archivoRef = useRef(null);
  const f = useForm({ tipo_evidencia: tipoInicial || tipos[0], descripcion: '' });
  const [progreso, setProgreso] = useState(null);
  const [errorLocal, setErrorLocal] = useState('');
  const acc = useAccion(async (fd) => { setProgreso(0); try { return await Api.subir(fd, setProgreso); } finally { setProgreso(null); } });

  const errDesc = V.textoLibre(f.v.descripcion, { maximo: 255, opcional: true });
  const enviar = async (e) => {
    e.preventDefault();
    const arch = archivoRef.current?.files?.[0];
    if (!arch) { setErrorLocal('Elige un archivo PDF, JPG o PNG.'); return; }
    if (arch.size > MAX_MB * 1024 * 1024) { setErrorLocal(`El archivo pesa mas de ${MAX_MB} MB.`); return; }
    if (errDesc) return;
    setErrorLocal('');
    const fd = new FormData();
    fd.append('tipo_evidencia', f.v.tipo_evidencia);
    if (V.limpiar(f.v.descripcion)) fd.append('descripcion', V.limpiar(f.v.descripcion));
    Object.entries(destino).forEach(([k, v]) => fd.append(k, String(v)));
    fd.append('archivo', arch);
    const r = await acc.ejecutar(fd);
    if (r) { if (archivoRef.current) archivoRef.current.value = ''; f.set('descripcion', ''); if (alSubir) alSubir(r); }
  };
  return (
    <form onSubmit={enviar} noValidate>
      <div className="form-rejilla">
        <Select label="Tipo de evidencia" requerido vacio="Selecciona..." opciones={tipos.map((t) => ({ valor: t, texto: texto(t) }))} {...f.enlazar('tipo_evidencia')} errorApi={acc.error} />
        <div className="campo">
          <label htmlFor="archivo-ev">Archivo (PDF, JPG o PNG, hasta {MAX_MB} MB) *</label>
          <input id="archivo-ev" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" ref={archivoRef} aria-invalid={errorLocal ? true : undefined} aria-describedby={errorLocal ? 'archivo-ev-er' : undefined} />
          {errorLocal && <small id="archivo-ev-er" className="msg-error">{errorLocal}</small>}
        </div>
        <Input label="Descripción (opcional)" maxLength={255} error={errDesc} {...f.enlazar('descripcion')} errorApi={acc.error} />
      </div>
      {progreso !== null && <p><label htmlFor="prog-ev">Subiendo {progreso}%</label> <progress id="prog-ev" className="progreso" value={progreso} max="100" /></p>}
      <ErrorApi error={acc.error} ayuda={{ 422: 'Revisa que el archivo sea realmente PDF, JPG o PNG y que el tipo corresponda a lo que respalda.', 0: 'La carga no termino: reintenta.' }} />
      {acc.ok && !acc.error && <Alerta tipo="exito">Evidencia #{acc.ok.id_evidencia} guardada ({texto(acc.ok.tipo_evidencia)}).</Alerta>}
      <Boton type="submit" enviando={acc.enviando} disabled={!!errDesc}>Subir evidencia</Boton>
    </form>
  );
}

export function ListaEvidencias({ destino, propositoInicial = 'AUDITORIA', refresco }) {
  const [proposito, setProposito] = useState(propositoInicial);
  const [filas, setFilas] = useState(null);
  const [vista, setVista] = useState(null);
  const espera = useRef(null);
  const listar = useAccion(async () => { const r = await Api.listar(proposito, destino); setFilas(r); return r; });
  useEffect(() => () => clearTimeout(espera.current), []);
  const mostrar = (id) => {
    clearTimeout(espera.current);
    setVista(id);
  };
  return (
    <div>
      <div className="acciones">
        <Select label="Propósito de la consulta" value={proposito} disabled={listar.enviando} onChange={(e) => { mostrar(null); setFilas(null); setProposito(e.target.value); }} vacio="Selecciona..." opciones={PROPOSITOS} />
        <Boton tipo="secundario" enviando={listar.enviando} onClick={() => listar.ejecutar()} data-refresco={refresco}>Consultar evidencias</Boton>
      </div>
      <ErrorApi error={listar.error} ayuda={{ 403: 'Tu rol o el propósito elegido no permiten ver evidencias.' }} />
      {filas && <Tabla titulo="Evidencias" clave="id_evidencia" filas={filas} vacio="No hay evidencias para este registro." columnas={[
        { titulo: 'Número', ver: (f) => `#${f.id_evidencia}` },
        { titulo: 'Tipo', ver: (f) => texto(f.tipo_evidencia) },
        { titulo: 'Descripción', ver: (f) => f.descripcion || '-' },
        { titulo: 'Fecha', ver: (f) => fechaHora(f.fecha_carga) },
        { titulo: 'Archivo', ver: (f) => <button type="button" className="btn btn-sec btn-chico" aria-label={`Vista previa de la evidencia ${f.id_evidencia}`}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') espera.current = setTimeout(() => mostrar(f.id_evidencia), 300);
          }}
          onPointerLeave={() => clearTimeout(espera.current)}
          onClick={() => mostrar(f.id_evidencia)}><FileText size={16} aria-hidden="true" /> Vista previa</button> },
      ]} />}
      {vista !== null && <VistaEvidencia key={`${proposito}:${vista}`} id={vista} proposito={proposito} cerrar={() => mostrar(null)} />}
    </div>
  );
}

function VistaEvidencia({ id, proposito, cerrar }) {
  const [archivo, setArchivo] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let vigente = true;
    let url;
    Api.archivo(id, proposito).then((blob) => {
      if (!vigente) return;
      const tipo = blob.type.toLowerCase();
      if (!['image/jpeg', 'image/png', 'application/pdf'].includes(tipo)) {
        setError(new Error('Este archivo no tiene vista previa.'));
        return;
      }
      url = URL.createObjectURL(blob);
      setArchivo({ url, tipo });
    }).catch((e) => { if (vigente) setError(e); });
    return () => {
      vigente = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, proposito]);
  return (
    <section className="evidencia-vista" aria-label={`Vista previa de la evidencia ${id}`}
      onKeyDown={(e) => { if (e.key === 'Escape') cerrar(); }}>
      <header><strong>Evidencia #{id}</strong><Boton tipo="secundario" onClick={cerrar}>Cerrar</Boton></header>
      {error && <ErrorApi error={error} />}
      {!archivo && !error && <p role="status">Cargando vista previa…</p>}
      {archivo?.tipo.startsWith('image/') && <img src={archivo.url} alt={`Evidencia ${id}`} />}
      {archivo?.tipo === 'application/pdf' && <iframe src={archivo.url} title={`PDF de la evidencia ${id}`} />}
      {archivo && <a href={archivo.url} download={`evidencia-${id}.${{ 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' }[archivo.tipo]}`}>Descargar archivo</a>}
    </section>
  );
}

const DESTINOS = [
  { valor: 'id_recepcion', texto: 'Recepción', campos: [['id_recepcion', 'Número de recepción']] },
  { valor: 'id_movimiento', texto: 'Movimiento', campos: [['id_movimiento', 'Número de movimiento']] },
  { valor: 'id_cierre', texto: 'Cierre de trazabilidad', campos: [['id_cierre', 'Número de cierre']] },
  { valor: 'evaluacion', texto: 'Evaluación técnica', campos: [['id_dispositivo_evaluacion', 'Número de dispositivo'], ['nro_evaluacion', 'Número de evaluación']] },
];

const MAX_NUMERO_REGISTRO = 2147483647; // INT de SQL Server
const numeroValido = (valor) => /^\d+$/.test(valor) && Number(valor) > 0 && Number(valor) <= MAX_NUMERO_REGISTRO;

function SelectorRegistro({ tipo, valor, alElegir }) {
  const [textoBusqueda, escribir] = useState('');
  const [busqueda, buscar] = useState('');
  const [pagina, cambiarPagina] = useState(1);
  // Busca sola 400 ms después de la última tecla: no se hace una consulta a la API por cada letra.
  const textoEstable = useDebounce(textoBusqueda, 400);
  useEffect(() => { cambiarPagina(1); buscar(textoEstable.trim()); }, [textoEstable]);
  const consulta = useAsync(() => Api.registros(tipo, busqueda, pagina), [tipo, busqueda, pagina]);
  const filas = consulta.cargando ? [] : consulta.data?.items || [];
  const clave = ({ id, numero }) => numero ? `${id}:${numero}` : String(id);
  return <div className="evidencia-registros">
    <form className="evidencia-busqueda" onSubmit={(e) => { e.preventDefault(); cambiarPagina(1); buscar(textoBusqueda.trim()); }}>
      <Input label="Buscar registros" placeholder="Centro, dispositivo o código" maxLength={80}
        value={textoBusqueda} onChange={(e) => escribir(e.target.value)} />
      <Boton tipo="secundario" type="submit">Buscar</Boton>
    </form>
    <ErrorApi error={consulta.error} />
    {consulta.error && <Boton tipo="secundario" onClick={consulta.recargar}>Reintentar</Boton>}
    {consulta.cargando && <p role="status">Cargando registros…</p>}
    {filas.length > 0 && <fieldset className="evidencia-resultados">
      <legend>Selecciona un registro</legend>
      {filas.map((fila) => (
        <label className="evidencia-opcion" key={clave(fila)}>
          <input type="radio" name="registro-evidencia" value={clave(fila)} checked={valor === clave(fila)}
            onChange={(e) => alElegir(e.target.value)} />
          <span><strong>{fila.contexto || fila.codigo}</strong>
            <small>{fila.contexto ? fila.codigo : ''}{fila.fecha ? ` · ${fila.fecha.split('-').reverse().join('/')}` : ''}</small>
          </span>
        </label>
      ))}
    </fieldset>}
    {valor && !filas.some((fila) => clave(fila) === valor) && <p role="status">Hay un registro seleccionado fuera de esta lista.</p>}
    {!consulta.cargando && !consulta.error && filas.length === 0 && <p>No hay registros para esta búsqueda.</p>}
    <div className="evidencia-busqueda">
      {pagina > 1 && <Boton tipo="secundario" onClick={() => cambiarPagina(pagina - 1)}>Anterior</Boton>}
      {!consulta.cargando && consulta.data?.hay_mas && <Boton tipo="secundario" onClick={() => cambiarPagina(pagina + 1)}>Siguiente</Boton>}
    </div>
  </div>;
}

export default function Evidencias({ query = {} }) {
  const { usuario } = useAuth();
  const f = useForm({ destino: query.destino || 'id_movimiento', a: query.id || '', b: '' });
  const d = DESTINOS.find((x) => x.valor === f.v.destino);
  const campos = d?.campos || [];
  const destino = {};
  campos.forEach(([clave], i) => {
    const valor = i === 0 ? f.v.a : f.v.b;
    if (numeroValido(valor)) destino[clave] = Number(valor);
  });
  const completo = campos.length > 0 && Object.keys(destino).length === campos.length;
  const [version, setVersion] = useState(0);
  return (
    <Pagina titulo="Evidencias" ayuda="Cada evidencia respalda exactamente un registro. Primero elige cual.">
      {tiene(usuario, R_.A) && <Alerta tipo="info">Como administrador puedes consultar documentos de cualquier organización. Elige el tipo y selecciona el registro por su código.</Alerta>}
      <Seccion titulo="Registro a respaldar o consultar">
        <div className="form-rejilla">
          <Select label="Tipo de registro" requerido vacio="Selecciona..." opciones={DESTINOS.map((x) => ({ valor: x.valor, texto: x.texto }))} value={f.v.destino} onChange={(e) => f.setV({ destino: e.target.value, a: '', b: '' })} />
        </div>
          {d && <SelectorRegistro key={d.valor} tipo={d.valor}
            valor={completo ? (d.valor === 'evaluacion' ? `${f.v.a}:${f.v.b}` : String(f.v.a)) : ''}
            alElegir={(valor) => {
              const [a, b = ''] = valor.split(':');
              f.setV({ destino: d.valor, a, b });
            }} />}
      </Seccion>
      {!completo && (
        <Alerta tipo="info">{d ? 'Selecciona un registro para subir o consultar evidencias.' : 'Elige el tipo de registro.'}</Alerta>
      )}
      {completo && tiene(usuario, R_.O, R_.T, R_.C, R_.R) && (
        <Seccion titulo="Subir evidencia"><SubirEvidencia key={JSON.stringify(destino)} destino={destino} alSubir={() => setVersion((x) => x + 1)} /></Seccion>
      )}
      {completo && tiene(usuario, R_.T, R_.C, R_.A) && (
        <Seccion titulo="Consultar evidencias"><ListaEvidencias key={`${JSON.stringify(destino)}-${version}`} destino={destino} refresco={version} /></Seccion>
      )}
    </Pagina>
  );
}
