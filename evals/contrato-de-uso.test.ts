// Cada skill abre con su contrato de uso (S9): solo activación por puntero,
// lista de referencias obligatorias, mapa literal de secciones, pasos
// imperativos con puntero y entrega por puntero. Las reglas, con sus
// condiciones y excepciones, viven únicamente en `references/`.
//
// No es el contrato de evidencia, que tiene su propio archivo.

import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { SKILLS_DIR, readSkill, readSkillDir, skillNames } from '../src/skills.ts';

const ENCABEZADO = '## Contrato de uso';
const PARTES = ['Activación', 'Referencias', 'Mapa', 'Pasos', 'Entrega'];
const AVISO = 'Las reglas, con sus condiciones y excepciones, viven en estos archivos; este contrato no las repite.';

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

const tieneReferencias = (n: string) => existsSync(join(SKILLS_DIR, n, 'references'));

describe('cada skill abre con su contrato de uso (S9)', () => {
  test('hay skills que revisar', () => {
    assert.ok(skillNames().length > 0);
  });

  test('el contrato avisa que las reglas viven en references/ y no se repiten', () => {
    const sinAviso = skillNames().filter((n) => !parte(contratoDe(leer(n)) ?? '', 'Referencias').includes(AVISO));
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
      return /^## 1\./mu.test(leerTodo(n)) ? [] : [`${n}: falta la sección 1 en SKILL.md o references/`];
    });
    assert.deepEqual(mal, []);
  });

  test('sus partes son las de la forma S9, en orden', () => {
    const mal = skillNames().flatMap((n) => {
      const contrato = contratoDe(leer(n)) ?? '';
      const partes = partesDe(contrato);
      return partes.join(' / ') === PARTES.join(' / ') ? [] : [`${n}: ${partes.join(' / ')}`];
    });
    assert.deepEqual(mal, []);
  });

  test('no quedan secciones «Reglas duras» ni «Decisiones» en ningún SKILL.md', () => {
    const con = skillNames().filter((n) => /Reglas duras|Decisiones/u.test(leer(n)));
    assert.deepEqual(con, []);
  });

  test('el mapa es una tabla de archivo, sección y título', () => {
    const sinTabla = skillNames().filter(
      (n) => !/^\| Archivo \| Sección \| Título \|\n\| --- \| --- \| --- \|\n\|/mu.test(parte(contratoDe(leer(n)) ?? '', 'Mapa').trim()),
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

  test('las referencias nombran cada archivo que la skill trae', () => {
    const faltan = skillNames()
      .filter(tieneReferencias)
      .flatMap((n) => {
        const texto = parte(contratoDe(leer(n)) ?? '', 'Referencias');
        return readdirSync(join(SKILLS_DIR, n, 'references'))
          .filter((f) => !texto.includes(f))
          .map((f) => `${n}: ${f}`);
      });
    assert.deepEqual(faltan, []);
  });
});
