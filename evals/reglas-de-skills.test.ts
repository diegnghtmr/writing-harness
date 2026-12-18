// Comprobación de supervivencia de reglas obligatorias (`scripts/reglas-de-skills.ts`).
//
// Garantiza que al recortar o dividir una skill entre `SKILL.md` y
// `references/*.md` no desaparezca ninguna regla normativa, fila de tabla de
// decisiones ni paso numerado del contrato de uso.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { REPO_ROOT, readSkillFiles } from '../src/skills.ts';
import {
  SUSTITUCIONES,
  compararReglas,
  extraerReglasObligatorias,
  validarSustituciones,
} from '../scripts/reglas-de-skills.ts';

const SCRIPT = join(REPO_ROOT, 'scripts', 'reglas-de-skills.ts');

const SKILL_ANTES = [
  '---',
  'name: demo-writing',
  'description: Skill de prueba para verificar supervivencia de reglas.',
  '---',
  '',
  '# Demo',
  '',
  '## Contrato de uso',
  '',
  '### Reglas duras',
  '',
  '- Nunca se entregan textos con rayas tipográficas en el cuerpo (sección 2).',
  '- El informe debe conservar todas las cifras originales sin excepción (sección 2).',
  '',
  '### Decisiones',
  '',
  '| Situación | Acción |',
  '| --- | --- |',
  '| El usuario nombra un tono | Se aplica ese tono sin recorrer la lista |',
  '| Falta contexto obligatorio | Se pregunta antes de redactar |',
  '',
  '### Pasos',
  '',
  '1. Confirmar el propósito del pedido antes de redactar.',
  '2. Verificar la salida completa antes de entregarla.',
  '',
  '## 2. Normas',
  '',
  'Se prohíbe inventar fechas o nombres propios en cualquier entrega.',
  'Todo hallazgo de error bloquea la salida final.',
  '',
].join('\n');

describe('extracción de reglas obligatorias', () => {
  test('extrae oraciones normativas, filas de tablas de decisión y pasos de Contrato de uso', () => {
    const reglas = extraerReglasObligatorias([{ file: 'SKILL.md', content: SKILL_ANTES }]);
    const tipos = new Set(reglas.map((r) => r.tipo));
    assert.ok(tipos.has('oracion-normativa'), 'debe extraer oraciones normativas');
    assert.ok(tipos.has('fila-decision'), 'debe extraer filas de decisión');
    assert.ok(tipos.has('paso-contrato'), 'debe extraer pasos del contrato');

    assert.ok(reglas.some((r) => r.tipo === 'oracion-normativa' && /rayas tipográficas/u.test(r.texto)));
    assert.ok(reglas.some((r) => r.tipo === 'oracion-normativa' && /cifras originales/u.test(r.texto)));
    assert.ok(reglas.some((r) => r.tipo === 'oracion-normativa' && /inventar fechas/u.test(r.texto)));
    assert.ok(reglas.some((r) => r.tipo === 'oracion-normativa' && /bloquea la salida/u.test(r.texto)));
    assert.ok(reglas.some((r) => r.tipo === 'fila-decision' && /El usuario nombra un tono/u.test(r.texto)));
    assert.ok(reglas.some((r) => r.tipo === 'paso-contrato' && /Confirmar el propósito/u.test(r.texto)));
  });

  test('reconoce todas las marcas obligatorias declaradas', () => {
    const md = [
      'Nunca se omite el cierre.',
      'Siempre se revisa la fuente.',
      'No se permiten encabezados decorativos.',
      'Se prohíbe usar comillas rectas.',
      'El redactor debe mantener el registro.',
      'El texto tiene que declarar el tono.',
      'Es obligatorio conservar cada fecha.',
      'Queda prohibido inventar citas.',
      'Se mide el archivo sin excepción.',
      'Una falta objetiva bloquea la entrega.',
    ].join(' ');
    const reglas = extraerReglasObligatorias([{ file: 'SKILL.md', content: md }]);
    assert.equal(reglas.length, 10);
  });
});

