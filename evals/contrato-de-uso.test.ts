// Cada skill abre con su contrato de uso: lo que una skill de Gentleman
// Programming pone primero (activación, reglas duras, decisiones, pasos,
// entrega y referencias), en un bloque corto antes de la sección 1.
//
// El contrato de uso no reemplaza nada. Resume el cuerpo y apunta, con
// «(sección N)», a donde está el detalle; el gate de referencias internas
// comprueba que esos punteros lleguen a una sección que existe. Lo que este
// archivo vigila es la forma: que el bloque esté, en su lugar, con sus partes en
// orden, y que cada regla dura diga dónde se sostiene.
//
// Va delante porque lo que está al principio es lo que un agente lee seguro.
// En las corridas con agentes reales, un catálogo de referencias se abrió en
// muy pocas de ellas aunque la skill pedía leerlo entero.
//
// No es el contrato de evidencia, que tiene su propio archivo.

import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { SKILLS_DIR, readSkill, readSkillDir, skillNames } from '../src/skills.ts';

const ENCABEZADO = '## Contrato de uso';
const PARTES = ['Activación', 'Reglas duras', 'Decisiones', 'Pasos', 'Entrega'];
const OPCIONAL = 'Referencias';
const AVISO = 'Este contrato resume las secciones numeradas: ellas mandan y se leen enteras.';

/**
 * La skill con saltos de línea LF.
 *
 * El repositorio fija LF para las skills, pero una copia de trabajo en Windows
 * puede traer CRLF, y entonces ningún `$` ni `\n` de abajo coincidiría: la
 * skill parecería no tener contrato por culpa de la plataforma.
 */
const leer = (n: string) => readSkill(n).replace(/\r\n/gu, '\n');
const leerTodo = (n: string) => readSkillDir(n).replace(/\r\n/gu, '\n');

/** El bloque del contrato de uso, de su encabezado al siguiente `## ` o fin de archivo. */
export function contratoDe(md: string): string | null {
  const m = /^## Contrato de uso\n([\s\S]*?)(?=^## |$(?![\s\S]))/mu.exec(md);
  return m ? (m[1] as string) : null;
}

