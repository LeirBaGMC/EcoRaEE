import { useAuth } from '../auth/AuthContext.jsx';
import CampoClave from '../components/CampoClave.jsx';
import { Boton, ErrorApi, Input, Pagina, Seccion } from '../components/ui.jsx';
import { useAccion, useForm } from '../lib/hooks.js';
import { claveValida } from '../lib/validar.js';

export default function CambioClaveTemporal() {
  const { cambiarClaveTemporal, salir } = useAuth();
  const f = useForm({ contrasena: '', confirmacion: '' });
  const guardar = useAccion(cambiarClaveTemporal);
  const coincide = f.v.contrasena === f.v.confirmacion;
  const listo = claveValida(f.v.contrasena) && coincide;
  return (
    <main className="contenido">
      <Pagina titulo="Elige tu nueva contraseña" ayuda="Cámbiala para entrar a EcoRAEE.">
        <Seccion titulo="Nueva contraseña">
          <form onSubmit={(e) => { e.preventDefault(); if (listo) guardar.ejecutar(f.v.contrasena); }} noValidate>
            <div className="form-rejilla form-dos-columnas">
              <CampoClave label="Contraseña nueva" {...f.enlazar('contrasena')} />
              <Input label="Confirma la contraseña" type="password" autoComplete="new-password" requerido
                error={f.v.confirmacion && !coincide ? 'Las contraseñas deben coincidir.' : undefined}
                {...f.enlazar('confirmacion')} />
            </div>
            <ErrorApi error={guardar.error} />
            <div className="acciones">
              <Boton type="submit" disabled={!listo} enviando={guardar.enviando}>Guardar y continuar</Boton>
              <Boton tipo="secundario" disabled={guardar.enviando} onClick={() => salir()}>Cerrar sesión</Boton>
            </div>
          </form>
        </Seccion>
      </Pagina>
    </main>
  );
}
