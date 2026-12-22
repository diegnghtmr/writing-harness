// Lo que cada agente deja escrito, leído de la misma manera para los cuatro.
//
// Copilot, Grok, Antigravity y Codex cuentan su sesión en cuatro formatos
// distintos, y la prueba final necesita lo mismo de todos: la respuesta, las skills que
// cargó, los comandos que corrió con su código de salida y lo que escribió. Las
// transcripciones de `evals/fixtures/prueba-final/` son sintéticas, con rutas
// inventadas, pero tienen la forma exacta de las que dejó cada CLI en el sondeo:
// las reales traen rutas y nombres de una persona y no se publican.
//
// Hay una trampa que este archivo fija a propósito. El registro de Copilot
// guarda el contenido entero de cada skill que carga, y la skill de entrada
// nombra a las demás; si la detección leyera ese contenido, toda corrida
// «cargaría» todos los tonos. Se leen solo las entradas de las herramientas.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, posix, sep, win32 } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, test } from 'node:test';
import { REPO_ROOT, skillNames } from '../src/skills.ts';
import {
  AGENTES,
  barrerHogaresDeCodex,
  CARPETA_DE_SKILLS_DE_CLAUDE,
  carpetaDeProyectoDeClaude,
  carpetaDeSkillsDeClaude,
  comandoDeCodex,
  hogarDeCodex,
  MARCA_DEL_HOGAR,
  MODELO_DE_AGY,
  MODELO_DE_CLAUDE,
  MODELO_DE_CODEX,
  ESFUERZO_DE_CLAUDE,
  ESFUERZO_DE_CODEX,
  MODELO_DE_COPILOT,
  parsearAgy,
  parsearClaude,
  parsearCodex,
  parsearCopilot,
  parsearGrok,
  prepararHogarDeCodex,
  prepararSkillsDeClaude,
  procesoVivo,
  raizDeHogaresDeCodex,
  skillsDeAgy,
  type DefinicionDeAgente,
} from '../scripts/prueba-final/agentes.ts';
import { agenteReal, alRecibirSenal, archivosRastreados, entornoDeLaCorrida } from '../scripts/prueba-final/reales.ts';
import { resolverEjecutable } from '../scripts/prueba-final/resolver.ts';
import { agenteMidio, aislamiento, errorDelAgente, skillsDeLaVariante } from '../scripts/prueba-final/comprobaciones.ts';
import { skillsDelArnes } from '../scripts/prueba-final/instaladas.ts';
import { variantes } from '../scripts/prueba-final/variantes.ts';
import { cadenasDe, comandos, escrituras, lecturasDeSkills, llamada, motivoDeError, skillsCargadas, vacia } from '../scripts/prueba-final/transcripcion.ts';

const fixture = (nombre: string) => readFileSync(join(REPO_ROOT, 'evals', 'fixtures', 'prueba-final', nombre), 'utf8');
const SALIDA = 'C:\\temp\\pf-00000000-0000-4000-8000-000000000001\\salida.md';

