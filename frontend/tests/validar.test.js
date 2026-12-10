import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const raiz = fileURLToPath(new URL('../', import.meta.url));
const carpeta = await mkdtemp(`${raiz}node_modules/.validar-`);
await build({ stdin: { contents: `export * from './src/lib/validar.js'; export { debounce } from './src/lib/hooks.js';
 export { filtrarZonas, opcionesZona, valorZona, zonaValida } from './src/components/ZonaQuito.jsx';`, resolveDir: raiz },
 bundle: true, format: 'esm', platform: 'node', jsx: 'automatic', external: ['react', 'react/jsx-runtime', 'lucide-react'], outfile: `${carpeta}/m.mjs` });
const V = await import(pathToFileURL(`${carpeta}/m.mjs`));
test.after(async () => rm(carpeta, { recursive: true, force: true }));

test('acepta texto real y rechaza texto escrito al azar', () => {
  for (const bueno of ['Fundación ReCircuito', 'Av. Amazonas y Naciones Unidas', 'Laptop con pantalla rota', 'Schneider Electric', 'Aula de informática 3'])
    assert.equal(V.textoLibre(bueno), null, bueno);
  for (const malo of ['asdddddddddddddddddddd', 'aaa', 'sdfghjk', 'asdasdasd', 'qwrtzpl casa', 'jajajaja', '<script>'])
    assert.ok(V.textoLibre(malo), malo);
  assert.ok(V.textoLibre('ab'));
  assert.equal(V.textoLibre('   ', { opcional: true }), null);
  assert.equal(V.siEscrito('', V.textoLibre), null);
});

test('formatos de código, usuario, correo, ciudad y serie', () => {
  assert.equal(V.codigo('pf-rec'), null);
  assert.ok(V.codigo('PF REC'));
  assert.equal(V.nombreUsuario('pf.generador'), null);
  assert.ok(V.nombreUsuario('pf generador'));
  assert.equal(V.correo('ana@dominio.com'), null);
  assert.ok(V.correo('ana@dominio'));
  assert.equal(V.nombreLugar('San Antonio de Pichincha'), null);
  assert.ok(V.nombreLugar('Quito 2'));
  assert.ok(V.numeroSerie('AB 12'));
});

test('el buscador de zonas solo ofrece sectores del catálogo', () => {
  const opciones = V.opcionesZona({ 'Quito Norte': ['Iñaquito', 'Kennedy', 'Mariscal Sucre'], 'Quito Sur': ['Solanda'] });
  assert.deepEqual(V.filtrarZonas(opciones, 'inaq').map((o) => o.valor), ['Iñaquito (Quito Norte)']);
  assert.deepEqual(V.filtrarZonas(opciones, 'carolina').map((o) => o.parroquia), ['Iñaquito']);
  for (const consulta of ['Floresta', 'la floresta']) {
    assert.deepEqual(V.filtrarZonas(opciones, consulta), [{
      barrio: 'La Floresta', parroquia: 'Mariscal Sucre', zona: 'Quito Norte', valor: 'Mariscal Sucre (Quito Norte)',
    }]);
  }
  assert.deepEqual(V.filtrarZonas(opciones, 'asdddd'), []);
  assert.equal(V.valorZona('Solanda (Quito Sur)', '  Av. Ajaví  '), 'Solanda (Quito Sur) · Av. Ajaví');
  assert.equal(V.zonaValida('', ''), false);
  assert.equal(V.zonaValida('Solanda (Quito Sur)', 'asdddd'), false);
  assert.equal(V.zonaValida('Solanda (Quito Sur)', ''), true);
});

test('referencia conserva direcciones y filtra símbolos y secuencias numéricas largas', () => {
  assert.equal(V.filtrarReferencia('Calle 12 de Octubre #N24-36'), 'Calle 12 de Octubre #N24-36');
  assert.equal(V.filtrarReferencia('Av. Colón (entrada / norte)'), 'Av. Colón (entrada / norte)');
  assert.equal(V.filtrarReferencia('"1=1"'), '11');
  const soloNumeros = V.filtrarReferencia('2'.repeat(60));
  assert.equal(soloNumeros, '22222222');
  assert.equal(V.zonaValida('Solanda (Quito Sur)', soloNumeros), false);
});

test('debounce ejecuta una sola vez al terminar de escribir', async () => {
  const llamadas = [];
  const f = V.debounce((x) => llamadas.push(x), 30);
  f('a'); f('as'); f('asd');
  await new Promise((r) => setTimeout(r, 60));
  assert.deepEqual(llamadas, ['asd']);
});
