// El reparto de la batería de pedidos típicos por categoría y por tono, en tabla.
//
//   npm run sesgo
//
// Imprime lo mismo que `evals/sesgo.test.ts` deja como diagnóstico: por cada
// categoría y por cada tono (más los pedidos «fuera de catálogo»), cuántos
// pedidos le tocan, qué parte de la batería son y cuáles. Lee `evals/pedidos.ts`,
// que es la única lista. Si el gate y esto leyeran listas distintas, cada uno
// daría una cifra y ninguna sería la de la batería.
//
// No decide nada y no sale con error: mirar el reparto es diagnóstico (R81).

import { CATEGORIA_IDS } from '../src/categorias.ts';
import { RUTA_IDS } from '../src/enrutamiento.ts';
import { FUERA_DE_CATALOGO, PEDIDOS, TONO_POR_DECIDIR, reparto, repartoPorCategoria } from '../evals/pedidos.ts';

const total = PEDIDOS.length;

function imprimirTabla(
  encabezado: string,
  filas: { nombre: string; cuenta: number; porcentaje: number; pedidos: string[] }[],
): void {
  const anchoNombre = Math.max(encabezado.length, ...filas.map((f) => f.nombre.length));
  const anchoCuenta = Math.max('pedidos'.length, `${total}/${total}`.length);
  const anchoPorcentaje = '100 %'.length;
  const sangria = ' '.repeat(anchoNombre + 2 + anchoCuenta + 2 + anchoPorcentaje + 2);

  console.log(`${encabezado.padEnd(anchoNombre)}  ${'pedidos'.padEnd(anchoCuenta)}  ${'%'.padStart(anchoPorcentaje)}  cuáles`);
  for (const f of filas) {
    const [primero = '', ...resto] = f.pedidos;
    const cuenta = `${f.cuenta}/${total}`.padEnd(anchoCuenta);
    const porcentaje = `${f.porcentaje} %`.padStart(anchoPorcentaje);
    console.log(`${f.nombre.padEnd(anchoNombre)}  ${cuenta}  ${porcentaje}  ${primero}`.trimEnd());
    for (const p of resto) console.log(`${sangria}${p}`);
  }
}

const porCategoria = repartoPorCategoria();
imprimirTabla(
  'categoría',
  porCategoria.map((f) => ({ nombre: f.categoria, cuenta: f.cuenta, porcentaje: f.porcentaje, pedidos: f.pedidos })),
);

console.log('');

const porTono = reparto();
imprimirTabla(
  'tono',
  porTono.map((f) => ({ nombre: f.tono, cuenta: f.cuenta, porcentaje: f.porcentaje, pedidos: f.pedidos })),
);

const categoriasAlcanzadas = porCategoria.filter((f) => f.categoria !== FUERA_DE_CATALOGO && f.cuenta > 0).length;
const tonosAlcanzados = porTono.filter(
  (f) => f.tono !== FUERA_DE_CATALOGO && f.tono !== TONO_POR_DECIDIR && f.cuenta > 0,
).length;
const porDecidir = porTono.find((f) => f.tono === TONO_POR_DECIDIR)?.cuenta ?? 0;
const fuera = porTono.find((f) => f.tono === FUERA_DE_CATALOGO)?.cuenta ?? 0;

console.log(
  `\n${total} pedidos. ${categoriasAlcanzadas} de las ${CATEGORIA_IDS.length} categorías y ${tonosAlcanzados} de los ${RUTA_IDS.length} tonos reciben alguno; ${porDecidir} con tono por decidir y ${fuera} fuera de catálogo.`,
);
