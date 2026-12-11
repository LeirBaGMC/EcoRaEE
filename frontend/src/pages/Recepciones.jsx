import { useState } from 'react';
import { Admin, Lotes, Recepciones as Api } from '../api/endpoints.js';
import { traerTodo, useAccion, useAsync, useForm } from '../lib/hooks.js';
import { texto } from '../lib/format.js';
import { Alerta, Boton, Carga, Casilla, ErrorApi, Input, Pagina, SelectorBuscable, Seccion } from '../components/ui.jsx';

// Límites de las columnas DECIMAL(10,2) e INT de SQL Server.
const PESO_EDITABLE = /^\d{0,8}(?:[.,]\d{0,2})?$/;
const UNIDADES_EDITABLES = /^\d{0,10}$/;
const MAX_UNIDADES = 2147483647;

export default function Recepciones() {
  const sol = useAsync(async () => {
    const [a, b] = await Promise.all(['PENDIENTE', 'PROGRAMADA'].map((estado) => traerTodo((p, t) => Lotes.listarSolicitudes(p, t, estado))));
    return [...a, ...b].filter((s) => s.modalidad === 'ENTREGA_DIRECTA' || s.fecha_ejecucion).sort((x, y) => String(y.fecha_solicitud).localeCompare(String(x.fecha_solicitud)) || y.id_solicitud - x.id_solicitud);
  }, []);
  const centros = useAsync(Admin.centros, []);
  const f = useForm({ id_solicitud: '', id_centro: '', peso_recibido_kg: '', unidades_recibidas: '', conforme: true });
  const [hecho, setHecho] = useState(null);
  const acc = useAccion(Api.registrar);
  const peso = f.v.peso_recibido_kg.replace(',', '.');
  const unidades = f.v.unidades_recibidas;
  const puedeRegistrar = f.v.id_solicitud && f.v.id_centro
    && PESO_EDITABLE.test(peso) && peso !== '' && Number.isFinite(Number(peso))
    && unidades !== '' && UNIDADES_EDITABLES.test(unidades) && Number(unidades) <= MAX_UNIDADES;
  const enviar = async (e) => {
    e.preventDefault();
    if (!puedeRegistrar || acc.enviando) return;
    setHecho(null);
    const r = await acc.ejecutar({ id_solicitud: Number(f.v.id_solicitud), id_centro: Number(f.v.id_centro), peso_recibido_kg: peso, unidades_recibidas: Number(unidades), conforme: f.v.conforme });
    if (r) { setHecho(r); f.reiniciar(); sol.recargar(); }
  };
  return (
    <Pagina titulo="Recepción en centro" ayuda="Registra lo que llego a tu centro. Cada solicitud se recibe una sola vez.">
      {hecho && <Alerta tipo="exito" titulo="Recepción registrada">Recepción #{hecho.id_recepcion}: {hecho.dispositivos_recibidos} registro(s) trazable(s) recibido(s), {hecho.conforme ? 'conforme' : 'no conforme (se generó una alerta)'}. Un registro a granel puede agrupar varias unidades.</Alerta>}
      <Seccion titulo="Datos de la recepción">
        <Carga estado={sol}>{(lista) => (
          <Carga estado={centros}>{(cs) => (
            <form onSubmit={enviar} noValidate>
              <div className="form-rejilla form-dos-columnas">
                <SelectorBuscable label="Solicitud" placeholder="Elige o busca por código" requerido opciones={lista.map((s) => ({ valor: s.id_solicitud, texto: `${s.codigo_solicitud} · ${texto(s.modalidad)}${s.zona_referencial ? ` · ${s.zona_referencial}` : ''}` }))} {...f.enlazar('id_solicitud')} errorApi={acc.error} ayuda={lista.length ? undefined : 'Aún no hay solicitudes listas para recibir.'} />
                <SelectorBuscable label="Centro que recibe" placeholder="Elige o busca un centro" requerido opciones={cs.map((c) => ({ valor: c.id_centro, texto: `${c.nombre} (${c.codigo_centro})` })).sort((a, b) => a.texto.localeCompare(b.texto, 'es', { numeric: true }))} {...f.enlazar('id_centro')} errorApi={acc.error} />
                <Input label="Peso recibido (kg)" inputMode="decimal" requerido name="peso_recibido_kg" value={f.v.peso_recibido_kg}
                  onChange={({ target }) => { if (PESO_EDITABLE.test(target.value)) f.set('peso_recibido_kg', target.value); }} />
                <Input label="Unidades recibidas" inputMode="numeric" requerido name="unidades_recibidas" value={unidades}
                  onChange={({ target }) => { if (UNIDADES_EDITABLES.test(target.value) && Number(target.value) <= MAX_UNIDADES) f.set('unidades_recibidas', target.value); }} />
              </div>
              <Casilla label="Todo llego conforme" checked={f.v.conforme} onChange={(e) => f.set('conforme', e.target.checked)} />
              <ErrorApi error={acc.error} ayuda={{ 409: 'Esta solicitud ya fue recibida o cambio de estado.' }} />
              <Boton type="submit" enviando={acc.enviando} disabled={!puedeRegistrar}>Registrar recepción</Boton>
            </form>
          )}</Carga>
        )}</Carga>
      </Seccion>
    </Pagina>
  );
}
