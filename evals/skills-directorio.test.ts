// Lectura por directorio de skill (`SKILL.md` + `references/*.md` + `assets/*.md`).
//
// Fija el contrato de `src/skills.ts` para directorios con `references/` y
// `assets/`, de modo que cualquier regla, ítem de verificación o muestra que
// salga de `SKILL.md` siga encontrándose en un orden fijo y determinista.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import {
  allDeclarations,
  checklistItems,
  declarations,
  readSkill,
  readSkillDir,
  readSkillFiles,
  skillNames,
} from '../src/skills.ts';
import { tocanElAsunto } from './asuntos.ts';

function conFixture(archivos: Record<string, string>, fn: (raiz: string) => void): void {
  const raiz = mkdtempSync(join(tmpdir(), 'skills-dir-'));
  try {
    for (const [rel, contenido] of Object.entries(archivos)) {
      const ruta = join(raiz, ...rel.split('/'));
      mkdirSync(dirname(ruta), { recursive: true });
      writeFileSync(ruta, contenido, 'utf8');
    }
    fn(raiz);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
}

describe('lectura por directorio en src/skills.ts', () => {
  test('readSkillFiles lee SKILL.md primero y references/*.md en orden lexicográfico fijo', () => {
    conFixture(
      {
        'prueba-writing/SKILL.md': '# Contrato\n',
        'prueba-writing/references/z-final.md': '## 9. Final\n',
        'prueba-writing/references/a-inicio.md': '## 1. Inicio\n',
        'prueba-writing/references/nota.txt': 'ignorado por no ser md\n',
        'prueba-writing/assets/ejemplo.md': '> Un ejemplo en assets.\n',
      },
      (raiz) => {
        assert.deepEqual(skillNames(raiz), ['prueba-writing']);
        assert.deepEqual(
          readSkillFiles('prueba-writing', raiz).map((a) => a.file),
          ['SKILL.md', 'references/a-inicio.md', 'references/z-final.md'],
        );
        assert.deepEqual(
          readSkillFiles('prueba-writing', raiz, { incluirAssets: true }).map((a) => a.file),
          ['SKILL.md', 'references/a-inicio.md', 'references/z-final.md', 'assets/ejemplo.md'],
        );
        assert.equal(readSkill('prueba-writing', raiz), '# Contrato\n');
        assert.match(readSkillDir('prueba-writing', raiz), /# Contrato\n\n## 1\. Inicio\n\n## 9\. Final/u);
      },
    );
  });

  test('checklistItems, declarations y allDeclarations encuentran ítems movidos de SKILL.md a references/', () => {
    conFixture(
      {
        'demo-writing/SKILL.md': '---\nname: demo-writing\ndescription: demo\n---\n\n# Demo\n',
        'demo-writing/references/verificacion.md': [
          '## 6. Lista de verificación',
          '',
          '1. ¿Cada oración evita la raya y se mantiene por debajo de',
          '   treinta palabras?',
          '2. ¿El párrafo conserva un solo tema?',
          '',
        ].join('\n'),
        'demo-writing/references/catalogo.md': '### 1. Patrón de prueba\n\nDetalle.\n',
      },
      (raiz) => {
        const items = checklistItems('demo-writing', raiz);
        assert.equal(items.length, 2);
        assert.equal(items[0]?.file, 'references/verificacion.md');
        assert.equal(items[0]?.line, 3);
        assert.equal(items[0]?.item, '¿Cada oración evita la raya y se mantiene por debajo de treinta palabras?');
        assert.equal(items[1]?.file, 'references/verificacion.md');
        assert.equal(items[1]?.line, 5);

        const decl = declarations('demo-writing', raiz);
        assert.equal(decl.filter((d) => d.origen === 'checklist').length, 2);
        assert.equal(decl.filter((d) => d.origen === 'patron').length, 1);
        assert.equal(allDeclarations(raiz).length, 3);
      },
    );
  });

  test('tocanElAsunto encuentra muestras movidas a references/ y assets/', () => {
    conFixture(
      {
        'demo-writing/SKILL.md': '---\nname: demo-writing\ndescription: demo\n---\n\n# Demo\n\n## Contrato de uso\n\nCorto.\n',
        'demo-writing/references/ejemplos.md': '> La mentira se distingue del engaño por la intención del hablante.\n',
        'demo-writing/assets/muestras.md': [
          '> La verdad se verifica contra evidencia y percepción contrastada.',
          '',
          '> El hablante sostiene una creencia que el oyente puede contrastar.',
          '',
        ].join('\n'),
      },
      (raiz) => {
        const todo = readSkillDir('demo-writing', raiz, { incluirAssets: true });
        const asunto = tocanElAsunto(todo, ['mentira', 'verdad', 'hablante']);
        assert.equal(asunto.total, 3);
        assert.equal(asunto.tocan, 3);
      },
    );
  });
});
