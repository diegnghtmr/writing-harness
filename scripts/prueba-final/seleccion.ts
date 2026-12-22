// `--fallidas`: volver a correr solo lo que falló.
//
// Después de una serie completa, repetir tres corridas que fallaron o que el
// agente no terminó obligaba a elegir entre correr la serie entera de nuevo o
// armar a mano un `--agentes` y un `--variantes` que, cruzados, corrían
// también los pares que habían pasado. Esto elige los pares exactos de la
// serie de la raíz, y el ejecutor corre solo esos.

import { celda, type Veredicto } from './resumen.ts';
import { MODOS, type Modo } from './variantes.ts';

export type Par = { agente: string; variante: string; modo?: Modo; celda: string };

/**
 * Los pares de la raíz que vuelven a correr: los que dieron falla o error y,
 * con `conAvisos`, también los que pasaron con aviso. Van en el orden de la
 * matriz, por variante, modo y agente. Los que tocaría repetir pero no se
 * pueden correr, por un agente, una variante o un modo que no está entre los
 * dados, quedan en `fuera`.
 */
export function fallidas(
  veredictos: readonly Veredicto[],
  o: { conAvisos: boolean; agentes: readonly string[]; variantes: readonly string[]; modos?: readonly Modo[] },
): { pares: Par[]; fuera: Par[] } {
  const estados = new Set(o.conAvisos ? ['falla', 'error', 'aviso'] : ['falla', 'error']);
  const posicion = (xs: readonly string[], x: string) => (xs.includes(x) ? xs.indexOf(x) : xs.length);
  const elegidos = veredictos
    .filter((v) => estados.has(v.estado))
    .sort(
      (a, b) =>
        posicion(o.variantes, a.variante) - posicion(o.variantes, b.variante) ||
        posicion(MODOS, a.modo ?? 'archivo') - posicion(MODOS, b.modo ?? 'archivo') ||
        posicion(o.agentes, a.agente) - posicion(o.agentes, b.agente),
    )
    .map((v): Par => ({
      agente: v.agente,
      variante: v.variante,
      ...(v.modo === undefined ? {} : { modo: v.modo }),
      celda: celda(v),
    }));
  const corre = (p: Par) =>
    o.agentes.includes(p.agente) &&
    o.variantes.includes(p.variante) &&
    (o.modos === undefined || o.modos.includes(p.modo ?? 'archivo'));
  return { pares: elegidos.filter(corre), fuera: elegidos.filter((p) => !corre(p)) };
}
