import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Auth } from '../api/endpoints.js';
import { onSesionVencida, sesion } from '../api/client.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(!!sesion.token());
  const [aviso, setAviso] = useState(null);

  const salir = useCallback((mensaje) => {
    sesion.borrar();
    setUsuario(null);
    setCargando(false);
    setAviso(mensaje || null);
    window.location.hash = mensaje ? '/login' : '/';
  }, []);

  useEffect(() => {
    onSesionVencida(() => salir('Vuelve a iniciar sesión para continuar.'));
    if (!sesion.token()) return;
    Auth.yo().then(setUsuario).catch((e) => {
      if (e.status !== 401) setAviso('Vuelve a iniciar sesión para continuar.');
      sesion.borrar();
    }).finally(() => setCargando(false));
  }, [salir]);

  const entrar = useCallback(async (nombre, clave) => {
    const { access_token: token } = await Auth.login(nombre, clave);
    sesion.guardar(token);
    try {
      setUsuario(await Auth.yo());
    } catch (e) {
      sesion.borrar();
      throw e;
    }
    setAviso(null);
  }, []);

  const cambiarClaveTemporal = useCallback(async (clave) => {
    const { access_token: token } = await Auth.cambiarClaveTemporal(clave);
    sesion.guardar(token);
    setUsuario(await Auth.yo());
  }, []);
  const valor = useMemo(() => ({ usuario, cargando, aviso, entrar, salir, cambiarClaveTemporal }), [usuario, cargando, aviso, entrar, salir, cambiarClaveTemporal]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