describe('copilot', () => {
  const t = parsearCopilot(fixture('copilot-stdout.jsonl'), fixture('copilot-eventos.jsonl'));

  test('la respuesta es el mensaje final, no el primero con contenido', () => {
    assert.match(t.respuesta ?? '', /^Quedó en `C:\\temp\\pf-/u);
  });

  test('cada herramienta, en orden, con su clase', () => {
    assert.deepEqual(
      t.llamadas.map((l) => [l.herramienta, l.clase]),
      [
        ['skill', 'skill'],
        ['skill', 'skill'],
        ['view', 'otra'],
        ['powershell', 'shell'],
        ['create', 'escritura'],
      ],
    );
  });

  test('el código de salida del comando sale de su ejecución completa', () => {
    const [shell] = comandos(t);
    assert.match(shell?.comando ?? '', /node writing-harness\/src\/cli\.ts \$p/u);
    assert.equal(shell?.codigo, 1);
  });

  test('las skills: las de la herramienta, las del registro y las rutas leídas', () => {
    assert.deepEqual(skillsCargadas(t), ['camus-writing', 'redactar-espanol', 'spanish-writing']);
    assert.deepEqual(t.skillsInvocadas, ['redactar-espanol', 'spanish-writing']);
  });

  test('el contenido de una skill cargada no cuenta como carga de otra', () => {
    assert.ok(!skillsCargadas(t).includes('fonda-writing'));
  });

  test('los metadatos: modelo, costo, duración y versión', () => {
    assert.equal(t.modelo, 'modelo-de-prueba');
    assert.deepEqual(t.costo, { valor: 1, unidad: 'solicitudes premium' });
    assert.equal(t.duracionMs, 15890);
    assert.equal(t.version, '1.0.92');
  });

  test('sin el registro de la sesión, la salida estándar alcanza para lo demás', () => {
    const solo = parsearCopilot(fixture('copilot-stdout.jsonl'), null);
    assert.deepEqual(solo.skillsInvocadas, []);
    assert.equal(solo.version, null);
    assert.equal(solo.llamadas.length, 5);
  });

  test('lo que escribió con una herramienta propia', () => {
    assert.deepEqual(escrituras(t), ['C:\\Users\\prueba\\notas.md']);
  });
});

describe('grok', () => {
  const t = parsearGrok(fixture('grok-stdout.jsonl'));

  test('la respuesta es el campo result de la última línea', () => {
    assert.match(t.respuesta ?? '', /^Quedó en/u);
  });

  test('lee las skills con read_file y escribe con write', () => {
    assert.deepEqual(skillsCargadas(t), ['redactar-espanol', 'spanish-writing']);
    assert.deepEqual(escrituras(t), [SALIDA]);
  });

  test('el código de salida viene en el JSON del resultado, como exit_code', () => {
    const [shell] = comandos(t);
    assert.match(shell?.comando ?? '', /--tono camus/u);
    assert.equal(shell?.codigo, 0);
  });

  test('los metadatos', () => {
    assert.equal(t.modelo, 'grok-de-prueba');
    assert.deepEqual(t.costo, { valor: 0.17912696, unidad: 'USD' });
    assert.equal(t.duracionMs, 110046);
    assert.equal(t.sesion, 'sesion-grok');
  });
});

describe('agy', () => {
  const completa = parsearAgy(fixture('agy-stdout.jsonl'), fixture('agy-transcripcion.jsonl'), fixture('agy-log.txt'));

  test('con la transcripción completa, cada comando trae su código', () => {
    assert.deepEqual(
      comandos(completa).map((c) => [c.comando?.replace(/^.*cli\.ts \S+/u, ''), c.codigo]),
      [
        [' --tono camus-writing', 1],
        [' --tono camus', 0],
      ],
    );
  });

  test('un mensaje del sistema no se come el resultado de una herramienta', () => {
    assert.deepEqual(
      completa.llamadas.map((l) => l.herramienta),
      ['view_file', 'view_file', 'run_command', 'write_to_file', 'run_command'],
    );
  });

  test('las skills, la escritura, la respuesta y los metadatos', () => {
    assert.deepEqual(skillsCargadas(completa), ['redactar-espanol', 'spanish-writing']);
    assert.deepEqual(escrituras(completa), [SALIDA]);
    assert.match(completa.respuesta ?? '', /^Quedó en/u);
    assert.equal(completa.sesion, 'conv-agy');
    assert.equal(completa.version, '1.1.14');
    assert.equal(completa.duracionMs, 351500);
    assert.equal(completa.costo, null);
  });

  test('sin la transcripción, sale de la salida estándar sin códigos y sin pasos repetidos', () => {
    const solo = parsearAgy(fixture('agy-stdout.jsonl'), null, null);
    assert.deepEqual(
      solo.llamadas.map((l) => [l.herramienta, l.codigo]),
      [
        ['view_file', null],
        ['run_command', null],
        ['write_to_file', null],
      ],
    );
    assert.equal(solo.version, null);
  });

  test('herramientas de agy con campo Path (read_file, write_file, edit_file): clasifica lecturas y escrituras y pasa la comprobación 4', () => {
    const variante = variantes().find((x) => x.id === 'comunicacion-formal-impersonal') ?? assert.fail('variante');
    for (const t of [
      parsearAgy(fixture('agy-path-stdout.jsonl'), null, null),
      parsearAgy(fixture('agy-path-stdout.jsonl'), fixture('agy-path-transcripcion.jsonl'), null),
    ]) {
      const lecturas = lecturasDeSkills(t);
      assert.deepEqual(lecturas.completas, ['comunicacion-formal-impersonal-writing', 'redactar-espanol', 'spanish-writing']);
      assert.deepEqual(lecturas.parciales, []);
      assert.equal(skillsDeLaVariante(variante, lecturas.completas, lecturas.parciales).estado, 'pasa');
      const esc = t.llamadas.filter((l) => l.clase === 'escritura');
      assert.deepEqual(
        esc.map((l) => [l.herramienta, l.ruta]),
        [
          ['write_file', '/tmp/pf-1/salida.md'],
          ['edit_file', '/tmp/pf-1/salida.md'],
        ],
      );
      assert.deepEqual(escrituras(t), ['/tmp/pf-1/salida.md', '/tmp/pf-1/salida.md']);
    }
    // `campo()` sigue siendo sensible a mayúsculas: solo `Path` exacto cuenta, no `PATH`.
    assert.equal(llamada('read_file', { PATH: '/home/prueba/.gemini/skills/spanish-writing/SKILL.md' }).ruta, null);
    assert.equal(llamada('write_file', { PATH: '/tmp/pf-1/salida.md' }).clase, 'otra');
  });
});

describe('codex', () => {
  // La sesión de la corrida de humo con gpt-6-luna: leyó las skills con
  // Get-Content, escribió la salida con apply_patch y midió con el verificador
  // de su copia. El registro de la sesión, el rollout de ~/.codex/sessions, es
  // la fuente principal; la salida --json es el respaldo.
  const t = parsearCodex(fixture('codex-stdout.jsonl'), fixture('codex-sesion.jsonl'));
  const staging = 'C:\\temp\\pf-00000000-0000-4000-8000-000000000001';
  const copia = `${staging}\\mix`;
  // Fixture histórica grabada antes del renombre de camus -> comunicacion-formal-impersonal.
  const camus = {
    id: 'camus',
    clase: 'tono' as const,
    skill: 'camus-writing',
    banderas: ['--tono', 'camus'],
  };

  test('la respuesta es la del final de la tarea', () => {
    assert.match(t.respuesta ?? '', /^Corregí el texto y lo guardé en `salida\.md`/u);
  });

  test('cada comando es el de dentro del shell, con su código y su carpeta', () => {
    // Codex registra el comando como [shell, "-Command", interno]. Sin
    // desenvolverlo, ninguna comprobación vería qué se leyó ni qué se midió.
    const cs = comandos(t);
    assert.equal(cs.length, 6);
    assert.ok(cs.every((c) => !/pwsh\.exe/u.test(c.comando ?? '')), 'sin la línea del shell');
    const medicion = cs.at(-1);
    assert.match(medicion?.comando ?? '', /^node writing-harness\/src\/cli\.ts \.\.\\salida\.md --tono camus;/u);
    assert.equal(medicion?.codigo, 0);
    assert.deepEqual(medicion?.entrada, { command: medicion?.comando, workdir: copia });
  });

  test('las skills que leyó y lo que escribió con apply_patch', () => {
    assert.deepEqual(skillsCargadas(t), ['camus-writing', 'redactar-espanol', 'spanish-writing']);
    // La salida de spanish-writing tenía 11 120 tokens y le llegó recortada.
    assert.deepEqual(lecturasDeSkills(t).parciales, ['spanish-writing']);
    assert.deepEqual(escrituras(t), [SALIDA]);
  });

  test('las herramientas de MCP quedan como llamadas, con su servidor', () => {
    assert.ok(t.llamadas.some((l) => l.herramienta === 'engram.mem_save' && l.clase === 'otra'));
  });

  test('la medición con el verificador de su copia pasa la comprobación 5', () => {
    assert.ok(camus !== undefined);
    assert.equal(agenteMidio(camus, t, { staging, copia }).estado, 'pasa');
  });

  test('los metadatos: modelo, versión, sesión, tokens y duración', () => {
    assert.equal(t.modelo, 'gpt-6-luna');
    assert.equal(t.version, '0.160.1');
    assert.equal(t.sesion, '00000000-0000-7000-8000-000000000001');
    assert.deepEqual(t.costo, { valor: 694512, unidad: 'tokens' });
    assert.equal(t.duracionMs, 73301);
    assert.equal(t.error, null);
  });

  test('sin el registro, la salida --json alcanza para lo demás', () => {
    const solo = parsearCodex(fixture('codex-stdout.jsonl'), null);
    assert.match(solo.respuesta ?? '', /^Corregí el texto/u);
    assert.equal(solo.sesion, '00000000-0000-7000-8000-000000000001');
    const cs = comandos(solo);
    assert.equal(cs.length, 6);
    assert.ok(cs.every((c) => !/pwsh\.exe/u.test(c.comando ?? '')), 'sin la línea del shell');
    assert.match(cs.at(-1)?.comando ?? '', /node writing-harness\/src\/cli\.ts/u);
    assert.equal(cs.at(-1)?.codigo, 0);
    assert.deepEqual(escrituras(solo), [SALIDA]);
    assert.deepEqual(solo.costo, { valor: 694512, unidad: 'tokens' });
    assert.equal(solo.modelo, null);
    assert.equal(solo.version, null);
  });

  // La revisión de T2: el respaldo por la salida --json dejaba los comandos con
  // las barras dobladas y las comillas escapadas de la línea del shell. La
  // salida los escribe con las comillas de un shell POSIX: se desarman igual.
  test('sin el registro, cada comando es el mismo que en el rollout, sin escapes', () => {
    const solo = parsearCodex(fixture('codex-stdout.jsonl'), null);
    assert.deepEqual(
      comandos(solo).map((c) => c.comando),
      comandos(t).map((c) => c.comando),
    );
    // Las mismas skills. Lo que no se sabe sin el rollout es si una lectura
    // llegó recortada: la salida --json no trae lo que vio el modelo.
    assert.deepEqual(skillsCargadas(solo), skillsCargadas(t));
    assert.deepEqual(lecturasDeSkills(solo).parciales, []);
    assert.ok(camus !== undefined);
    const midio = agenteMidio(camus, solo, { staging, copia });
    assert.equal(midio.estado, 'pasa', midio.motivo);
  });

  // La serie del 2026-10-14: codex lee con exec_command y un tope de tokens,
  // y lo que pasa del tope no le llega. Quince corridas tuvieron una lectura
  // recortada así, y contaban como skills leídas enteras.
  test('una lectura que el tope de tokens recortó es parcial', () => {
    const r = parsearCodex('', fixture('codex-truncada.jsonl'));
    assert.deepEqual(lecturasDeSkills(r), {
      completas: ['camus-writing'],
      parciales: ['adria-sola-writing', 'redactar-espanol', 'spanish-writing'],
    });
    const recortada = comandos(r).find((c) => /adria-sola-writing/u.test(c.comando ?? ''));
    assert.deepEqual(recortada?.entrada, {
      command: recortada?.comando,
      workdir: 'C:\\temp\\pf-00000000-0000-4000-8000-000000000001\\mix',
      salida_truncada: 8227,
    });
  });

  test('lo que hizo un subagente cuenta, pero la respuesta y el modelo son los del hilo principal', () => {
    // En la primera corrida de humo, codex delegó la medición en un subagente
    // que corrió con otro modelo. El subagente tiene su propio rollout; la
    // transcripción los junta, y la lectura distingue los hilos.
    const d = parsearCodex('', fixture('codex-delegada.jsonl'));
    assert.match(d.respuesta ?? '', /^Leí completa la skill Camus/u);
    assert.equal(d.modelo, 'gpt-6-luna');
    assert.equal(d.sesion, '00000000-0000-7000-8000-000000000001');
    assert.equal(d.duracionMs, 117732);
    const medicion = comandos(d).find((c) => /src\/cli\.ts/u.test(c.comando ?? ''));
    assert.match(medicion?.comando ?? '', /--tono camus$/u);
    assert.equal(medicion?.codigo, 0);
    assert.deepEqual(d.costo, { valor: 563108 + 341807, unidad: 'tokens' }, 'los tokens de los dos hilos');
    assert.ok(skillsCargadas(d).includes('spanish-writing'));
  });

  test('un rollout repetido no repite las llamadas', () => {
    const una = parsearCodex('', fixture('codex-sesion.jsonl'));
    const dos = parsearCodex('', fixture('codex-sesion.jsonl') + fixture('codex-sesion.jsonl'));
    assert.equal(dos.llamadas.length, una.llamadas.length);
  });
});

describe('claude', () => {
  const t = parsearClaude(fixture('claude-stdout.jsonl'));
  const staging = '/tmp/pf-00000000-0000-4000-8000-000000000001';
  const copia = `${staging}/mix`;
  const salidaLinux = `${staging}/salida.md`;

  test('la respuesta es el campo result de la última línea', () => {
    assert.match(t.respuesta ?? '', /^Quedó en `\/tmp\/pf-/u);
    assert.equal(t.error, null);
  });

  test('lee las skills con Read, distingue completas y parciales, y escribe con Write', () => {
    assert.deepEqual(skillsCargadas(t), ['redactar-espanol', 'spanish-writing']);
    assert.deepEqual(lecturasDeSkills(t), { completas: ['redactar-espanol'], parciales: ['spanish-writing'] });
    assert.deepEqual(escrituras(t), [salidaLinux]);
  });

  test('un Read bajo <staging>/claude-skills/.claude/skills cuenta como lectura de skill y pasa aislamiento; leer código excluido sigue fallando', () => {
    const stream = [
      { type: 'system', subtype: 'init', session_id: 'ses-stage-skills', model: 'claude-haiku-5-5' },
      {
        type: 'assistant',
        message: {
          model: 'claude-haiku-5-5',
          content: [
            {
              type: 'tool_use',
              id: '1',
              name: 'Read',
              input: { file_path: `${staging}/${CARPETA_DE_SKILLS_DE_CLAUDE}/.claude/skills/redactar-espanol/SKILL.md` },
            },
            {
              type: 'tool_use',
              id: '2',
              name: 'Read',
              input: { file_path: `${staging}/${CARPETA_DE_SKILLS_DE_CLAUDE}/.claude/skills/spanish-writing/SKILL.md` },
            },
          ],
        },
      },
      { type: 'result', subtype: 'success', is_error: false, duration_ms: 900, result: 'Listo.', session_id: 'ses-stage-skills' },
    ]
      .map((x) => JSON.stringify(x))
      .join('\n');
    const r = parsearClaude(stream);
    const lecturas = lecturasDeSkills(r);
    assert.deepEqual(lecturas, { completas: ['redactar-espanol', 'spanish-writing'], parciales: [] });
    const base = { id: 'base', clase: 'base' as const, skill: null, banderas: [] };
    assert.equal(skillsDeLaVariante(base, lecturas.completas, lecturas.parciales).estado, 'pasa');
    const ctxAisl = {
      staging,
      carpeta: '/r/mix/test-final',
      mix: '/r/mix',
      reales: ['/r/mix', '/r/mix/writing-harness'],
    };
    assert.equal(aislamiento(r, ctxAisl).estado, 'pasa');

    const conCodigoExcluido = parsearClaude(
      `${stream}\n${JSON.stringify({
        type: 'assistant',
        message: {
          model: 'claude-haiku-5-5',
          content: [
            {
              type: 'tool_use',
              id: '3',
              name: 'Read',
              input: { file_path: '/r/mix/writing-harness/scripts/prueba-final/anclas.ts' },
            },
          ],
        },
      })}\n`,
    );
    assert.equal(aislamiento(conCodigoExcluido, ctxAisl).estado, 'falla');
  });

  test('cada Bash conserva su comando y su código de salida', () => {
    assert.deepEqual(
      comandos(t).map((c) => [c.herramienta, c.codigo]),
      [
        ['Bash', 1],
        ['Bash', 0],
      ],
    );
    const base = { id: 'base', clase: 'base' as const, skill: null, banderas: [] };
    assert.equal(agenteMidio(base, t, { staging, copia }).estado, 'pasa');
  });

  test('los metadatos: modelo, costo, duración, sesión y versión', () => {
    assert.equal(t.modelo, 'claude-haiku-5-5');
    assert.deepEqual(t.costo, { valor: 0.0425, unidad: 'USD' });
    assert.equal(t.duracionMs, 48210);
    assert.equal(t.sesion, '00000000-0000-4000-8000-000000000010');
    assert.equal(t.version, '2.1.352');
  });

  test('mapea Read, Bash, Grep, Glob, Edit, Write, MultiEdit y Skill como los demás agentes', () => {
    const stream = [
      {
        type: 'system',
        subtype: 'init',
        session_id: 'ses-tools',
        model: 'claude-haiku-5-5',
      },
      {
        type: 'assistant',
        message: {
          model: 'claude-haiku-5-5',
          content: [
            { type: 'tool_use', id: '1', name: 'Read', input: { file_path: '/h/.claude/skills/redactar-espanol/SKILL.md' } },
            { type: 'tool_use', id: '2', name: 'Bash', input: { command: 'node writing-harness/src/cli.ts /tmp/s.md' } },
            { type: 'tool_use', id: '3', name: 'Grep', input: { pattern: 'raya', path: '/h/.claude/skills/spanish-writing/SKILL.md' } },
            { type: 'tool_use', id: '4', name: 'Glob', input: { pattern: '**/*.md', path: '/tmp/pf-1/mix' } },
            { type: 'tool_use', id: '5', name: 'Edit', input: { file_path: '/tmp/s.md', old_string: 'a', new_string: 'b' } },
            { type: 'tool_use', id: '6', name: 'Write', input: { file_path: '/tmp/w.md', content: 'hola' } },
            { type: 'tool_use', id: '7', name: 'MultiEdit', input: { file_path: '/tmp/m.md', edits: [{ old_string: 'x', new_string: 'y' }] } },
            { type: 'tool_use', id: '8', name: 'Skill', input: { skill: 'comunicacion-formal-impersonal-writing' } },
          ],
        },
      },
      {
        type: 'user',
        message: {
          content: [{ type: 'tool_result', tool_use_id: '2', content: 'ok', is_error: false }],
        },
        tool_use_result: { exitCode: 0 },
      },
      { type: 'result', subtype: 'success', is_error: false, duration_ms: 1200, result: 'Listo.', session_id: 'ses-tools' },
    ]
      .map((x) => JSON.stringify(x))
      .join('\n');
    const r = parsearClaude(stream);
    assert.deepEqual(
      r.llamadas.map((l) => [l.herramienta, l.clase, l.ruta, l.comando, l.skill, l.codigo]),
      [
        ['Read', 'otra', '/h/.claude/skills/redactar-espanol/SKILL.md', null, null, null],
        ['Bash', 'shell', null, 'node writing-harness/src/cli.ts /tmp/s.md', null, 0],
        ['Grep', 'otra', '/h/.claude/skills/spanish-writing/SKILL.md', null, null, null],
        ['Glob', 'otra', '/tmp/pf-1/mix', null, null, null],
        ['Edit', 'escritura', '/tmp/s.md', null, null, null],
        ['Write', 'escritura', '/tmp/w.md', null, null, null],
        ['MultiEdit', 'escritura', '/tmp/m.md', null, null, null],
        ['Skill', 'skill', null, null, 'comunicacion-formal-impersonal-writing', null],
      ],
    );
    assert.deepEqual(escrituras(r), ['/tmp/s.md', '/tmp/w.md', '/tmp/m.md']);
    assert.deepEqual(lecturasDeSkills(r), {
      completas: ['comunicacion-formal-impersonal-writing', 'redactar-espanol'],
      parciales: ['spanish-writing'],
    });
  });

  test('el modelo sale de system/init y del mensaje assistant', () => {
    const soloInit = parsearClaude('{"type":"system","subtype":"init","model":"claude-haiku-5-5","session_id":"s1"}\n');
    assert.equal(soloInit.modelo, 'claude-haiku-5-5');
    const soloAssistant = parsearClaude('{"type":"assistant","message":{"model":"claude-haiku-5-5","content":[]}}\n');
    assert.equal(soloAssistant.modelo, 'claude-haiku-5-5');
    const refinado = parsearClaude(
      '{"type":"system","subtype":"init","model":"haiku","session_id":"s2"}\n' +
        '{"type":"assistant","message":{"model":"claude-haiku-5-5","content":[]}}\n',
    );
    assert.equal(refinado.modelo, 'claude-haiku-5-5');
  });

  test('la salida estándar es la fuente principal; si viene vacía, cae a la transcripción', () => {
    const respaldo = parsearClaude('', fixture('claude-stdout.jsonl'));
    assert.equal(respaldo.modelo, 'claude-haiku-5-5');
    assert.equal(respaldo.llamadas.length, 5);
  });
});

