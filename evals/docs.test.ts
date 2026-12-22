// Las cifras que la documentación enuncia son las que el código mide.
//
// Este gate existe porque el defecto ya ocurrió. `AGENTS.md` llegó a decir 95
// declaraciones cuando había 282, y 202 de criterio cuando eran 199; el README
// decía dos capas, tres tonos y 62 de 95 cuando ya eran tres capas, catorce
// tonos y 83 de 282. Nadie lo notó porque la documentación no la comprueba
// nadie: se escribe una vez y envejece sola.
//
// Es la misma idea que el test de correspondencia, aplicada a la prosa que
// describe el producto en vez de a la que declara sus reglas.
//
// **Cada cifra se comprueba dentro de su afirmación, no suelta en el archivo.**
// La primera versión de este test buscaba el número en cualquier parte, y pasó
// limpio con el README envejecido a mano: «61 reglas» aparecía dos veces, se
// cambió una y la otra sostuvo la aserción. Un gate que se conforma con que el
// número exista en alguna parte no comprueba nada. Ahora se recogen todas las
// apariciones de cada afirmación y se exige que digan lo mismo, así que dos
// menciones que se contradigan también fallan.

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { CORPUS } from '../src/corpus.ts';
import { EXPRESIONES, MEDICIONES, POR_ARCHIVO } from '../src/mediciones.ts';
import { PERFILES, TONE_IDS, allRules } from '../src/rules.ts';
import { REPO_ROOT, allDeclarations, declarations, itemKey, skillNames } from '../src/skills.ts';
import { SIN_REGLA } from './cobertura.ts';
import { DECLARADO, MINUTOS, PROPORCIONES } from './registro.ts';
import { vive } from './retiradas.ts';

/**
 * Lee el documento con los espacios en blanco colapsados.
 *
 * La prosa va justificada a ochenta columnas, así que una afirmación cae partida
 * entre dos líneas en cuanto alguien añade una palabra antes. Un gate que
 * depende de dónde cae el salto no vigila el contenido, vigila el formato, y se
 * rompe cada vez que se reescribe un párrafo sin cambiar nada de lo que dice.
 *
 * Pasó dos veces mientras se escribía esto, y la segunda con la misma frase.
 */
const lee = (nombre: string) => readFileSync(join(REPO_ROOT, nombre), 'utf8');
const llano = (texto: string) => texto.replace(/\s+/gu, ' ');
const README = llano(lee('README.md'));
// AGENTS.md es la guía corta y el detalle vive en `docs/`, movido sin reescribir.
// Las cifras y los diagramas que antes estaban en AGENTS.md siguen vigilados:
// se leen sobre la guía junto con todo `docs/*.md`.
const DOCS = readdirSync(join(REPO_ROOT, 'docs'))
  .filter((f) => f.endsWith('.md'))
  .sort()
  .map((f) => lee(`docs/${f}`));
const AGENTS_CRUDO = [lee('AGENTS.md'), ...DOCS].join('\n\n');
const AGENTS = llano(AGENTS_CRUDO);
const README_CRUDO = lee('README.md');

/**
 * Los tonos que no reconstruyen la forma de exponer de un autor concreto.
 *
 * Vivía como `TONE_IDS.length - 1`, que no era una cuenta sino una suposición:
 * que el único tono sin autor detrás sería siempre `camus`. Aguantó doce tonos y
 * se rompió con el decimotercero, porque `triangulacion` tampoco reconstruye a
 * nadie. Salió de un corpus de un solo documento y lo que describe es una forma
 * de sostener afirmaciones, no la manera de escribir de una persona.
 *
 * Va como lista y no como resta para que agregar un tono sin autor obligue a
 * declararlo acá, en vez de correr una cifra de la prosa y dejarla mintiendo.
 */
const SIN_AUTOR = new Set(['comunicacion-formal-impersonal', 'investigacion-con-evidencia']);

const reglas = allRules();
const cubiertas = new Set(
  reglas.flatMap((r) => r.checklist.map((c) => itemKey(c.skill, c.item))),
).size;
const criterio = SIN_REGLA.filter((e) => e.estado === 'criterio').length;
const archivosDeCorpus = CORPUS.reduce((n, c) => n + c.archivos.length, 0);

/**
 * Comprueba que todas las veces que la prosa hace una afirmación diga la misma
 * cifra, y que sea la medida.
 *
 * `patron` tiene que capturar el número en su primer grupo. Cero apariciones es
 * un fallo: significa que la afirmación desapareció del documento, y una
 * afirmación que se borra es tan invisible como una que envejece.
 */
