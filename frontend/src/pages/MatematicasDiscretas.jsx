import { useEffect, useRef, useState } from 'react';
import { Pagina, Seccion } from '../components/ui.jsx';
import { destinos, calcularRuta, dibujarCampus } from '../lib/campus.js';
import './MatematicasDiscretas.css';

export default function MatematicasDiscretas() {
  const [origen, setOrigen] = useState('auto');
  const [destino, setDestino] = useState('dep');
  const [algoritmo, setAlgoritmo] = useState('Dijkstra');
  const [velocidad, setVelocidad] = useState(1);
  const [estado, setEstado] = useState('listo');
  const [mensaje, setMensaje] = useState('');
  const lienzo = useRef(null);
  const transcurrido = useRef(0);

  useEffect(() => {
    const ctx = lienzo.current?.getContext('2d');
    const puedeAnimar = estado === 'reproduciendo';
    const ruta = calcularRuta(origen, destino, algoritmo === 'A*');
    const busqueda = ruta.visited.length * 125;
    const recorrido = Math.max(1500, ruta.length * 6);
    let cuadro;
    let anterior;

    function mostrar(tiempo) {
      const explorados = Math.min(ruta.visited.length, Math.floor(tiempo / 125) + 1);
      const avance = Math.min(1, (tiempo - busqueda) / recorrido);
      if (ctx) dibujarCampus(ctx, origen, destino, ruta.visited.slice(0, explorados), ruta, avance);
      const distancia = ruta.length.toLocaleString('es-EC', { maximumFractionDigits: 1 });
      if (avance < 0) setMensaje('Explorando cruces con ' + algoritmo + '…');
      else {
        const fase = avance === 1 ? 'Llegada a ' + destinos[destino] + '.' : 'Camión en recorrido.';
        setMensaje(fase + ' ' + distancia + ' unidades simuladas · ' + explorados + ' nodos explorados.');
      }
      if (avance === 1 && puedeAnimar) setEstado('terminado');
      return avance;
    }

    function animar(ahora) {
      if (anterior !== undefined) transcurrido.current += Math.min(ahora - anterior, 100) * velocidad;
      anterior = ahora;
      if (mostrar(transcurrido.current) < 1) cuadro = requestAnimationFrame(animar);
    }

    if (estado === 'listo') {
      if (ctx) dibujarCampus(ctx, origen, destino, [], ruta, -1);
      setMensaje('Ruta de ' + destinos[origen] + ' a ' + destinos[destino] + ' lista para calcular.');
    } else if (puedeAnimar) cuadro = requestAnimationFrame(animar);
    else mostrar(transcurrido.current);
    return () => cancelAnimationFrame(cuadro);
  }, [origen, destino, algoritmo, estado, velocidad]);

  function reiniciar() {
    transcurrido.current = 0;
    setEstado('listo');
  }

  function cambiarOrigen(evento) {
    const siguiente = evento.target.value;
    setOrigen(siguiente);
    if (siguiente === destino) setDestino(origen);
    reiniciar();
  }

  return (
    <Pagina titulo="Matemáticas Discretas" ayuda="Simula la ruta más corta de un camión de reciclaje en el campus de la UIDE.">
      <Seccion titulo="Ruta del camión de reciclaje">
        <div className="campus-controles">
          <label className="campo">Origen
            <select value={origen} onChange={cambiarOrigen}>
              {Object.entries(destinos).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
            </select>
          </label>
          <label className="campo">Destino
            <select value={destino} onChange={(e) => { setDestino(e.target.value); reiniciar(); }}>
              {Object.entries(destinos).filter(([id]) => id !== origen).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
            </select>
          </label>
          <label className="campo">Algoritmo
            <select value={algoritmo} onChange={(e) => { setAlgoritmo(e.target.value); reiniciar(); }}>
              <option>Dijkstra</option><option>A*</option>
            </select>
          </label>
          <label className="campo">Velocidad
            <select value={velocidad} onChange={(e) => setVelocidad(Number(e.target.value))}>
              <option value={0.5}>0,5×</option><option value={1}>Normal</option><option value={2}>2×</option>
            </select>
          </label>
        </div>
        <div className="campus-acciones">
          <button type="button" className="btn btn-pri" disabled={estado === 'reproduciendo' || estado === 'pausado'} onClick={() => {
            transcurrido.current = 0;
            setEstado('reproduciendo');
          }}>Reproducir ruta</button>
          <button type="button" className="btn btn-sec" disabled={estado === 'listo' || estado === 'terminado'} onClick={() => setEstado(estado === 'pausado' ? 'reproduciendo' : 'pausado')}>
            {estado === 'pausado' ? 'Continuar' : 'Pausar'}
          </button>
          <button type="button" className="btn btn-sec" onClick={reiniciar}>Reiniciar</button>
        </div>
        <canvas ref={lienzo} className="campus-mapa" width={920} height={575} role="img" aria-label="Plano esquemático de Automotriz, Gastronomía, Medicina, Edificio de Aulas y Deportes" />
        <ul className="campus-leyenda">
          <li><i className="campus-cruce" />Cruce explorado</li>
          <li><i className="campus-ruta" />Ruta calculada</li>
          <li><i className="campus-camion" />Camión</li>
        </ul>
        <p role="status">{mensaje}</p>
        <p>Dijkstra prioriza la distancia acumulada. A* suma una estimación en línea recta hasta el destino.</p>
        <p>Plano esquemático con vías de doble sentido y distancias simuladas.</p>
      </Seccion>
    </Pagina>
  );
}