/** Los encabezados `### ` del contrato, en orden. */
function partesDe(contrato: string): string[] {
  return [...contrato.matchAll(/^### (.+)$/gmu)].map((m) => (m[1] as string).trim());
}

/** El texto de una parte del contrato, hasta la parte siguiente. */
function parte(contrato: string, nombre: string): string {
  const m = new RegExp(`^### ${nombre}\\n([\\s\\S]*?)(?=^### |(?![\\s\\S]))`, 'mu').exec(contrato);
  return m ? (m[1] as string) : '';
}

/** Las viñetas de una parte, cada una con sus líneas de continuación unidas. */
function vinetas(texto: string): string[] {
  return texto
    .split(/^- /mu)
    .slice(1)
    .map((v) => v.replace(/\s+/gu, ' ').trim());
}

const tieneReferencias = (n: string) => existsSync(join(SKILLS_DIR, n, 'references'));

const PUNTERO = /\(secci(?:ón|ones) ([^)]+)\)/gu;

/**
 * Las cifras del contrato que no están en la sección que citan.
 *
 * El contrato copia cifras del cuerpo, y una copia se desincroniza: si el
 * cuerpo cambia el techo de una oración, el contrato seguiría diciendo el
 * viejo en el lugar más leído de la skill. Cada viñeta, fila o paso que trae
 * una cifra en dígitos tiene que encontrarla en alguna de las secciones que
 * cita, contando sus subsecciones. Las cifras escritas en letras no se
 * comprueban: «cinco» aparece en demasiados contextos para atarla.
 */
export function cifrasSinRespaldo(skillMd: string, todoMd: string = skillMd): string[] {
  const contrato = contratoDe(skillMd);
  if (contrato === null) return [];
  const sinContrato = todoMd.replace(/^## Contrato de uso\n[\s\S]*?(?=^## |$(?![\s\S]))/mu, '');
  const encabezados = [...sinContrato.matchAll(/^#{2,4}\s+(\d+(?:\.\d+)*)\./gmu)].map((m) => ({
    pos: m.index as number,
    num: m[1] as string,
  }));
  if (encabezados.length === 0) return [];
  const textoDe = (n: string) =>
    encabezados
      .map((h, i) =>
        h.num === n || h.num.startsWith(`${n}.`)
          ? sinContrato.slice(h.pos, encabezados[i + 1]?.pos ?? sinContrato.length)
          : '',
      )
      .join(' ')
      .replace(/\s+/gu, ' ');

  const faltan: string[] = [];
  for (const crudo of contrato.split(/\n(?=- |\| |\d+\. )|\n\n/u)) {
    const item = crudo.replace(/\s+/gu, ' ');
    const secciones = [...item.matchAll(PUNTERO)].flatMap((m) => (m[1] as string).match(/\d+(?:\.\d+)*/gu) ?? []);
    const sinPunteros = item.replace(PUNTERO, '').replace(/^\d+\. /u, '');
    for (const cifra of sinPunteros.match(/(?<!\w)\d+(?:[.,]\d+)?/gu) ?? []) {
      const patron = new RegExp(`(?<!\\d)${cifra.replace(/[.,]/gu, '\\$&')}(?!\\d)`, 'u');
      if (!secciones.some((s) => patron.test(textoDe(s)))) faltan.push(`${cifra} en «${item.slice(0, 60)}…»`);
    }
  }
  return faltan;
}

describe('cada skill abre con su contrato de uso', () => {
  test('hay skills que revisar', () => {
    // Todas las pruebas de abajo recorren skillNames() y esperan una lista de
    // faltas vacía. Sin skills, pasarían sin comprobar nada.
    assert.ok(skillNames().length > 0);
  });

  test('el contrato dice que no reemplaza al cuerpo', () => {
    // El riesgo de poner un resumen delante es que un agente lea el resumen y
    // se detenga. La frase va primero, antes de la activación.
    const sinAviso = skillNames().filter((n) => !(contratoDe(leer(n)) ?? '').trimStart().startsWith(AVISO));
    assert.deepEqual(sinAviso, []);
  });

  test('el contrato está una sola vez y antes de la sección 1', () => {
    const mal = skillNames().flatMap((n) => {
      const md = leer(n);
      const veces = md.split('\n').filter((l) => l === ENCABEZADO).length;
      if (veces !== 1) return [`${n}: ${veces} contratos`];
      const contrato = md.search(/^## Contrato de uso$/mu);
      const primeraEnSkill = md.search(/^## 1\./mu);
      if (primeraEnSkill !== -1) {
        return contrato < primeraEnSkill ? [] : [`${n}: el contrato no va antes de la sección 1`];
      }
      // Si las secciones numeradas se movieron a references/*.md, la sección 1
      // debe existir en el directorio (después de SKILL.md en el orden fijo).
      return /^## 1\./mu.test(leerTodo(n)) ? [] : [`${n}: falta la sección 1 en SKILL.md o references/`];
    });
    assert.deepEqual(mal, []);
  });

  test('sus partes son las de la forma, en orden', () => {
    const mal = skillNames().flatMap((n) => {
      const contrato = contratoDe(leer(n)) ?? '';
      const esperadas = tieneReferencias(n) ? [...PARTES, OPCIONAL] : PARTES;
      const partes = partesDe(contrato);
      return partes.join(' / ') === esperadas.join(' / ') ? [] : [`${n}: ${partes.join(' / ')}`];
    });
    assert.deepEqual(mal, []);
  });

  test('cada regla dura dice en qué sección se sostiene', () => {
    // Sin el puntero, una regla del contrato sería una regla nueva escrita en
    // el lugar más leído de la skill, y nadie podría comprobar que el cuerpo la
    // dice.
    const sueltas = skillNames().flatMap((n) =>
      vinetas(parte(contratoDe(leer(n)) ?? '', 'Reglas duras'))
        .filter((v) => !/\(secci(?:ón|ones) [^)]+\)\.?$/u.test(v))
        .map((v) => `${n}: ${v.slice(0, 60)}…`),
    );
    assert.deepEqual(sueltas, []);
  });

  test('las reglas duras no son una ni una lista entera', () => {
    const fuera = skillNames().flatMap((n) => {
      const cuantas = vinetas(parte(contratoDe(leer(n)) ?? '', 'Reglas duras')).length;
      return cuantas >= 3 && cuantas <= 12 ? [] : [`${n}: ${cuantas}`];
    });
    assert.deepEqual(fuera, []);
  });

  test('las decisiones son una tabla de situación y acción', () => {
    const sinTabla = skillNames().filter(
      (n) => !/^\| Situación \| Acción \|\n\| --- \| --- \|\n\|/mu.test(parte(contratoDe(leer(n)) ?? '', 'Decisiones')),
    );
    assert.deepEqual(sinTabla, []);
  });

  test('los pasos van numerados desde 1 y sin saltos', () => {
    const mal = skillNames().flatMap((n) => {
      const numeros = [...parte(contratoDe(leer(n)) ?? '', 'Pasos').matchAll(/^(\d+)\. /gmu)].map((m) =>
        Number(m[1]),
      );
      const seguidos = numeros.length > 0 && numeros.every((x, i) => x === i + 1);
      return seguidos ? [] : [`${n}: ${numeros.join(',')}`];
    });
    assert.deepEqual(mal, []);
  });

  test('cada cifra del contrato está en la sección que cita', () => {
    const faltan = skillNames().flatMap((n) => cifrasSinRespaldo(leer(n), leerTodo(n)).map((f) => `${n}: ${f}`));
    assert.deepEqual(faltan, []);
  });

  test('el guardián de cifras caza una cifra que el cuerpo ya no dice', () => {
    const md = (techo: string) =>
      [
        '## Contrato de uso',
        '',
        '### Reglas duras',
        '',
        '- Ninguna oración pasa de 30 palabras (sección 5.2).',
        '',
        '## 1. Rol',
        '',
        '## 5. Estructura',
        '',
        '### 5.2. Oraciones',
        '',
        `Dividir las oraciones que superen ${techo} palabras.`,
        '',
      ].join('\n');
    assert.deepEqual(cifrasSinRespaldo(md('30')), []);
    assert.equal(cifrasSinRespaldo(md('35')).length, 1);
  });

  test('el contrato acepta quedar al final de SKILL.md cuando las secciones se mueven a references/', () => {
    const soloContrato = [
      '# Demo',
      '',
      '## Contrato de uso',
      '',
      'Este contrato resume las secciones numeradas: ellas mandan y se leen enteras.',
      '',
      '### Reglas duras',
      '',
      '- Ninguna oración pasa de 30 palabras (sección 5.2).',
      '',
    ].join('\n');
    const enRef = '## 5. Estructura\n\n### 5.2. Oraciones\n\nDividir las oraciones que superen 30 palabras.\n';
    const enRefMal = '## 5. Estructura\n\n### 5.2. Oraciones\n\nDividir las oraciones que superen 35 palabras.\n';
    assert.ok(contratoDe(soloContrato) !== null, 'contratoDe debe leer el contrato aunque no haya ## 1. en SKILL.md');
    assert.deepEqual(cifrasSinRespaldo(soloContrato, `${soloContrato}\n\n${enRef}`), []);
    assert.equal(cifrasSinRespaldo(soloContrato, `${soloContrato}\n\n${enRefMal}`).length, 1);
  });

  test('las referencias nombran cada archivo que la skill trae', () => {
    const faltan = skillNames()
      .filter(tieneReferencias)
      .flatMap((n) => {
        const texto = parte(contratoDe(leer(n)) ?? '', OPCIONAL);
        return readdirSync(join(SKILLS_DIR, n, 'references'))
          .filter((f) => !texto.includes(f))
          .map((f) => `${n}: ${f}`);
      });
    assert.deepEqual(faltan, []);
  });
});