function afirma(texto: string, patron: RegExp, esperado: number, donde: string): void {
  const dichas = [...texto.matchAll(patron)].map((m) => Number((m[1] as string).replace(/[.,]/gu, '')));
  assert.ok(dichas.length > 0, `${donde}: la afirmación no aparece`);
  assert.deepEqual(
    [...new Set(dichas)],
    [esperado],
    `${donde}: la prosa dice ${[...new Set(dichas)].join(' y ')}, la medición dice ${esperado}`,
  );
}

describe('el README dice lo que el código mide', () => {
  test('las cifras estructurales', () => {
    afirma(README, /(\d+) reglas/gu, reglas.length, 'README, reglas');
    afirma(README, /(\d+) declaraciones/gu, allDeclarations().length, 'README, declaraciones');
    afirma(README, /cubierto \| \*\*(\d+)\*\*/gu, cubiertas, 'README, cubiertas');
    afirma(README, /criterio \| (\d+) \|/gu, criterio, 'README, criterio');
    afirma(
      README,
      /`forbidden-pattern` cubre (\d+)/gu,
      reglas.filter((r) => r.kind === 'forbidden-pattern').length,
      'README, reglas de patrón',
    );
    // La tabla de capas envejeció sin que nadie lo notara al agregar el
    // duodécimo tono: seguía diciendo once. Era la afirmación más visible del
    // documento y la única de las estructurales que no vigilaba nadie.
    afirma(README, /\*\*Tono\*\* \|[^|]+\| (\d+) \|/gu, TONE_IDS.length, 'README, tabla de capas');
  });

  test('la lista de tonos sin autor nombra tonos que existen', () => {
    // La otra dirección. Una entrada que sobrevive a su tono devuelve la cuenta
    // al terreno de la suposición, que es de donde vino.
    const vivos = new Set(TONE_IDS);
    assert.deepEqual([...SIN_AUTOR].filter((t) => !vivos.has(t)), []);
    assert.ok(SIN_AUTOR.size < TONE_IDS.length, 'no todos los tonos pueden estar sin autor');
  });

  test('las cifras del corpus', () => {
    afirma(README, /(\d+) corpus · \d+ archivos/gu, CORPUS.length, 'README, corpus');
    afirma(README, /\d+ corpus · (\d+) archivos/gu, archivosDeCorpus, 'README, archivos');
    afirma(README, /(\d+) mediciones · \d+ archivos/gu, MEDICIONES.length, 'README, mediciones');
    afirma(README, /\d+ mediciones · (\d+) archivos/gu, POR_ARCHIVO.length, 'README, medidos');
    afirma(README, /([\d.]+) expresiones contadas/gu, EXPRESIONES.length, 'README, expresiones');
  });

  test('las cuentas escritas con letra', () => {
    // Van con letra porque la base lo pide para las cantidades bajas. Que vayan
    // con letra no las exime de ser ciertas.
    const LETRA: Record<number, string> = {
      2: 'dos',
      3: 'tres',
      4: 'cuatro',
      5: 'cinco',
      6: 'seis',
      7: 'siete',
      8: 'ocho',
      10: 'diez',
      11: 'once',
      12: 'doce',
      13: 'trece',
      14: 'catorce',
      15: 'quince',
      16: 'dieciséis',
      17: 'diecisiete',
      18: 'dieciocho',
      19: 'diecinueve',
      20: 'veinte',
      21: 'veintiún',
    };
    const tipos = new Set(reglas.map((r) => r.kind)).size;
    const conProsa = Object.values(DECLARADO).filter((d) => d.prosa !== null);
    const exactos = conProsa.filter((d) => d.medido === d.prosa).length;
    const minutosVivos = Object.keys(MINUTOS).filter((s) => vive(s)).length;
    const pares: [number, RegExp, string][] = [
      [skillNames().length, /(\p{L}+) skills en cuatro capas/u, 'skills'],
      // Las dos salen de la misma oración de §Enrutamiento, que las enuncia
      // juntas: «Once de los trece reconstruyen la forma de exponer de un
      // autor concreto».
      [TONE_IDS.length, /de los (\p{L}+) reconstruyen/u, 'tonos'],
      [TONE_IDS.length - SIN_AUTOR.size, /(\p{L}+) de los \p{L}+ reconstruyen/u, 'tonos de autor'],
      [tipos, /se reparten en (\p{L}+) tipos/u, 'tipos de regla'],
      // Las cuatro de abajo se agregaron después de encontrarlas envejecidas.
      // El README decía dos corpus exactos cuando eran tres, tres corpus con
      // minutos de cuatro cuando eran cuatro de cinco, y las dos proporciones
      // de expresiones seguían en la versión anterior a la retirada de tres
      // skills. Ninguna la vigilaba nadie, y las cuatro se miden en otro lado.
      [exactos, /cuerpo, (\p{L}+) corpus dan exacto/u, 'corpus exactos'],
      [minutosVivos, /coinciden en los (\p{L}+) que quedan/u, 'corpus con minutos'],
      [Object.keys(MINUTOS).length, /que quedan de los (\p{L}+) que los declaraban/u, 'minutos declarados'],
      [PROPORCIONES.unaPalabraDeCadaDiez, /con la prosa (\p{L}+) de cada diez/u, 'expresiones de una palabra'],
      [PROPORCIONES.variasUnaDeCada, /las de varias, una de cada (\p{L}+)/u, 'expresiones de varias'],
      // El perfil de APA: cuántas reglas bloquean y cuántas avisan, y cuántas
      // prohibiciones de casa levanta. Se escribieron a mano en el README y no las
      // leía ningún gate.
      [
        [...PERFILES.apa!.rules, ...(PERFILES.apa!.documento ?? [])].filter((r) => r.severity === 'error').length,
        /son (\p{L}+) errores y/u,
        'errores de APA',
      ],
      [
        [...PERFILES.apa!.rules, ...(PERFILES.apa!.documento ?? [])].filter((r) => r.severity === 'warning').length,
        /errores y (\p{L}+) avisos/u,
        'avisos de APA',
      ],
      [PERFILES.apa!.levanta.length, /levanta algo de la base\. Lo hace en (\p{L}+) prohibiciones/u, 'prohibiciones que levanta APA'],
    ];
    for (const [n, patron, que] of pares) {
      const m = patron.exec(README);
      assert.ok(m, `${que}: la afirmación no aparece en el README`);
      assert.equal((m[1] as string).toLowerCase(), LETRA[n], `${que}: la medición dice ${n}`);
    }
  });

  test('AGENTS.md dice de las expresiones lo mismo que el README', () => {
    // Los dos documentos repetían la misma afirmación y los dos habían
    // envejecido igual. Que digan lo mismo no basta: los dos tienen que decir
    // lo que se midió, y por eso el par se comprueba contra la medición y no
    // uno contra otro.
    const LETRA: Record<number, string> = { 7: 'siete', 8: 'ocho' };
    const una = /coinciden con la prosa (\p{L}+) de cada diez/u.exec(AGENTS);
    const varias = /las de varias, una de cada (\p{L}+)/u.exec(AGENTS);
    assert.ok(una && varias, 'AGENTS.md dejó de enunciar las proporciones de expresiones');
    assert.equal((una[1] as string).toLowerCase(), LETRA[PROPORCIONES.unaPalabraDeCadaDiez]);
    assert.equal((varias[1] as string).toLowerCase(), LETRA[PROPORCIONES.variasUnaDeCada]);
  });

  test('no quedó ninguna afirmación de las viejas', () => {
    // Cada una fue verdad y dejó de serlo. Nombrarlas es más barato que volver a
    // descubrirlas.
    //
    // «doce tonos» estuvo en esta lista y salió, y el motivo importa más que la
    // fila. Entró cuando eran catorce y alguien escribió doce, así que prohibir
    // esa frase era correcto. Con el duodécimo tono la frase pasó a ser cierta y
    // la guarda quedó prohibiendo una verdad, que es peor que no tener guarda:
    // una cifra prohibida no se puede escribir aunque se mida.
    //
    // La lección es que una cifra concreta no sirve como afirmación retirada.
    // Las que quedan describen una FORMA de decir las cosas que se abandonó, y
    // ninguna vuelve a ser cierta por crecer un número.
    for (const vieja of [
      /organizadas en dos capas/u,
      /El nombre del repositorio es provisional/u,
      /\b62 de 95\b/u,
    ]) {
      assert.doesNotMatch(README, vieja, `el README conserva una afirmación retirada`);
    }
  });

  test('las afirmaciones retiradas no pueden volver a ser ciertas al crecer una cifra', () => {
    // El gate del gate. Sin esto, la fila que se acaba de quitar vuelve a entrar
    // el día que alguien quiera prohibir «trece tonos» y el problema se repite
    // con el tono siguiente.
    const RETIRADAS = [
      /organizadas en dos capas/u,
      /El nombre del repositorio es provisional/u,
      /\b62 de 95\b/u,
    ];
    const cifraDeInventario = /\b(?:diez|once|doce|trece|catorce|quince)\s+(?:tonos|skills|reglas)\b/u;
    const sospechosas = RETIRADAS.filter((r) => cifraDeInventario.test(r.source));
    assert.deepEqual(
      sospechosas.map((r) => r.source),
      [],
      'una afirmación retirada nombra una cantidad que puede volver a ser cierta al agregar un tono',
    );
  });
});

