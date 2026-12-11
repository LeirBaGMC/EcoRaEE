import { claveValida, requisitosClave } from '../lib/validar.js';
import { Input } from './ui.jsx';

export default function CampoClave({ value, ...props }) {
  const requisitos = requisitosClave(value);
  return <Input type="password" autoComplete="new-password" maxLength={128} requerido value={value}
    error={requisitos.every(([, cumple]) => cumple) && !claveValida(value) ? 'Usa una contraseña más corta.' : undefined}
    ayuda={<span className="requisitos-clave" role="list">{requisitos.map(([regla, cumple]) => (
      <span key={regla} role="listitem" className={cumple ? 'requisito-cumplido' : undefined}>
        <span aria-hidden="true">{cumple ? '✓' : '○'}</span><span className="solo-lector">{cumple ? 'Cumple: ' : 'Pendiente: '}</span> {regla}
      </span>
    ))}</span>} {...props} />;
}