describe('comparación entre instantáneas', () => {
  test('texto movido a references/ cuenta como conservado', () => {
    const despues = [
      {
        file: 'SKILL.md',
        content: [
          '---',
          'name: demo-writing',
          'description: Skill de prueba.',
          '---',
          '',
          '# Demo',
          '',
          '## Contrato de uso',
          '',
          '### Reglas duras',
          '',
          '- Nunca se entregan textos con rayas tipográficas en el cuerpo.',
          '',
          '### Decisiones',
          '',
          '| Situación | Acción |',
          '| --- | --- |',
          '| El usuario nombra un tono | Se aplica ese tono sin recorrer la lista |',
          '| Falta contexto obligatorio | Se pregunta antes de redactar |',
          '',
          '### Pasos',
          '',
          '1. Confirmar el propósito del pedido antes de redactar.',
          '2. Verificar la salida completa antes de entregarla.',
          '',
        ].join('\n'),
      },
      {
        file: 'references/normas.md',
        content: [
          '## 2. Normas',
          '',
          'El informe debe conservar todas las cifras originales sin excepción.',
          'Se prohíbe inventar fechas o nombres propios en cualquier entrega.',
          'Todo hallazgo de error bloquea la salida final.',
          '',
        ].join('\n'),
      },
    ];
    const r = compararReglas([{ file: 'SKILL.md', content: SKILL_ANTES }], despues);
    assert.deepEqual(r.perdidas, []);
    assert.deepEqual(r.posiblementePerdidas, []);
    assert.ok(r.conservadas.length >= 8);
  });

  test('regla borrada se reporta como perdida', () => {
    const sinUna = SKILL_ANTES.replace('Se prohíbe inventar fechas o nombres propios en cualquier entrega.\n', '');
    const r = compararReglas(
      [{ file: 'SKILL.md', content: SKILL_ANTES }],
      [{ file: 'SKILL.md', content: sinUna }],
    );
    assert.equal(r.perdidas.length, 1);
    assert.match(r.perdidas[0]!.regla.texto, /inventar fechas/u);
  });

  test('regla reformulada se reporta como posiblemente perdida con su coincidencia más cercana', () => {
    const reformulada = SKILL_ANTES.replace(
      'Se prohíbe inventar fechas o nombres propios en cualquier entrega.',
      'Queda prohibido inventar fechas o nombres propios al entregar el documento.',
    );
    const r = compararReglas(
      [{ file: 'SKILL.md', content: SKILL_ANTES }],
      [{ file: 'SKILL.md', content: reformulada }],
    );
    assert.deepEqual(r.perdidas, []);
    assert.equal(r.posiblementePerdidas.length, 1);
    assert.match(r.posiblementePerdidas[0]!.regla.texto, /inventar fechas/u);
    assert.ok(r.posiblementePerdidas[0]!.cercana !== null);
    assert.match(r.posiblementePerdidas[0]!.cercana!.texto, /entregar el documento/u);
  });
});