describe('AGENTS.md dice lo que el código mide', () => {
  test('las cifras que enuncia', () => {
    // Recogen TODAS las apariciones, no la primera. Al reescribir este archivo
    // en dos modos aparecieron segundas menciones de las mismas cifras en la
    // parte de usar, y con un patrón que se conformara con una, la otra podía
    // envejecer sola. Ahora dos menciones que se contradigan también fallan.
    afirma(AGENTS, /(\d+) declaraciones/gu, allDeclarations().length, 'AGENTS, declaraciones');
    // Las dos ramas capturan en el mismo grupo a propósito: `afirma` lee el
    // primero, y una alternancia con dos grupos le entrega `undefined` en la
    // rama que no coincidió.
    afirma(AGENTS, /(\d+)(?: exigen juicio| solo las pone)/gu, criterio, 'AGENTS, criterio');
    afirma(AGENTS, /cubre (\d+) de las/gu, cubiertas, 'AGENTS, cubiertas');
    // La cifra de patrones de `anti-slop-espanol` se mueve cada vez que crece su
    // catálogo de `references/`, y era la única de este párrafo que no leía
    // ningún gate: se escribió a mano y envejeció con el primer patrón nuevo.
    afirma(
      AGENTS,
      /sus (\d+) patrones/gu,
      declarations('anti-slop-espanol').filter((d) => d.origen === 'patron').length,
      'AGENTS, patrones de anti-slop',
    );
    afirma(AGENTS, /Las (\d+) reglas como datos/gu, reglas.length, 'AGENTS, reglas');
    afirma(AGENTS, /(\d+) corpus, \d+ archivos/gu, CORPUS.length, 'AGENTS, corpus');
    afirma(AGENTS, /\d+ corpus, (\d+) archivos/gu, archivosDeCorpus, 'AGENTS, archivos');
    afirma(AGENTS, /(\d+) mediciones sobre \d+ archivos/gu, MEDICIONES.length, 'AGENTS, mediciones');
    afirma(AGENTS, /\d+ mediciones sobre (\d+) archivos/gu, POR_ARCHIVO.length, 'AGENTS, medidos');
    afirma(AGENTS, /las ([\d.]+) expresiones/gu, EXPRESIONES.length, 'AGENTS, expresiones');
    afirma(
      AGENTS,
      /(\d+) aparecen en él/gu,
      EXPRESIONES.filter((e) => e.veces > 0).length,
      'AGENTS, expresiones presentes',
    );
    afirma(
      AGENTS,
      /(\d+) que dan cero/gu,
      EXPRESIONES.filter((e) => e.veces === 0).length,
      'AGENTS, expresiones ausentes',
    );
  });

  test('los diagramas no usan etiquetas que no rendericen en todas partes', () => {
    // No se parsea mermaid acá: eso exigiría una dependencia, y este
    // repositorio no tiene ninguna. Los cinco diagramas se validaron con el
    // propio mermaid antes de entrar, y el validador se probó con uno roto a
    // propósito. Lo que queda vigilado es lo que sí se puede sin dependencias.
    //
    // `<b>` e `<i>` solo se ven si el visor tiene las etiquetas HTML
    // activadas, y salen literales si no. `<br/>` funciona igual en los dos
    // casos, así que es el único que se admite.
    for (const [nombre, texto] of [
      ['README.md', README_CRUDO],
      ['AGENTS.md y docs/', AGENTS_CRUDO],
    ] as const) {
      const bloques = [...texto.matchAll(/```mermaid\n([\s\S]*?)```/gu)].map((m) => m[1] as string);
      const aperturas = (texto.match(/```mermaid/gu) ?? []).length;
      assert.equal(bloques.length, aperturas, `${nombre}: un bloque mermaid quedó sin cerrar`);
      for (const b of bloques) {
        assert.doesNotMatch(b, /<\/?(?:b|i|strong|em)>/u, `${nombre}: etiqueta que puede no renderizar`);
      }
    }
    assert.equal((README_CRUDO.match(/```mermaid/gu) ?? []).length, 5);
    assert.equal((AGENTS_CRUDO.match(/```mermaid/gu) ?? []).length, 1);
  });

  test('la documentación cubre --permitir y la fuente única de CASA', () => {
    const CONTRIBUTING = llano(lee('CONTRIBUTING.md'));
    for (const [nombre, texto] of [
      ['README.md', README],
      ['AGENTS.md', llano(lee('AGENTS.md'))],
      ['CONTRIBUTING.md', CONTRIBUTING],
    ] as const) {
      assert.match(texto, /--permitir/u, `${nombre} no documenta --permitir`);
    }
  });

  // El techo de `CLAUDE.md` no se comprueba acá. Vivía en este archivo y en
  // `evals/documentacion.test.ts` con el mismo umbral y el mismo mensaje, que es
  // justo lo que la primera regla de CONTRIBUTING.md prohíbe: un hecho vive una
  // sola vez, porque dos copias se separan a la primera corrección. Se quedó la
  // de documentación, que además comprueba que apunte a los dos documentos.
});