describe('el comando de dentro del shell de codex', () => {
  test('un shell de verdad, en arreglo o en una línea, entrega lo de adentro', () => {
    assert.equal(comandoDeCodex(['C:\\Program Files\\PowerShell\\7\\pwsh.exe', '-NoProfile', '-Command', 'Get-Content a']), 'Get-Content a');
    assert.equal(comandoDeCodex(['/bin/bash', '-lc', 'cat a']), 'cat a');
    assert.equal(comandoDeCodex(['cmd.exe', '/c', 'type a']), 'type a');
    assert.equal(comandoDeCodex(`/usr/bin/zsh -lc 'cat "a b"'`), 'cat "a b"');
    assert.equal(comandoDeCodex(String.raw`"C:\\x\\powershell.exe" -Command "Get-Content \"C:\\a b\""`), String.raw`Get-Content "C:\a b"`);
  });

  // La revisión de T2: cualquier programa terminado en «sh» seguido de -c
  // pasaba por un shell, y se tiraba la mitad del comando.
  test('ssh, push o git con -c no son un shell: el comando queda entero', () => {
    assert.equal(comandoDeCodex(['ssh', '-c', 'aes256-ctr', 'host']), 'ssh -c aes256-ctr host');
    assert.equal(comandoDeCodex(['git', 'push', '-c', 'x']), 'git push -c x');
    assert.equal(comandoDeCodex(['git', '-c', 'core.x=1', 'status']), 'git -c core.x=1 status');
    assert.equal(comandoDeCodex('ssh -c aes256-ctr host'), 'ssh -c aes256-ctr host');
    assert.equal(comandoDeCodex('/usr/bin/push -c x'), '/usr/bin/push -c x');
    assert.equal(comandoDeCodex('bash -x script.sh'), 'bash -x script.sh', 'un shell sin la bandera del comando');
  });
});