describe('CLI de scripts/reglas-de-skills.ts con fixture de Git', () => {
  function conRepoGit(
    antes: Record<string, string>,
    despues: Record<string, string>,
    fn: (dir: string, shaAntes: string) => void,
  ): void {
    // PORQUE: el hook de pre-commit corre esta suite y exporta GIT_DIR,
    // GIT_INDEX_FILE y otras variables locales de git; heredadas, el fixture y
    // el script escribirían en el repo real. Se quitan mientras dura el fixture.
    const locales = (spawnSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).stdout ?? '')
      .split(/\r?\n/)
      .filter(Boolean);
    const guardadas = new Map(locales.map((n) => [n, process.env[n]] as const));
    for (const n of locales) delete process.env[n];
    const dir = mkdtempSync(join(tmpdir(), 'reglas-git-'));
    const escribir = (mapa: Record<string, string>) => {
      for (const [rel, contenido] of Object.entries(mapa)) {
        const ruta = join(dir, ...rel.split('/'));
        mkdirSync(dirname(ruta), { recursive: true });
        writeFileSync(ruta, contenido, 'utf8');
      }
    };
    try {
      execFileSync('git', ['init', '-q'], { cwd: dir });
      execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir });
      execFileSync('git', ['config', 'user.name', 'Test'], { cwd: dir });
      escribir(antes);
      execFileSync('git', ['add', '.'], { cwd: dir });
      execFileSync('git', ['commit', '-q', '-m', 'antes'], { cwd: dir });
      const shaAntes = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim();
      escribir(despues);
      fn(dir, shaAntes);
    } finally {
      for (const [n, v] of guardadas) {
        if (v === undefined) delete process.env[n];
        else process.env[n] = v;
      }
      rmSync(dir, { recursive: true, force: true });
    }
  }

  test('el repo temporal no toca el repo que apunta GIT_DIR heredado del hook', () => {
    // El hook de pre-commit exporta GIT_DIR y GIT_INDEX_FILE; si el fixture los
    // hereda, «git init» y «git config» escriben en el repo real (core.bare = true).
    const victima = mkdtempSync(join(tmpdir(), 'reglas-victima-'));
    execFileSync('git', ['init', '-q'], { cwd: victima, env: { ...process.env, GIT_DIR: undefined, GIT_INDEX_FILE: undefined } as NodeJS.ProcessEnv });
    const configAntes = readFileSync(join(victima, '.git', 'config'), 'utf8');
    const previo = process.env.GIT_DIR;
    process.env.GIT_DIR = join(victima, '.git');
    try {
      conRepoGit({ 'skills/demo-writing/SKILL.md': SKILL_ANTES }, { 'skills/demo-writing/SKILL.md': SKILL_ANTES }, () => {});
      assert.equal(process.env.GIT_DIR, join(victima, '.git'));
    } finally {
      if (previo === undefined) delete process.env.GIT_DIR;
      else process.env.GIT_DIR = previo;
    }
    assert.equal(readFileSync(join(victima, '.git', 'config'), 'utf8'), configAntes);
    rmSync(victima, { recursive: true, force: true });
  });

  test('sale con 0 cuando una regla se mueve a references/, con 0 cuando se reformula y con 1 cuando se borra', () => {
    const base = { 'skills/demo-writing/SKILL.md': SKILL_ANTES };

    // Movida a references/ -> exit 0
    conRepoGit(
      base,
      {
        'skills/demo-writing/SKILL.md': SKILL_ANTES.replace(
          'Todo hallazgo de error bloquea la salida final.\n',
          '',
        ),
        'skills/demo-writing/references/extra.md': 'Todo hallazgo de error bloquea la salida final.\n',
      },
      (dir, sha) => {
        const r = spawnSync('node', [SCRIPT, '--antes', sha, 'demo-writing'], {
          cwd: dir,
          encoding: 'utf8',
        });
        assert.equal(r.status, 0, r.stdout + r.stderr);
        assert.match(r.stdout, /perdidas: 0/u);
      },
    );

    // Reformulada -> exit 0, reporta posiblemente perdida con coincidencia cercana
    conRepoGit(
      base,
      {
        'skills/demo-writing/SKILL.md': SKILL_ANTES.replace(
          'Se prohíbe inventar fechas o nombres propios en cualquier entrega.',
          'Queda prohibido inventar fechas o nombres propios al entregar el documento.',
        ),
      },
      (dir, sha) => {
        const r = spawnSync('node', [SCRIPT, '--antes', sha, 'demo-writing'], {
          cwd: dir,
          encoding: 'utf8',
        });
        assert.equal(r.status, 0, r.stdout + r.stderr);
        assert.match(r.stdout, /posiblemente perdidas: 1/u);
        assert.match(r.stdout, /cercana/u);
      },
    );

    // Borrada -> exit 1
    conRepoGit(
      base,
      {
        'skills/demo-writing/SKILL.md': SKILL_ANTES.replace(
          'Todo hallazgo de error bloquea la salida final.\n',
          '',
        ),
      },
      (dir, sha) => {
        const r = spawnSync('node', [SCRIPT, '--antes', sha, 'demo-writing'], {
          cwd: dir,
          encoding: 'utf8',
        });
        assert.equal(r.status, 1, r.stdout + r.stderr);
        assert.match(r.stdout, /perdidas: 1/u);
        assert.match(r.stdout, /bloquea la salida final/u);
      },
    );
  });

  test('la ayuda está en español neutro sin rayas y los errores de uso salen con 2', () => {
    const ayuda = spawnSync('node', [SCRIPT, '--ayuda'], { encoding: 'utf8' });
    assert.equal(ayuda.status, 0);
    assert.match(ayuda.stdout, /--antes/u);
    assert.doesNotMatch(ayuda.stdout, /[—–]/u, 'la ayuda no debe usar rayas ni guiones largos');

    const sinAntes = spawnSync('node', [SCRIPT], { encoding: 'utf8' });
    assert.equal(sinAntes.status, 2);
    assert.match(sinAntes.stderr, /--antes/u);
  });

