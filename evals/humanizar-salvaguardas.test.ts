// Las salvaguardas de `humanizar-espanol` que D10 y D11 exigen (C32).
//
// D10 mantiene el enfoque de subir la perplejidad, y los cuatro informes de la
// investigación lo desaconsejan por el riesgo de Goodhart: perseguir el puntaje
// de un detector produce justo el parafraseo uniforme que los detectores
// marcan. D11 lo acota con un tope de rondas. Ese tope lo puede imponer el
// texto de la skill y no el verificador, que no cuenta rondas, así que el
// contrato se vigila acá: si la frase se borra, la salvaguarda desaparece y
// nadie lo nota.
//
// Y la skill definía dos veces la variabilidad de ráfaga, con dos magnitudes
// distintas (la longitud de las oraciones en §3, la perplejidad en §4), de modo
// que quien la leía no sabía qué medía. Se define una vez.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type ArchivoDeSkill, readSkill, readSkillDir, readSkillFiles } from '../src/skills.ts';

const SKILL_MD = readSkill('humanizar-espanol');
const ARCHIVOS = readSkillFiles('humanizar-espanol');
const SKILL_TODO = readSkillDir('humanizar-espanol');
const llano = (t: string) => t.replace(/\s+/gu, ' ');

/** El bloque `## Contrato de uso` de `SKILL.md` (hasta el siguiente `## ` o fin de archivo). */
function extraerContrato(md: string): string {
  return llano(/^## Contrato de uso\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/mu.exec(md)?.[1] ?? '');
}

/** El texto de una sección numerada (`## N. ...`) buscada en cada archivo del directorio. */
function seccionEn(archivos: readonly ArchivoDeSkill[], n: number): string | null {
  const re = new RegExp(`^## ${n}\\. [^\\n]*\\r?\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'mu');
  for (const a of archivos) {
    const m = re.exec(a.content);
    if (m) return llano(m[1] as string);
  }
  return null;
}

function seccion(n: number): string {
  const s = seccionEn(ARCHIVOS, n);
  assert.ok(s !== null, `no existe la sección ${n}`);
  return s;
}

const contrato = extraerContrato(SKILL_MD);

/** ¿El texto declara el tope de rondas en el contrato y en la sección 6? */
const declaraElTope = (skillMd: string, archivos: readonly ArchivoDeSkill[] = [{ file: 'SKILL.md', content: skillMd }]): boolean => {
  const c = extraerContrato(skillMd);
  const s6 = seccionEn(archivos, 6) ?? '';
  return /como máximo dos rondas de diagnóstico/u.test(c) && /como máximo dos rondas/u.test(s6);
};

describe('D11: el diagnóstico con detector tiene un tope de dos rondas', () => {
  test('el contrato de uso lo declara como regla dura y apunta a su sección', () => {
    assert.match(contrato, /como máximo dos rondas de diagnóstico[^.]*\(sección 6\)/u);
  });

  test('la sección 6 dice que tras la segunda ronda se entrega sea cual sea el puntaje', () => {
    const s6 = seccion(6);
    assert.match(s6, /como máximo dos rondas/u);
    assert.match(s6, /tras la segunda[^.]*entrega[^.]*(aunque|sea cual sea)/u);
  });

  test('el puntaje del detector es un diagnóstico y no una meta ni una prueba de autoría', () => {
    const s6 = seccion(6);
    assert.match(s6, /diagnóstico, no (una )?meta/u);
    assert.match(s6, /prueba de autoría/u);
  });

  test('canario: una skill sin el tope, o con otro, no lo declara', () => {
    assert.equal(declaraElTope(SKILL_MD, ARCHIVOS), true);
    assert.equal(declaraElTope(SKILL_MD.replace(/como máximo dos rondas/gu, 'las rondas que haga falta')), false);
    // Solo en el contrato, o solo en la sección: tampoco basta.
    const dos = /como máximo dos rondas de diagnóstico y reescritura/u;
    assert.equal(declaraElTope(SKILL_MD.replace(dos, 'las rondas que haga falta')), false);
    assert.equal(declaraElTope(SKILL_MD.replace(/como máximo dos rondas de\s+diagnóstico,/u, 'las rondas que haga falta,')), false);
    // También funciona cuando la sección 6 se mueve a `references/`.
    const soloContrato = '## Contrato de uso\n\n- Se aplican como máximo dos rondas de diagnóstico (sección 6).\n';
    const refS6 = '## 6. Diagnóstico\n\nSe permiten como máximo dos rondas.\n';
    assert.equal(
      declaraElTope(soloContrato, [
        { file: 'SKILL.md', content: soloContrato },
        { file: 'references/diagnostico.md', content: refS6 },
      ]),
      true,
    );
  });
});

describe('D10: se mantiene el enfoque de perplejidad', () => {
  test('la sección 4 sigue pidiendo subir la perplejidad léxica', () => {
    assert.match(seccion(4), /subir la perplejidad léxica/u);
  });
});

describe('C30: el contenido se conserva y esos datos van idénticos', () => {
  test('el contrato lo declara', () => {
    assert.match(contrato, /cifras, fechas, unidades, nombres propios y citas/u);
  });

  test('la sección 6 manda cotejar con el original y deshacer cualquier diferencia', () => {
    assert.match(seccion(6), /cada cifra, fecha, unidad, nombre propio y cita[^.]*idéntic/u);
  });
});

describe('C32: una sola definición de la variabilidad de ráfaga', () => {
  const definiciones = (t: string) => [...llano(t).matchAll(/variabilidad de ráfaga[^.]{0,80}\bmide\b/giu)];

  test('se define una vez, en la sección 3', () => {
    assert.equal(definiciones(SKILL_TODO).length, 1);
    assert.equal(definiciones(seccion(3)).length, 1);
    assert.equal(definiciones(seccion(4)).length, 0, 'la sección 4 la usa, no la vuelve a definir');
  });

  test('la definición única cubre la longitud y la perplejidad', () => {
    const [d] = definiciones(seccion(3));
    assert.ok(d);
    const s3 = seccion(3);
    const desde = s3.indexOf(d[0]);
    const oracion = s3.slice(desde, s3.indexOf('. ', desde) + 1);
    assert.match(oracion, /longitud/u);
    assert.match(oracion, /perplejidad/u);
  });
});