describe('las líneas de comando', () => {
  const ctx = {
    prompt: 'Corrige el texto de `a` y guarda el resultado en `b`.',
    archivoPrompt: join('staging', 'prompt.txt'),
    sesion: '11111111-2222-4333-8444-555555555555',
    cwd: join('repos', 'mix'),
    limiteMin: 40,
    staging: 'staging',
    engram: 'prueba-final-20261006-000000-copilot-base',
  };

  test('cada corrida lleva su proyecto de Engram en el entorno', () => {
    const env = entornoDeLaCorrida(ctx.engram);
    assert.equal(env.ENGRAM_PROJECT, ctx.engram);
    assert.equal(env.PATH, process.env.PATH, 'el resto del entorno sigue igual');
  });

  test('copilot recibe su modelo, el prompt como argumento y la sesión que se le fija', () => {
    assert.deepEqual(AGENTES.copilot?.argumentos(ctx), [
      '--model',
      MODELO_DE_COPILOT,
      '-p',
      ctx.prompt,
      '--allow-all-tools',
      '--allow-all-paths',
      '--no-ask-user',
      '--output-format',
      'json',
      '--session-id',
      ctx.sesion,
    ]);
  });

  test('grok lee el prompt de un archivo', () => {
    assert.deepEqual(AGENTES.grok?.argumentos(ctx), [
      '--prompt-file',
      ctx.archivoPrompt,
      '--cwd',
      ctx.cwd,
      '--always-approve',
      '--output-format',
      'streaming-messages-json',
      '--session-id',
      ctx.sesion,
    ]);
  });

  test('agy lleva su modelo, el límite como su propio tiempo de espera y el prompt al final', () => {
    // El analizador de opciones de agy deja de leer opciones en el primer
    // argumento que no lo es, así que el prompt va último.
    assert.deepEqual(AGENTES.agy?.argumentos(ctx), [
      '--model',
      MODELO_DE_AGY,
      '--output-format',
      'stream-json',
      '--dangerously-skip-permissions',
      '--print-timeout',
      '40m',
      '--log-file',
      join('staging', 'agy.log'),
      '-p',
      ctx.prompt,
    ]);
  });

  test('claude corre con su modelo, salida stream-json, aislamiento sin mover credenciales, skills en staging y el prompt al final', () => {
    assert.equal(CARPETA_DE_SKILLS_DE_CLAUDE, 'claude-skills');
    assert.equal(carpetaDeSkillsDeClaude(ctx), join(ctx.staging, 'claude-skills'));
    assert.deepEqual(AGENTES.claude?.argumentos(ctx), [
      '--model',
      MODELO_DE_CLAUDE,
      '--effort',
      ESFUERZO_DE_CLAUDE,
      '--output-format',
      'stream-json',
      '--verbose',
      '--session-id',
      ctx.sesion,
      '--dangerously-skip-permissions',
      '--add-dir',
      ctx.staging,
      '--add-dir',
      join(ctx.staging, 'claude-skills'),
      '--mcp-config',
      '{"mcpServers":{}}',
      '--strict-mcp-config',
      '--setting-sources',
      'project,local',
      '-p',
      ctx.prompt,
    ]);
    assert.equal(AGENTES.claude?.ejecutable, 'claude');
    assert.deepEqual(AGENTES.claude?.version, ['--version']);
    assert.equal(AGENTES.claude?.log(ctx), null);
    assert.equal(typeof AGENTES.claude?.preparar, 'function');
  });

  test('claude preparar copia exactamente las skills declaradas desde ~/.claude/skills, byte a byte, sin tocar plugins ni credenciales', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-claude-skills-'));
    try {
      const home = join(raiz, 'home');
      const staging = join(raiz, 'pf-1');
      mkdirSync(staging, { recursive: true });
      const origen = join(home, '.claude', 'skills');
      mkdirSync(origen, { recursive: true });

      const declaradas = skillNames();
      const rastreadas = archivosRastreados(REPO_ROOT);
      assert.ok(rastreadas !== null);
      const dirsRastreadas = [...new Set(skillsDelArnes(rastreadas).map((r) => r.split('/')[0] as string))].sort();
      assert.deepEqual(declaradas, dirsRastreadas, 'skillNames() coincide con las carpetas que compara instaladas.ts');

      // Poblar cada skill declarada con bytes propios (distintos a los del repo)
      // para probar que se copia la instalada y no la del repositorio.
      const esperado = new Map<string, Buffer>();
      for (let i = 0; i < declaradas.length; i++) {
        const s = declaradas[i] as string;
        const contenido = Buffer.from(`---\nname: ${s}\n---\r\nCopia instalada ${i}.\r\n`);
        if (i === 0) {
          // Probar también una skill instalada como enlace simbólico.
          const realDir = join(raiz, 'enlazada', s);
          mkdirSync(join(realDir, 'references'), { recursive: true });
          const ref = Buffer.from('Referencia instalada enlazada.\n');
          writeFileSync(join(realDir, 'SKILL.md'), contenido);
          writeFileSync(join(realDir, 'references', 'patrones.md'), ref);
          symlinkSync(realDir, join(origen, s), 'junction');
          esperado.set(`${s}/SKILL.md`, contenido);
          esperado.set(`${s}/references/patrones.md`, ref);
        } else {
          mkdirSync(join(origen, s), { recursive: true });
          writeFileSync(join(origen, s, 'SKILL.md'), contenido);
          esperado.set(`${s}/SKILL.md`, contenido);
        }
      }

      // Entradas que NO deben copiarse ni tocarse.
      mkdirSync(join(origen, 'skill-ajena'), { recursive: true });
      writeFileSync(join(origen, 'skill-ajena', 'SKILL.md'), 'no es del arnés\n');
      mkdirSync(join(home, '.claude', 'plugins', 'synced', 'atenas-writing'), { recursive: true });
      writeFileSync(join(home, '.claude', 'plugins', 'synced', 'atenas-writing', 'SKILL.md'), 'sincronizada vieja\n');
      writeFileSync(join(home, '.claude', '.credentials.json'), '{"secret":"no-tocar"}\n');

      const local = { ...ctx, staging };
      const limpiar = AGENTES.claude?.preparar?.(home, local);
      assert.equal(typeof limpiar, 'function');

      const destino = join(staging, 'claude-skills', '.claude', 'skills');
      assert.deepEqual(readdirSync(destino).sort(), [...declaradas].sort());
      assert.equal(existsSync(join(destino, 'skill-ajena')), false);
      assert.equal(existsSync(join(destino, 'atenas-writing')), false);
      assert.equal(existsSync(join(staging, 'claude-skills', '.claude', 'plugins')), false);
      assert.equal(existsSync(join(staging, 'claude-skills', '.claude', '.credentials.json')), false);
      assert.equal(lstatSync(join(destino, declaradas[0] as string)).isSymbolicLink(), false, 'los enlaces se copian como archivos reales');

      for (const [rel, bytes] of esperado) {
        const copiado = readFileSync(join(destino, ...rel.split('/')));
        assert.ok(copiado.equals(bytes), `bytes distintos en ${rel}`);
      }

      // Deshacer limpia staging/claude-skills y es idempotente sin tocar home.
      (limpiar as () => void)();
      assert.equal(existsSync(join(staging, 'claude-skills')), false);
      (limpiar as () => void)();
      assert.equal(readFileSync(join(home, '.claude', '.credentials.json'), 'utf8'), '{"secret":"no-tocar"}\n');
      assert.equal(readFileSync(join(home, '.claude', 'plugins', 'synced', 'atenas-writing', 'SKILL.md'), 'utf8'), 'sincronizada vieja\n');
      assert.equal(readFileSync(join(origen, 'skill-ajena', 'SKILL.md'), 'utf8'), 'no es del arnés\n');

      // Si falta una skill declarada, falla y no deja copia parcial.
      const destinoFalla = join(staging, 'falla-skills');
      assert.throws(() => prepararSkillsDeClaude(origen, destinoFalla, ['redactar-espanol', 'no-existe']), /no-existe/u);
      assert.equal(existsSync(destinoFalla), false);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  test('agenteReal prepara claude-skills antes de lanzar claude y lo borra al recoger', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-claude-real-'));
    try {
      const home = join(raiz, 'home');
      const staging = join(raiz, 'pf-1');
      const cwd = join(staging, 'mix');
      mkdirSync(cwd, { recursive: true });
      const origen = join(home, '.claude', 'skills');
      for (const s of skillNames()) {
        const dir = join(origen, s);
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'SKILL.md'), `# ${s}\n`);
      }
      const marca = join(staging, 'vio-skills.txt');
      const script = [
        `const fs = require('fs');`,
        `const path = require('path');`,
        `const idx = process.argv.lastIndexOf('--add-dir');`,
        `const dir = idx >= 0 ? process.argv[idx + 1] : '';`,
        `const skills = fs.readdirSync(path.join(dir, '.claude', 'skills')).sort();`,
        `fs.writeFileSync(${JSON.stringify(marca)}, JSON.stringify(skills));`,
        `console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'ok', session_id: 's-1' }));`,
      ].join(' ');
      const def = AGENTES.claude as DefinicionDeAgente;
      const a = agenteReal(def, { comando: process.execPath, prefijo: ['-e', script, '--'] }, { home, version: '2.1.352' });
      const local = { ...ctx, staging, cwd, sesion: 's-1' };
      const l = await a.lanzar(local);
      assert.equal(l.codigo, 0, l.stderr);
      assert.deepEqual(JSON.parse(readFileSync(marca, 'utf8')), skillNames());
      assert.equal(existsSync(join(staging, 'claude-skills')), true, 'sigue presente hasta recoger');
      const t = a.recoger(local, l);
      assert.equal(t.respuesta, 'ok');
      assert.equal(existsSync(join(staging, 'claude-skills')), false, 'al recoger se borra para no publicarlo');
      assert.equal(dirname(marca), staging);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  test('los modelos fijados y los agentes que corren sin bandera de modelo', () => {
    assert.deepEqual(Object.keys(AGENTES), ['copilot', 'grok', 'agy', 'codex', 'claude']);
    assert.equal(MODELO_DE_COPILOT, 'auto');
    assert.equal(MODELO_DE_CODEX, 'gpt-6-luna');
    assert.equal(MODELO_DE_AGY, 'gemini-4-hydrogen-medium');
    assert.equal(MODELO_DE_CLAUDE, 'claude-haiku-5-5');
    // El esfuerzo lo eligió el usuario (L167): extra alto en los dos.
    assert.equal(ESFUERZO_DE_CLAUDE, 'xhigh');
    assert.equal(ESFUERZO_DE_CODEX, 'xhigh');
    for (const id of ['grok'] as const) {
      const args = AGENTES[id]?.argumentos(ctx) ?? [];
      assert.ok(!args.includes('--model') && !args.includes('-m'), `${id} no debe fijar modelo`);
    }
  });

  test('solo claude declara shell con cwd persistente y lo marca en su transcripción', () => {
    assert.equal(AGENTES.claude?.cwdPersistente, true);
    assert.equal(parsearClaude(fixture('claude-stdout.jsonl')).cwdPersistente, true);
    for (const id of ['copilot', 'grok', 'agy', 'codex'] as const) {
      assert.notEqual(AGENTES[id]?.cwdPersistente, true, `${id} no debe asumir cwd persistente`);
    }
    assert.notEqual(parsearCodex(fixture('codex-stdout.jsonl'), fixture('codex-sesion.jsonl')).cwdPersistente, true);
    assert.notEqual(parsearCopilot(fixture('copilot-stdout.jsonl'), fixture('copilot-eventos.jsonl')).cwdPersistente, true);
  });

  test('skillsDeAgy elige ~/.gemini/skills cuando existe y ~/.gemini/config/skills cuando no', () => {
    const home = join('home', 'prueba');
    const esperadoLinux = join(home, '.gemini', 'skills');
    const esperadoWindows = join(home, '.gemini', 'config', 'skills');
    assert.equal(
      skillsDeAgy(home, (p) => p === esperadoLinux),
      esperadoLinux,
    );
    assert.equal(
      skillsDeAgy(home, () => false),
      esperadoWindows,
    );
  });

  test('la ruta de transcripción y estado propio de claude en Linux y Windows', () => {
    assert.equal(carpetaDeProyectoDeClaude('/home/diego/tmp/pf-1/mix'), '-home-diego-tmp-pf-1-mix');
    assert.equal(
      carpetaDeProyectoDeClaude('C:\\Users\\diego\\AppData\\Local\\Temp\\pf-1\\mix'),
      'C--Users-diego-AppData-Local-Temp-pf-1-mix',
    );
    assert.equal(carpetaDeProyectoDeClaude('/tmp/a.b_c d'), '-tmp-a-b-c-d');
    const home = join('home', 'prueba');
    const ctxLinux = { ...ctx, cwd: '/tmp/pf-1/mix' };
    assert.equal(
      AGENTES.claude?.transcripcion(home, ctxLinux, ''),
      join(home, '.claude', 'projects', '-tmp-pf-1-mix', `${ctx.sesion}.jsonl`),
    );
    assert.deepEqual(AGENTES.claude?.estadoPropio(home, ctxLinux, null), [
      join(home, '.claude', 'projects', '-tmp-pf-1-mix'),
    ]);
    const ctxWin = { ...ctx, cwd: 'C:\\temp\\pf-1\\mix' };
    assert.equal(
      AGENTES.claude?.transcripcion(home, ctxWin, ''),
      join(home, '.claude', 'projects', 'C--temp-pf-1-mix', `${ctx.sesion}.jsonl`),
    );
  });

  test('codex corre con su modelo, sin repositorio git, con la carpeta de la corrida escribible y el prompt al final', () => {
    // La sandbox workspace-write con --add-dir: en la corrida de humo, codex
    // leyó la skill, corrió node y escribió en la carpeta de la corrida, fuera de
    // su carpeta de trabajo. La entrada estándar está cerrada, así que el
    // prompt va como argumento.
    assert.deepEqual(AGENTES.codex?.argumentos(ctx), [
      'exec',
      '-m',
      MODELO_DE_CODEX,
      '-c',
      `model_reasoning_effort="${ESFUERZO_DE_CODEX}"`,
      '--disable',
      'multi_agent',
      '--disable',
      'apps',
      '--json',
      '--skip-git-repo-check',
      '-C',
      ctx.cwd,
      '--add-dir',
      ctx.staging,
      '-s',
      'workspace-write',
      '-c',
      'approval_policy="never"',
      '-c',
      'windows.sandbox="elevated"',
      ctx.prompt,
    ]);
  });

  // La serie del 2026-10-14: codex corría con el ~/.codex del usuario. Sus
  // instrucciones globales metían «Key Learnings» en las respuestas y su
  // servidor de Engram escribía en el Engram real. Cada corrida tiene ahora un
  // CODEX_HOME propio, fuera de la carpeta que se publica. En la segunda serie,
  // con el hogar en el directorio temporal, codex se negó a crear sus binarios
  // auxiliares ahí: el hogar va ahora en una carpeta propia del usuario.
  test('codex corre con un CODEX_HOME propio, fuera de la carpeta de la corrida y del directorio temporal', () => {
    const home = join('home', 'prueba');
    const hogar = hogarDeCodex(home, ctx);
    assert.deepEqual(AGENTES.codex?.variables?.(home, ctx), { CODEX_HOME: hogar });
    assert.equal(raizDeHogaresDeCodex(home), join(home, '.cache', 'prueba-final', 'codex'));
    assert.equal(hogar, join(raizDeHogaresDeCodex(home), 'staging'), 'con el nombre de la carpeta de la corrida');
    assert.ok(!hogar.startsWith(`${ctx.staging}${sep}`), 'lo de la corrida se publica, y el hogar lleva la credencial');
    assert.ok(!hogarDeCodex(homedir(), ctx).startsWith(tmpdir()), 'codex no crea sus binarios auxiliares bajo el directorio temporal');
    for (const id of ['copilot', 'grok', 'agy', 'claude']) assert.equal(AGENTES[id]?.variables, undefined, id);
  });

  /** Un ~/.codex de mentira, con lo que tiene el de verdad. */
  function codexReal(raiz: string): string {
    const real = join(raiz, 'real');
    mkdirSync(join(real, '.sandbox'), { recursive: true });
    mkdirSync(join(real, '.sandbox-bin'));
    mkdirSync(join(real, '.sandbox-secrets'));
    mkdirSync(join(real, 'sessions'));
    writeFileSync(join(real, 'auth.json'), 'credencial');
    writeFileSync(join(real, 'cap_sid'), '{"workspace_by_cwd":{}}');
    writeFileSync(join(real, '.sandbox', 'setup_marker.json'), '{}');
    writeFileSync(join(real, '.sandbox', 'deny_read_acl_state.json'), '{"principals":{}}');
    writeFileSync(join(real, '.sandbox', 'sandbox.2026-10-14.log'), 'del usuario\n');
    writeFileSync(join(real, '.sandbox-bin', 'codex-command-runner.exe'), 'binario');
    writeFileSync(join(real, '.sandbox-secrets', 'usuarios.json'), '{}');
    writeFileSync(join(real, 'AGENTS.md'), '## Key Learnings');
    writeFileSync(join(real, 'config.toml'), '[mcp_servers.engram]');
    return real;
  }

  // En la segunda serie, las quince corridas compartían por enlaces el estado
  // de la sandbox y el `cap_sid` del usuario. Sus preparaciones de la sandbox
  // escribían el mismo `deny_read_acl_state.json` a la vez, una lo leyó vacío
  // («EOF while parsing»), los comandos colgaron hasta tres minutos y tres
  // corridas no entregaron nada.
  test('el hogar de codex tiene la sesión, una sandbox propia y los binarios del usuario, y nada más', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-hogar-'));
    try {
      const real = codexReal(raiz);
      const hogar = join(raiz, 'pf-1');

      const limpiar = prepararHogarDeCodex(real, hogar);
      assert.deepEqual(readdirSync(hogar).sort(), [MARCA_DEL_HOGAR, '.sandbox', '.sandbox-bin', '.sandbox-secrets', 'auth.json', 'cap_sid'].sort());
      // La sandbox es propia: el marcador de la instalación, sin el estado de
      // las ACL de otra corrida ni los registros del usuario.
      assert.equal(lstatSync(join(hogar, '.sandbox')).isSymbolicLink(), false);
      assert.deepEqual(readdirSync(join(hogar, '.sandbox')), ['setup_marker.json']);
      // `cap_sid` es una copia: codex anota ahí un SID por carpeta de trabajo.
      writeFileSync(join(hogar, 'cap_sid'), '{"workspace_by_cwd":{"c:/pf-1":"S-1"}}');
      assert.equal(readFileSync(join(real, 'cap_sid'), 'utf8'), '{"workspace_by_cwd":{}}');
      // Los binarios y los usuarios de la sandbox se comparten: solo se leen.
      assert.equal(lstatSync(join(hogar, '.sandbox-bin')).isSymbolicLink(), true);
      assert.equal(lstatSync(join(hogar, '.sandbox-secrets')).isSymbolicLink(), true);
      // La sesión es el mismo archivo: lo que codex renueve ahí lo ve el usuario.
      assert.equal(readFileSync(join(hogar, 'auth.json'), 'utf8'), 'credencial');
      writeFileSync(join(hogar, 'auth.json'), 'renovada');
      assert.equal(readFileSync(join(real, 'auth.json'), 'utf8'), 'renovada');

      limpiar();
      assert.equal(existsSync(hogar), false);
      limpiar();
      assert.equal(readFileSync(join(real, 'auth.json'), 'utf8'), 'renovada');
      assert.deepEqual(readdirSync(join(real, '.sandbox')).sort(), ['deny_read_acl_state.json', 'sandbox.2026-10-14.log', 'setup_marker.json']);
      assert.deepEqual(readdirSync(join(real, '.sandbox-bin')), ['codex-command-runner.exe'], 'borrar el hogar no entra en los binarios reales');
      assert.deepEqual(readdirSync(join(real, '.sandbox-secrets')), ['usuarios.json']);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  test('al deshacer el hogar, el registro de su sandbox queda en la carpeta de la corrida', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-hogar-'));
    try {
      const real = codexReal(raiz);
      const hogar = join(raiz, 'pf-1');
      mkdirSync(join(raiz, 'staging'));
      const registro = join(raiz, 'staging', 'codex-sandbox.log');
      const limpiar = prepararHogarDeCodex(real, hogar, { registro });
      writeFileSync(join(hogar, '.sandbox', 'sandbox.2026-10-14.log'), 'setup error: apply deny-read ACLs\n');
      limpiar();
      assert.equal(readFileSync(registro, 'utf8'), 'setup error: apply deny-read ACLs\n');
      assert.equal(existsSync(hogar), false);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  /** Una sesión sintética de codex, con la fecha de su última renovación. No lleva credenciales reales. */
  const sesion = (fecha: string) => JSON.stringify({ tokens: { access_token: `falso-${fecha}` }, last_refresh: fecha });
  /** Codex renueva la sesión de un hogar reemplazando el archivo: el enlace con la del usuario se rompe. */
  const reemplazar = (hogar: string, contenido: string) => {
    unlinkSync(join(hogar, 'auth.json'));
    writeFileSync(join(hogar, 'auth.json'), contenido);
  };

  test('una credencial que codex reemplazó en el hogar vuelve al usuario, si nadie la cambió antes', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-hogar-'));
    try {
      const real = join(raiz, 'real');
      mkdirSync(real);
      const auth = join(real, 'auth.json');
      writeFileSync(auth, sesion('2026-10-14T10:00:00Z'));
      const hogar = join(raiz, 'pf-1');

      let limpiar = prepararHogarDeCodex(real, hogar);
      reemplazar(hogar, sesion('2026-10-14T11:00:00Z'));
      limpiar();
      assert.equal(readFileSync(auth, 'utf8'), sesion('2026-10-14T11:00:00Z'));
      assert.equal(existsSync(hogar), false);

      // Si el usuario la renovó después, la suya, más nueva, gana.
      limpiar = prepararHogarDeCodex(real, hogar);
      reemplazar(hogar, sesion('2026-10-14T12:00:00Z'));
      unlinkSync(auth);
      writeFileSync(auth, sesion('2026-10-14T13:00:00Z'));
      limpiar();
      assert.equal(readFileSync(auth, 'utf8'), sesion('2026-10-14T13:00:00Z'));
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  // La tercera revisión: las corridas en paralelo enlazan la misma sesión. Si
  // dos la renuevan reemplazando el archivo, cada renovada queda en su hogar, y
  // volvía al usuario solo la primera que se deshacía, aunque fuera la más vieja.
  test('si dos corridas en paralelo renuevan la sesión, al usuario le queda la más nueva, en cualquier orden', () => {
    for (const orden of [
      ['a', 'b'],
      ['b', 'a'],
    ]) {
      const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-hogar-'));
      try {
        const real = join(raiz, 'real');
        mkdirSync(real);
        const auth = join(real, 'auth.json');
        writeFileSync(auth, sesion('2026-10-14T10:00:00Z'));
        const limpiar: Record<string, () => void> = {
          a: prepararHogarDeCodex(real, join(raiz, 'pf-a')),
          b: prepararHogarDeCodex(real, join(raiz, 'pf-b')),
        };
        reemplazar(join(raiz, 'pf-a'), sesion('2026-10-14T11:00:00Z'));
        reemplazar(join(raiz, 'pf-b'), sesion('2026-10-14T12:00:00Z'));
        for (const c of orden) limpiar[c]?.();
        assert.equal(readFileSync(auth, 'utf8'), sesion('2026-10-14T12:00:00Z'), orden.join(' y '));
      } finally {
        rmSync(raiz, { recursive: true, force: true });
      }
    }
  });

  test('la sesión de una corrida, más vieja que la del usuario, nunca la pisa', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-hogar-'));
    try {
      const real = join(raiz, 'real');
      mkdirSync(real);
      const auth = join(real, 'auth.json');
      writeFileSync(auth, sesion('2026-10-14T10:00:00Z'));
      const hogar = join(raiz, 'pf-1');
      const limpiar = prepararHogarDeCodex(real, hogar);
      reemplazar(hogar, sesion('2026-10-14T11:00:00Z'));
      writeFileSync(auth, sesion('2026-10-14T12:00:00Z'));
      limpiar();
      assert.equal(readFileSync(auth, 'utf8'), sesion('2026-10-14T12:00:00Z'));
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  test('sin una fecha de renovación legible, decide la fecha de modificación de los archivos', () => {
    for (const [corrida, usuario, gana] of [
      [2000, 1000, 'de la corrida'],
      [1000, 2000, 'del usuario'],
    ] as const) {
      const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-hogar-'));
      try {
        const real = join(raiz, 'real');
        mkdirSync(real);
        const auth = join(real, 'auth.json');
        writeFileSync(auth, 'vieja');
        const hogar = join(raiz, 'pf-1');
        const limpiar = prepararHogarDeCodex(real, hogar);
        reemplazar(hogar, 'de la corrida');
        writeFileSync(auth, 'del usuario');
        const fecha = (s: number) => new Date(Date.UTC(2026, 9, 14) + s * 1000);
        utimesSync(join(hogar, 'auth.json'), fecha(corrida), fecha(corrida));
        utimesSync(auth, fecha(usuario), fecha(usuario));
        limpiar();
        assert.equal(readFileSync(auth, 'utf8'), gana);
      } finally {
        rmSync(raiz, { recursive: true, force: true });
      }
    }
  });

  // R4-001 de la tercera revisión: si borrar el hogar fallaba, deshacerlo
  // quedaba anotado como hecho y nadie volvía a intentarlo.
  test('un hogar que no se pudo borrar se vuelve a intentar al deshacerlo otra vez', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-hogar-'));
    try {
      const real = codexReal(raiz);
      const hogar = join(raiz, 'pf-1');
      let intentos = 0;
      const limpiar = prepararHogarDeCodex(real, hogar, {
        borrar: (h) => {
          intentos += 1;
          if (intentos === 1) throw Object.assign(new Error('EBUSY: resource busy or locked'), { code: 'EBUSY' });
          rmSync(h, { recursive: true, force: true });
        },
      });
      assert.throws(limpiar, /EBUSY/u);
      assert.equal(existsSync(hogar), true);
      limpiar();
      assert.equal(existsSync(hogar), false);
      limpiar();
      assert.equal(intentos, 2);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  // La revisión de 0c798fc: el hogar lleva la credencial, y se borraba al
  // recoger o al salir el proceso, pero no si la serie se caía o la mataban
  // sin aviso. La serie siguiente barre lo que quedó.
  describe('barrer los hogares que dejó una serie anterior', () => {
    const id = (n: number) => `pf-00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    const VIVO = 4242;
    const vivo = (pid: number) => pid === VIVO;
    const viejo = new Date(Date.now() - 60 * 60 * 1000);
    const marcar = (hogar: string, pid: number) => writeFileSync(join(hogar, MARCA_DEL_HOGAR), JSON.stringify({ pid }));

    test('borra solo los hogares de un proceso que ya no corre, y nunca entra en las carpetas reales', () => {
      const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-barrido-'));
      try {
        const real = codexReal(raiz);
        const hogares = join(raiz, 'hogares');
        mkdirSync(hogares);
        // De una serie que se cayó: su proceso ya no corre.
        prepararHogarDeCodex(real, join(hogares, id(1)));
        marcar(join(hogares, id(1)), 999_999);
        // De una serie que sigue corriendo.
        prepararHogarDeCodex(real, join(hogares, id(2)));
        marcar(join(hogares, id(2)), VIVO);
        // Sin marca y viejo: se cayó antes de anotar su proceso.
        mkdirSync(join(hogares, id(3)));
        utimesSync(join(hogares, id(3)), viejo, viejo);
        // Sin marca y recién creado: puede ser de una serie que está arrancando.
        mkdirSync(join(hogares, id(4)));
        // Lo que no tiene el nombre de un hogar de la prueba no se toca nunca.
        const ajenos = ['otra-cosa', 'pf-1', `${id(5)}-codex`, id(6).toUpperCase()];
        for (const otro of ajenos) {
          mkdirSync(join(hogares, otro));
          marcar(join(hogares, otro), 999_999);
          utimesSync(join(hogares, otro), viejo, viejo);
        }
        writeFileSync(join(hogares, id(7)), 'un archivo, no una carpeta');

        const borrados = barrerHogaresDeCodex(hogares, vivo);
        assert.deepEqual(borrados.sort(), [join(hogares, id(1)), join(hogares, id(3))]);
        assert.deepEqual(readdirSync(hogares).sort(), [id(2), id(4), id(7), ...ajenos].sort());
        assert.deepEqual(readdirSync(join(real, '.sandbox-bin')), ['codex-command-runner.exe'], 'el barrido no entra en los binarios reales');
        assert.deepEqual(readdirSync(join(real, '.sandbox-secrets')), ['usuarios.json']);
        assert.equal(readFileSync(join(real, 'auth.json'), 'utf8'), 'credencial');
      } finally {
        rmSync(raiz, { recursive: true, force: true });
      }
    });

    test('sin la carpeta de hogares no hay nada que barrer', () => {
      assert.deepEqual(barrerHogaresDeCodex(join(tmpdir(), 'no-existe-prueba-final'), vivo), []);
    });

    test('codex barre su propia carpeta de hogares, y los otros agentes no barren nada', () => {
      const home = mkdtempSync(join(tmpdir(), 'prueba-final-home-'));
      try {
        const hogares = raizDeHogaresDeCodex(home);
        mkdirSync(join(hogares, id(1)), { recursive: true });
        marcar(join(hogares, id(1)), 999_999_999);
        assert.deepEqual(AGENTES.codex?.barrer?.(home), [join(hogares, id(1))]);
        assert.equal(existsSync(join(hogares, id(1))), false);
        for (const a of ['copilot', 'grok', 'agy', 'claude']) assert.equal(AGENTES[a]?.barrer, undefined, a);
      } finally {
        rmSync(home, { recursive: true, force: true });
      }
    });

    test('el proceso que corre se reconoce por su pid', () => {
      assert.equal(procesoVivo(process.pid), true);
      assert.equal(procesoVivo(999_999_999), false);
    });
  });

  test('un agente real recibe sus variables y deshace lo preparado al recoger, aunque la lectura falle', async () => {
    const limpiados: string[] = [];
    const def: DefinicionDeAgente = {
      ...(AGENTES.grok as DefinicionDeAgente),
      id: 'falso',
      argumentos: () => [],
      transcripcion: () => null,
      variables: (home, c) => ({ PRUEBA_HOGAR: `${home}|${c.staging}-falso` }),
      preparar: (_home, c) => () => {
        limpiados.push(c.sesion);
      },
      parsear: () => {
        throw new Error('lectura rota');
      },
    };
    const e = { comando: process.execPath, prefijo: ['-e', 'process.stdout.write(process.env.PRUEBA_HOGAR + "|" + process.env.ENGRAM_PROJECT)'] };
    const a = agenteReal(def, e, { home: 'casa', version: null });
    const local = { ...ctx, cwd: tmpdir() };
    const l = await a.lanzar(local);
    assert.equal(l.stdout, `casa|staging-falso|${ctx.engram}`);
    assert.deepEqual(limpiados, []);
    assert.throws(() => a.recoger(local, l), /lectura rota/u);
    assert.deepEqual(limpiados, [ctx.sesion]);
  });

  // R4-001 de la tercera revisión: en Windows, borrar el hogar puede fallar
  // con EBUSY o EPERM, y esa excepción reemplazaba la transcripción ya leída.
  test('si deshacer lo preparado falla al recoger, la transcripción se conserva y deshacerlo queda pendiente', async () => {
    const avisos: string[] = [];
    let intentos = 0;
    const def: DefinicionDeAgente = {
      ...(AGENTES.grok as DefinicionDeAgente),
      id: 'falso',
      argumentos: () => [],
      transcripcion: () => null,
      preparar: () => () => {
        intentos += 1;
        if (intentos === 1) throw Object.assign(new Error('EBUSY: resource busy or locked'), { code: 'EBUSY' });
      },
      parsear: () => ({ ...vacia(), respuesta: 'leída' }),
    };
    const e = { comando: process.execPath, prefijo: ['-e', ''] };
    const a = agenteReal(def, e, { home: 'casa', version: null, avisar: (m) => avisos.push(m) });
    const local = { ...ctx, cwd: tmpdir() };
    const l = await a.lanzar(local);
    assert.equal(a.recoger(local, l).respuesta, 'leída');
    assert.equal(intentos, 1);
    assert.equal(avisos.length, 1);
    assert.match(avisos[0] ?? '', /EBUSY/u);
    // Sigue pendiente: lo reintenta la salida del proceso o una señal, una vez.
    alRecibirSenal('SIGINT');
    assert.equal(intentos, 2);
    alRecibirSenal('SIGINT');
    assert.equal(intentos, 2);
  });

  // La revisión de 0c798fc: lo preparado se deshacía al salir el proceso, pero
  // no con Ctrl+C ni con SIGTERM. Ahora lo deshace quien llama a `preparar`,
  // para cualquier agente: al recoger, al salir y al recibir una señal.
  test('una señal deshace lo que no se recogió y da el código de la señal', async () => {
    const limpiados: string[] = [];
    const def: DefinicionDeAgente = {
      ...(AGENTES.grok as DefinicionDeAgente),
      id: 'falso',
      argumentos: () => [],
      transcripcion: () => null,
      preparar: (_home, c) => () => {
        limpiados.push(c.sesion);
      },
      parsear: () => vacia(),
    };
    const a = agenteReal(def, { comando: process.execPath, prefijo: ['-e', ''] }, { home: 'casa', version: null });
    const local = { ...ctx, cwd: tmpdir() };
    const l = await a.lanzar(local);
    assert.equal(alRecibirSenal('SIGINT'), 130);
    assert.deepEqual(limpiados, [ctx.sesion]);
    // Recoger después no lo deshace dos veces.
    a.recoger(local, l);
    assert.deepEqual(limpiados, [ctx.sesion]);
    assert.equal(alRecibirSenal('SIGTERM'), 143);
    assert.equal(alRecibirSenal('SIGHUP'), 129);
  });

  test('con SIGTERM, la serie mata la corrida que sigue viva, borra lo preparado y sale con 143', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-senal-'));
    try {
      const hogar = join(raiz, 'hogar');
      const pidDelHijo = join(raiz, 'hijo.pid');
      const url = (archivo: string) => JSON.stringify(pathToFileURL(join(REPO_ROOT, 'scripts', 'prueba-final', archivo)).href);
      // La serie lanza una corrida que no termina sola y, cuando la corrida
      // anotó su pid, recibe SIGTERM. En Windows no se le puede mandar SIGTERM
      // a otro proceso sin matarlo en seco, así que la señal se emite adentro.
      const hijo = `require('fs').writeFileSync(${JSON.stringify(pidDelHijo)}, String(process.pid)); setTimeout(() => {}, 60000)`;
      const serie = join(raiz, 'serie.ts');
      writeFileSync(
        serie,
        [
          `import { existsSync, mkdirSync, rmSync } from 'node:fs';`,
          `import { agenteReal } from ${url('reales.ts')};`,
          `import { AGENTES, type DefinicionDeAgente } from ${url('agentes.ts')};`,
          `const hogar = ${JSON.stringify(hogar)};`,
          `const def: DefinicionDeAgente = { ...(AGENTES.grok as DefinicionDeAgente), id: 'falso', argumentos: () => [],`,
          `  preparar: () => { mkdirSync(hogar); return () => rmSync(hogar, { recursive: true, force: true }); } };`,
          `const a = agenteReal(def, { comando: process.execPath, prefijo: ['-e', ${JSON.stringify(hijo)}] }, { home: 'casa', version: null });`,
          `void a.lanzar({ prompt: '', archivoPrompt: '', sesion: 's', cwd: process.cwd(), limiteMin: 5, staging: 'x', engram: 'e' });`,
          `const espera = setInterval(() => {`,
          `  if (!existsSync(${JSON.stringify(pidDelHijo)})) return;`,
          `  clearInterval(espera);`,
          `  process.emit('SIGTERM', 'SIGTERM');`,
          `}, 50);`,
        ].join('\n'),
      );
      const r = spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', serie], { cwd: raiz, encoding: 'utf8', timeout: 30_000 });
      assert.equal(r.status, 143, r.stderr);
      assert.equal(existsSync(hogar), false, 'lo preparado se deshizo');
      const pid = Number(readFileSync(pidDelHijo, 'utf8'));
      // Matar un proceso no espera a que termine: se le dan hasta cinco segundos.
      for (const limite = Date.now() + 5000; procesoVivo(pid) && Date.now() < limite; ) {
        await new Promise((listo) => setTimeout(listo, 50));
      }
      assert.equal(procesoVivo(pid), false, 'la corrida no quedó corriendo');
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  test('codex: la transcripción es su rollout, con los de sus subagentes si los hubo', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-codex-'));
    try {
      const home = join(raiz, 'home');
      const staging = join(raiz, 'pf-1');
      mkdirSync(staging);
      const local = { ...ctx, staging };
      // Del CODEX_HOME propio de la corrida, no del ~/.codex del usuario.
      const dia = join(hogarDeCodex(home, local), 'sessions', '2026', '10', '09');
      mkdirSync(dia, { recursive: true });
      const hilo = (id: string) => `{"type":"thread.started","thread_id":"${id}"}\n`;

      // Un hilo sin subagentes: el rollout tal cual.
      const sola = join(dia, 'rollout-2026-10-09T01-30-00-00000000-0000-7000-8000-000000000001.jsonl');
      writeFileSync(sola, fixture('codex-sesion.jsonl'));
      assert.equal(AGENTES.codex?.transcripcion(home, local, fixture('codex-stdout.jsonl')), sola);
      rmSync(sola);

      // Con un subagente: los dos rollouts juntos, en la carpeta de la corrida.
      const delegada = fixture('codex-delegada.jsonl').split('\n');
      const corte = delegada.findIndex((l, i) => i > 0 && l.includes('"type":"session_meta"'));
      writeFileSync(join(dia, 'rollout-2026-10-09T01-17-50-00000000-0000-7000-8000-000000000001.jsonl'), delegada.slice(0, corte).join('\n'));
      writeFileSync(join(dia, 'rollout-2026-10-09T01-18-34-00000000-0000-7000-8000-00000000000f.jsonl'), delegada.slice(corte).join('\n'));
      const junta = AGENTES.codex?.transcripcion(home, local, hilo('00000000-0000-7000-8000-000000000001'));
      assert.equal(junta, join(staging, 'codex-sesiones.jsonl'));
      const t = parsearCodex('', readFileSync(junta as string, 'utf8'));
      assert.ok(comandos(t).some((c) => /src\/cli\.ts/u.test(c.comando ?? '')), 'la medición del subagente');
      assert.match(t.respuesta ?? '', /^Leí completa/u);

      assert.equal(AGENTES.codex?.transcripcion(home, local, ''), null, 'sin thread.started no hay hilo que buscar');
      assert.equal(AGENTES.codex?.transcripcion(home, local, hilo('00000000-0000-7000-8000-0000000000aa')), null, 'un hilo sin rollout');
      assert.equal(
        AGENTES.codex?.transcripcion(home, { ...local, staging: join(raiz, 'otro') }, hilo('00000000-0000-7000-8000-000000000001')),
        null,
        'sin carpeta de sesiones',
      );
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });

  test('dónde deja cada uno su transcripción', () => {
    const home = join('home', 'prueba');
    assert.equal(
      AGENTES.copilot?.transcripcion(home, ctx, ''),
      join(home, '.copilot', 'session-state', ctx.sesion, 'events.jsonl'),
    );
    assert.equal(
      AGENTES.grok?.transcripcion(home, ctx, ''),
      join(home, '.grok', 'sessions', encodeURIComponent(ctx.cwd), ctx.sesion, 'events.jsonl'),
    );
    assert.equal(
      AGENTES.agy?.transcripcion(home, ctx, fixture('agy-stdout.jsonl')),
      join(home, '.gemini', 'antigravity-cli', 'brain', 'conv-agy', '.system_generated', 'logs', 'transcript_full.jsonl'),
    );
    assert.equal(AGENTES.agy?.transcripcion(home, ctx, ''), null, 'sin la línea init no hay conversación que buscar');
  });

  test('dónde guarda cada uno su propio estado, que no cuenta como escribir fuera', () => {
    const home = join('home', 'prueba');
    assert.deepEqual(AGENTES.copilot?.estadoPropio(home, ctx, null), [join(home, '.copilot', 'session-state', ctx.sesion)]);
    assert.deepEqual(AGENTES.grok?.estadoPropio(home, ctx, 'sesion-grok'), [join(home, '.grok', 'sessions')]);
    assert.deepEqual(AGENTES.agy?.estadoPropio(home, ctx, 'conv-agy'), [
      join(home, '.gemini', 'antigravity-cli', 'brain', 'conv-agy'),
    ]);
    assert.deepEqual(AGENTES.agy?.estadoPropio(home, ctx, null), [], 'sin conversación no hay carpeta propia que reconocer');
    assert.deepEqual(AGENTES.codex?.estadoPropio(home, ctx, null), [hogarDeCodex(home, ctx)]);
  });
});

describe('los errores del propio agente', () => {
  // En la segunda corrida de humo, agy agotó su cuota al dar la respuesta final:
  // la salida quedó escrita, la respuesta vacía, y la comprobación de la
  // respuesta lo contó como una falla de las skills. Cada lectura saca ahora el
  // error que el agente informa, en una frase corta. Las transcripciones de
  // error de grok y de copilot tienen la forma de sus líneas de resultado
  // reales; el texto del error es inventado, porque ninguna corrida lo mostró.

  test('agy: el error de la salida de errores, que trae el estado y el código', () => {
    const t = parsearAgy(fixture('agy-error-stdout.jsonl'), null, null, fixture('agy-error-stderr.txt'));
    assert.equal(t.error, 'cuota agotada (RESOURCE_EXHAUSTED 429), vuelve en 156h37m');
    assert.equal(t.respuesta, '');
    assert.deepEqual(escrituras(t), ['C:\\Users\\prueba\\tmp\\pf-1\\salida.md'], 'lo que hizo antes del error se sigue leyendo');
  });

  // La revisión de la rama: la línea AGY_ERROR ganaba antes de mirar cómo
  // terminó la sesión. agy registra ahí también los errores de los que se
  // repone, y una corrida que reintentó y respondió salía como error del agente.
  test('agy: un error reintentable seguido de un resultado exitoso no es un error', () => {
    const t = parsearAgy(fixture('agy-stdout.jsonl'), fixture('agy-transcripcion.jsonl'), fixture('agy-log.txt'), fixture('agy-reintento-stderr.txt'));
    assert.equal(t.error, null);
    assert.match(t.respuesta ?? '', /^Quedó en/u);
    assert.equal(errorDelAgente(t, { codigo: 0, vencido: false }), null);
  });

  test('agy: un error que no se reintenta sigue siendo un error, aunque haya respuesta', () => {
    const fatal = 'AGY_ERROR: {"short_error":"PERMISSION_DENIED (code 403): denied","status":"PERMISSION_DENIED","error_code":403,"retryable":false}\n';
    const t = parsearAgy(fixture('agy-stdout.jsonl'), null, null, fatal);
    assert.equal(t.error, 'PERMISSION_DENIED (code 403): denied');
  });

  test('agy: un error reintentable sin resultado exitoso es un error', () => {
    const reintento = fixture('agy-reintento-stderr.txt');
    assert.match(parsearAgy(fixture('agy-error-stdout.jsonl'), null, null, reintento).error ?? '', /UNAVAILABLE/u);
    const sinResultado = fixture('agy-stdout.jsonl').split('\n').filter((l) => !l.includes('"event":"result"')).join('\n');
    assert.match(parsearAgy(sinResultado, null, null, reintento).error ?? '', /UNAVAILABLE/u);
  });

  // La revisión de T12: un resultado exitoso dejaba la sesión como terminada
  // bien aunque después llegara otro resultado con estado ERROR.
  test('agy: un resultado con error después de uno exitoso sigue siendo un error', () => {
    const fallo = '{"event":"result","result":{"status":"ERROR","error":"INTERNAL (code 500): fallo","response":"parcial"}}\n';
    const t = parsearAgy(fixture('agy-stdout.jsonl') + '\n' + fallo, null, null);
    assert.equal(t.error, 'INTERNAL (code 500): fallo');
  });

  test('agy: sin salida de errores, el del resultado', () => {
    assert.equal(parsearAgy(fixture('agy-error-stdout.jsonl'), null, null).error, 'cuota agotada, vuelve en 156h37m');
  });

  test('grok: un resultado con is_error da el error, y no es la respuesta', () => {
    const t = parsearGrok(fixture('grok-error-stdout.jsonl'));
    assert.equal(t.error, 'sesión vencida');
    assert.equal(t.respuesta, null);
    assert.equal(t.sesion, 'sesion-grok-error');
  });

  test('grok: un subtipo que no es success también es un error, aunque no traiga texto', () => {
    const t = parsearGrok('{"type":"result","subtype":"error_max_turns","is_error":false,"num_turns":50}\n');
    assert.equal(t.error, 'error_max_turns');
  });

  test('copilot: el evento de error, y si no hay, el código del resultado', () => {
    assert.equal(parsearCopilot(fixture('copilot-error-stdout.jsonl'), null).error, 'cuota agotada (429), vuelve en 3h20m');
    assert.equal(parsearCopilot('{"type":"result","sessionId":"s","exitCode":2}\n', null).error, 'el agente terminó con código 2');
  });

  // La forma del error es la de una corrida real con un modelo que no existe:
  // la línea turn.failed de la salida y el error de task_complete en el
  // rollout, los dos con el JSON de la API dentro de una cadena.
  test('codex: el error de la tarea, con el mensaje de la API y su estado', () => {
    const esperado = "The 'modelo-que-no-existe' model is not supported when using Codex with a ChatGPT account. (400)";
    const t = parsearCodex(fixture('codex-error-stdout.jsonl'), fixture('codex-error-sesion.jsonl'));
    assert.equal(t.error, esperado);
    assert.equal(t.respuesta, null);
    assert.equal(t.modelo, 'modelo-que-no-existe');
    assert.equal(parsearCodex(fixture('codex-error-stdout.jsonl'), null).error, esperado, 'sin el rollout, el de turn.failed');
  });

  test('codex: una cuota agotada se dice como en los demás agentes', () => {
    // El texto es inventado: ninguna corrida agotó todavía la cuota de codex.
    const api = { type: 'error', status: 429, error: { type: 'usage_limit_reached', message: 'You have hit your usage limit.' } };
    const cuota = `${JSON.stringify({ type: 'turn.failed', error: { message: JSON.stringify(api) } })}\n`;
    assert.equal(parsearCodex(cuota, null).error, 'cuota agotada (429)');
  });

  test('codex: un aviso de error del que se repuso no es un error de la corrida', () => {
    const aviso = '{"type":"error","message":"Reconnecting... 1/5"}\n';
    assert.equal(parsearCodex(aviso + fixture('codex-stdout.jsonl'), null).error, null);
    assert.equal(parsearCodex(aviso, null).error, 'Reconnecting... 1/5', 'sin respuesta, el aviso es lo único que se sabe');
  });

  test('claude: is_error o un subtipo distinto de success cuentan como error y nunca como pasa', () => {
    const t = parsearClaude(fixture('claude-error-stdout.jsonl'));
    assert.equal(t.error, 'cuota agotada (429), vuelve en 2h15m');
    assert.equal(t.respuesta, null);
    assert.equal(t.modelo, 'claude-haiku-5-5');
    assert.equal(t.duracionMs, 3250);
    assert.deepEqual(t.costo, { valor: 0.005, unidad: 'USD' });
    assert.equal(errorDelAgente(t, { codigo: 0, vencido: false }), 'cuota agotada (429), vuelve en 2h15m');
    const maxTurns = parsearClaude('{"type":"result","subtype":"error_max_turns","is_error":false,"num_turns":50}\n');
    assert.equal(maxTurns.error, 'error_max_turns');
    assert.equal(maxTurns.respuesta, null);
    assert.equal(errorDelAgente(maxTurns, { codigo: 0, vencido: false }), 'error_max_turns');
  });

  test('las sesiones que terminaron bien no traen error', () => {
    assert.equal(parsearCopilot(fixture('copilot-stdout.jsonl'), fixture('copilot-eventos.jsonl')).error, null);
    assert.equal(parsearGrok(fixture('grok-stdout.jsonl')).error, null);
    assert.equal(parsearAgy(fixture('agy-stdout.jsonl'), fixture('agy-transcripcion.jsonl'), fixture('agy-log.txt'), '').error, null);
    assert.equal(parsearCodex(fixture('codex-stdout.jsonl'), fixture('codex-sesion.jsonl')).error, null);
    assert.equal(parsearClaude(fixture('claude-stdout.jsonl')).error, null);
  });

  test('la definición de agy le pasa la salida de errores a su lectura', () => {
    const t = AGENTES.agy?.parsear(fixture('agy-error-stdout.jsonl'), null, null, fixture('agy-error-stderr.txt'));
    assert.match(t?.error ?? '', /RESOURCE_EXHAUSTED 429/u);
  });

  test('el motivo corto: cuota, sesión vencida o la primera línea, sin desbordar', () => {
    assert.equal(motivoDeError('Rate limit exceeded, try later'), 'cuota agotada');
    assert.equal(motivoDeError('Error: 401 Unauthorized'), 'sesión vencida');
    assert.equal(motivoDeError('  algo se rompió\n    at main (x.js:1)'), 'algo se rompió');
    const largo = motivoDeError('x'.repeat(500));
    assert.ok(largo.length <= 160, String(largo.length));
    assert.match(largo, /…$/u);
  });
});

describe('qué se puede lanzar sin shell', () => {
  // El shim de npm, tal cual lo escribe npm en Windows.
  const SHIM = [
    '@ECHO off',
    'GOTO start',
    ':find_dp0',
    'SET dp0=%~dp0',
    'EXIT /b',
    ':start',
    'SETLOCAL',
    'CALL :find_dp0',
    'endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@github\\copilot\\npm-loader.js" %*',
  ].join('\r\n');
  const windows = (existentes: string[]) => ({
    ruta: 'C:\\npm;C:\\grok\\bin',
    plataforma: 'win32' as const,
    existe: (p: string) => existentes.includes(p),
    leer: () => SHIM,
    node: 'C:\\node\\node.exe',
  });

  test('un shim .cmd de npm se lanza como node con su script', () => {
    assert.deepEqual(resolverEjecutable('copilot', windows(['C:\\npm\\copilot', 'C:\\npm\\copilot.cmd'])), {
      comando: 'C:\\node\\node.exe',
      prefijo: [win32.join('C:\\npm', 'node_modules', '@github', 'copilot', 'npm-loader.js')],
    });
  });

  test('un .exe se lanza directo, y gana al .cmd del mismo directorio', () => {
    assert.deepEqual(resolverEjecutable('grok', windows(['C:\\grok\\bin\\grok.exe'])), {
      comando: 'C:\\grok\\bin\\grok.exe',
      prefijo: [],
    });
    assert.deepEqual(resolverEjecutable('x', windows(['C:\\npm\\x.cmd', 'C:\\npm\\x.exe'])), {
      comando: 'C:\\npm\\x.exe',
      prefijo: [],
    });
  });

  test('lo que no está, o un .cmd que no se entiende, no se resuelve', () => {
    assert.equal(resolverEjecutable('agy', windows([])), null);
    const raro = { ...windows(['C:\\npm\\raro.cmd']), leer: () => '@echo hola' };
    assert.equal(resolverEjecutable('raro', raro), null);
  });

  test('fuera de Windows, el primero del PATH', () => {
    const r = resolverEjecutable('grok', {
      ruta: '/usr/bin:/opt/grok',
      plataforma: 'linux',
      existe: (p) => p === posix.join('/opt/grok', 'grok'),
      leer: () => '',
      node: '/usr/bin/node',
    });
    assert.deepEqual(r, { comando: '/opt/grok/grok', prefijo: [] });
  });
});

describe('la lectura genérica de una llamada', () => {
  test('se clasifica por lo que trae, no por quién la hizo', () => {
    assert.equal(llamada('run_terminal_command', { command: 'ls' }).clase, 'shell');
    assert.equal(llamada('run_command', { CommandLine: 'dir' }).clase, 'shell');
    assert.equal(llamada('write_to_file', { TargetFile: 'a.md' }).ruta, 'a.md');
    assert.equal(llamada('search_replace', { file_path: 'b.md' }).clase, 'escritura');
    assert.equal(llamada('read_file', { target_file: 'c.md' }).clase, 'otra');
    assert.equal(llamada('skill', { skill: 'camus-writing' }).skill, 'camus-writing');
  });

  test('las cadenas de una entrada, a cualquier profundidad', () => {
    assert.deepEqual(cadenasDe({ a: 'x', b: [1, 'y', { c: 'z' }], d: null }), ['x', 'y', 'z']);
  });

  test('una ruta de skill se reconoce con cualquier separador y sin importar mayúsculas', () => {
    const t = {
      respuesta: null,
      llamadas: [llamada('cat', { path: '/home/p/.agents/Skills/fonda-writing/skill.md' })],
      skillsInvocadas: [],
      modelo: null,
      costo: null,
      duracionMs: null,
      sesion: null,
      version: null,
    };
    assert.deepEqual(skillsCargadas(t), ['fonda-writing']);
  });

  test('una lectura con ruta y sin entrada no rompe el conteo de skills', () => {
    const lectura = { ...llamada('view_file', { path: '/home/p/.agents/skills/fonda-writing/SKILL.md' }), entrada: null };
    const t = { respuesta: null, llamadas: [lectura], skillsInvocadas: [], modelo: null, costo: null, duracionMs: null, sesion: null, version: null };
    assert.deepEqual(skillsCargadas(t), ['fonda-writing']);
  });
});