test('package.json declara el script npm run reglas-de-skills', () => {
    const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    assert.equal(pkg.scripts['reglas-de-skills'], 'node scripts/reglas-de-skills.ts');
  });

  test('lista de sustituciones: clasifica como sustituidas y falla si falta el texto rector', async () => {
    const mod = await import('../scripts/reglas-de-skills.ts') as {
      compararReglas: typeof compararReglas;
      validarSustituciones?: (
        reglas: readonly { skill: string; vieja: string; archivo: string; textoRector: string; porque: string }[],
        cargar: (skill: string) => { file: string; content: string }[],
      ) => string[];
      SUSTITUCIONES?: readonly { skill: string; vieja: string; archivo: string; textoRector: string; porque: string }[];
    };
    assert.equal(typeof mod.validarSustituciones, 'function', 'debe exportar validarSustituciones');
    assert.ok(Array.isArray(mod.SUSTITUCIONES), 'debe exportar SUSTITUCIONES');
    const faltas = mod.validarSustituciones!(
      [
        {
          skill: 'demo-writing',
          vieja: 'Regla abreviada vieja.',
          archivo: 'references/normas.md',
          textoRector: 'Texto rector que NO existe.',
          porque: 'La regla completa ya vive en references/normas.md.',
        },
      ],
      () => [{ file: 'references/normas.md', content: 'Otro contenido.' }],
    );
    assert.ok(faltas.length > 0, 'una sustitución cuyo texto rector falta debe fallar');

    const comp = mod.compararReglas(
      [{ file: 'SKILL.md', content: 'Se prohíbe usar regla abreviada vieja.' }],
      [{ file: 'references/normas.md', content: 'Texto rector completo con todas sus condiciones.' }],
      {
        sustituciones: [
          {
            skill: 'demo-writing',
            vieja: 'Se prohíbe usar regla abreviada vieja.',
            archivo: 'references/normas.md',
            textoRector: 'Texto rector completo con todas sus condiciones.',
            porque: 'La abreviatura quedó cubierta por el texto rector.',
          },
        ],
      } as never,
    ) as unknown as { sustituidas?: unknown[]; perdidas: unknown[]; conservadas: unknown[] };
    assert.equal(comp.sustituidas?.length, 1, 'debe contarse como sustituida');
    assert.equal(comp.perdidas.length, 0, 'no debe contarse como perdida');
    assert.equal(comp.conservadas.length, 0, 'no debe contarse como conservada');
  });

  test('SUSTITUCIONES reales: cada entrada apunta a su texto rector en las skills reales', () => {
    const errores = validarSustituciones(SUSTITUCIONES, (skill) => readSkillFiles(skill));
    assert.deepEqual(errores, []);
  });
});
