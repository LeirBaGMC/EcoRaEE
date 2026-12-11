import { Catalogos } from '../api/endpoints.js';
import { sesion } from '../api/client.js';
import { useAsync } from './hooks.js';

// El catálogo de administrador incluye los roles. Cada sesión carga su propia versión.
let cache = null;
export function catalogos() {
  const token = sesion.token();
  if (cache && cache.token === token) return cache.promesa;
  const entrada = { token, promesa: Catalogos.todos().catch((error) => {
    if (cache === entrada) cache = null;
    throw error;
  }) };
  cache = entrada;
  return entrada.promesa;
}
export const useCatalogos = () => useAsync(catalogos, [sesion.token()]);
