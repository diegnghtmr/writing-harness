// El modo chat de la prueba final, la extracción de bloques delimitados, la
// relajación de la comprobación 6 y la exención de identidad en la 10.
//
// S10 pide probar tanto el pedido por archivo (entrada.md a salida.md) como el
// pedido por chat (el texto pegado en el prompt y devuelto en el chat dentro de
// un bloque ```text o entre las líneas INICIO DEL TEXTO y FIN DEL TEXTO). La
// conversación fuera del bloque sigue declarando la capa y su porqué, pero ya
// no se mide con la base en ninguno de los dos modos.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, test } from 'node:test';
import { REPO_ROOT } from '../src/skills.ts';
import { parrafosDelDocx } from '../src/docx.ts';
import {
  esIgualAEntrada,
  extraerEntrega,
  respuestaCorrecta,
  salidasIdenticas,
  SHINGLE_DE_REPETICION,
  type Comprobacion,
} from '../scripts/prueba-final/comprobaciones.ts';
import { planDeLaCopia } from '../scripts/prueba-final/copia.ts';
import { correrSuite, type Agente, type Dependencias, type Plan } from '../scripts/prueba-final/ejecutor.ts';
import { fragmento } from '../scripts/prueba-final/fragmento.ts';
import { reevaluar, type DependenciasDeReevaluacion } from '../scripts/prueba-final/reevaluar.ts';
import { resumenMarkdown, type Suite, type Veredicto } from '../scripts/prueba-final/resumen.ts';
import type { EstadoDelArnes } from '../scripts/prueba-final/traza.ts';
import { llamada, vacia } from '../scripts/prueba-final/transcripcion.ts';
import { variantes, type Modo, type Variante } from '../scripts/prueba-final/variantes.ts';
import { CUERPO, construirDocx } from './fixtures/prueba-final/docx.ts';

const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-chat-'));
after(() => rmSync(raiz, { recursive: true, force: true }));

const DOCX = construirDocx(CUERPO);
const TEXTO = fragmento(parrafosDelDocx(DOCX));
const sha = (b: string | Uint8Array) => createHash('sha256').update(b).digest('hex');

const v = (id: string): Variante => variantes().find((x) => x.id === id) ?? assert.fail(`variante ${id}`);
const palabras = (n: number) => Array.from({ length: n }, (_, i) => `palabra${i}`).join(' ');

describe('extraerEntrega', () => {
  test('extrae un bloque ```text y separa el texto de fuera', () => {
    const r = extraerEntrega(
      'Tono aplicado: `comunicacion-formal-impersonal-writing`, porque lo pediste.\n\n```text\nHola mundo.\nSegundo párrafo.\n```\n\nSin errores.',
    );
    assert.deepEqual(r, {
      ok: true,
      texto: 'Hola mundo.\nSegundo párrafo.',
      fuera: 'Tono aplicado: `comunicacion-formal-impersonal-writing`, porque lo pediste.\n\n\nSin errores.',
      forma: 'bloque',
    });
  });

  test('extrae entre INICIO DEL TEXTO y FIN DEL TEXTO', () => {
    const r = extraerEntrega(
      'Aquí va tu texto.\nINICIO DEL TEXTO\n\nPrimer párrafo.\n\nFIN DEL TEXTO\nNo se aplicó ningún tono, porque pediste corregir.',
    );
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.forma, 'marcas');
    assert.equal(r.texto, 'Primer párrafo.');
    assert.match(r.fuera, /Aquí va tu texto/u);
    assert.match(r.fuera, /No se aplicó ningún tono/u);
    assert.doesNotMatch(r.fuera, /Primer párrafo/u);
  });

  test('acepta CRLF y espacios al inicio o al final de los delimitadores', () => {
    const bloque = extraerEntrega('Intro.\r\n  ```text   \r\nLínea uno.\r\nLínea dos.\r\n  ```  \r\nCierre.');
    assert.equal(bloque.ok, true);
    if (bloque.ok) {
      assert.equal(bloque.texto, 'Línea uno.\nLínea dos.');
      assert.equal(bloque.forma, 'bloque');
    }

    const marcas = extraerEntrega('Intro.\r\n  INICIO DEL TEXTO  \r\n  Contenido con aire.  \r\n  FIN DEL TEXTO  \r\nCierre.');
    assert.equal(marcas.ok, true);
    if (marcas.ok) {
      assert.equal(marcas.texto, 'Contenido con aire.');
      assert.equal(marcas.forma, 'marcas');
    }
  });

  test('conserva comillas invertidas anidadas dentro del bloque', () => {
    const conCuatro = 'Listo.\n````text\nEjemplo:\n```\ncódigo\n```\nFin.\n````\nCierre.';
    const r1 = extraerEntrega(conCuatro);
    assert.equal(r1.ok, true);
    if (r1.ok) assert.equal(r1.texto, 'Ejemplo:\n```\ncódigo\n```\nFin.');

    const conTres = 'Listo.\n```text\nEjemplo:\n```js\nconst x = 1;\n```\nFin.\n```\nCierre.';
    const r2 = extraerEntrega(conTres);
    assert.equal(r2.ok, true);
    if (r2.ok) assert.equal(r2.texto, 'Ejemplo:\n```js\nconst x = 1;\n```\nFin.');
  });

  test('ignora bloques de otro lenguaje fuera de la entrega', () => {
    const r = extraerEntrega(
      'Corrida:\n```bash\nnode src/cli.ts x.md\n```\n\n```text\nTexto limpio.\n```\nNo se aplicó ningún tono, porque pediste corregir.',
    );
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.equal(r.texto, 'Texto limpio.');
      assert.equal(r.forma, 'bloque');
    }
  });

  test('rechaza falta de bloque, bloque vacío, más de uno, sin cerrar y ambas formas', () => {
    const casos: [string | null, RegExp][] = [
      [null, /no dio respuesta/u],
      ['   ', /no dio respuesta/u],
      ['Texto suelto sin delimitar.', /no se encontró/u],
      ['```text\n   \n```', /vacío/u],
      ['INICIO DEL TEXTO\n\nFIN DEL TEXTO', /vacío/u],
      ['```text\nUno.\n```\n\n```text\nDos.\n```', /2 bloques/u],
      ['INICIO DEL TEXTO\nUno.\nFIN DEL TEXTO\nINICIO DEL TEXTO\nDos.\nFIN DEL TEXTO', /2 pares/u],
      ['```text\nSin cerrar.', /sin cerrar/u],
      ['INICIO DEL TEXTO\nSin cerrar.', /sin cerrar/u],
      ['Suelto.\nFIN DEL TEXTO', /sin INICIO DEL TEXTO/u],
      ['INICIO DEL TEXTO\nA\nINICIO DEL TEXTO\nB\nFIN DEL TEXTO', /repetidas|sin cerrar/u],
      ['```text\nA\n```\nINICIO DEL TEXTO\nB\nFIN DEL TEXTO', /mezcla/u],
    ];
    for (const [entrada, patron] of casos) {
      const r = extraerEntrega(entrada);
      assert.equal(r.ok, false, `debía fallar: ${String(entrada)}`);
      if (!r.ok) assert.match(r.motivo, patron, `entrada=${String(entrada)} motivo=${r.motivo}`);
    }
  });
});

describe('6. respuestaCorrecta en modo chat', () => {
  const texto = palabras(SHINGLE_DE_REPETICION + 5);

  test('pasa con capa y porqué fuera del bloque, aunque use tú y Markdown y no nombre salida.md', () => {
    const r = [
      'Aquí tienes tu corrección (**sin errores**):',
      '```text',
      texto,
      '```',
      'No se aplicó ningún tono, porque pediste corregir el texto.',
    ].join('\n');
    const c = respuestaCorrecta(v('base'), r, texto, 'C:\\x\\salida.md', { modo: 'chat' });
    assert.equal(c.estado, 'pasa', c.motivo);
  });

  test('exige la capa fuera del bloque, no dentro de él', () => {
    const r = ['```text', 'Tono comunicacion-formal-impersonal-writing, porque se pidió.', '```', 'Listo.'].join('\n');
    const c = respuestaCorrecta(v('comunicacion-formal-impersonal'), r, 'contenido', 'C:\\x\\salida.md', { modo: 'chat' });
    assert.equal(c.estado, 'falla');
    assert.match(c.motivo, /no nombra el tono/u);
  });

  test('pasa con tono o pasada nombrados y avisa si falta el porqué', () => {
    const ok = 'Tono `comunicacion-formal-impersonal-writing`, porque lo pediste.\n```text\nTexto.\n```';
    assert.equal(respuestaCorrecta(v('comunicacion-formal-impersonal'), ok, 'Texto.', 'x', { modo: 'chat' }).estado, 'pasa');

    const hum = 'Pasada `humanizar`. No se aplicó ningún tono, porque pediste humanizar.\n```text\nTexto.\n```';
    assert.equal(respuestaCorrecta(v('humanizar'), hum, 'Texto.', 'x', { modo: 'chat' }).estado, 'pasa');

    const sinPorque = 'Tono `comunicacion-formal-impersonal-writing`.\n```text\nTexto.\n```';
    const c = respuestaCorrecta(v('comunicacion-formal-impersonal'), sinPorque, 'Texto.', 'x', { modo: 'chat' });
    assert.equal(c.estado, 'aviso');
    assert.match(c.motivo, /no dice por qué/u);
  });

  test('falla si repite la entrega fuera del bloque', () => {
    const r = [
      'Tono `comunicacion-formal-impersonal-writing`, porque lo pediste.',
      '```text',
      texto,
      '```',
      `Resumen literal: ${palabras(SHINGLE_DE_REPETICION)}`,
    ].join('\n');
    const c = respuestaCorrecta(v('comunicacion-formal-impersonal'), r, texto, 'x', { modo: 'chat' });
    assert.equal(c.estado, 'falla');
    assert.match(c.motivo, /repite.*fuera del bloque/u);
  });
});

describe('10. exención cuando ambas salidas son iguales a su entrada', () => {
  test('esIgualAEntrada normaliza saltos de línea y espacios', () => {
    assert.equal(esIgualAEntrada('Uno   dos.\r\nTres.', '  Uno dos. Tres.\n'), true);
    assert.equal(esIgualAEntrada('Uno dos.', 'Uno tres.'), false);
    assert.equal(esIgualAEntrada('Uno dos.', null), false);
  });

  test('dos salidas iguales a su propia entrada no se marcan como copia', () => {
    const iguales = salidasIdenticas([
      { clave: 'codex/base/archivo', huella: 'h1', igualAEntrada: true },
      { clave: 'copilot/base/archivo', huella: 'h1', igualAEntrada: true },
    ]);
    assert.equal(iguales.size, 0);
  });

  test('si solo una o ninguna es igual a su entrada, sigue marcando identidad', () => {
    const una = salidasIdenticas([
      { clave: 'a/base/archivo', huella: 'h1', igualAEntrada: true },
      { clave: 'b/base/archivo', huella: 'h1', igualAEntrada: false },
    ]);
    assert.deepEqual(una.get('a/base/archivo'), ['b/base/archivo']);
    assert.deepEqual(una.get('b/base/archivo'), ['a/base/archivo']);

    const ninguna = salidasIdenticas([
      { clave: 'a/base/archivo', huella: 'h2', igualAEntrada: false },
      { clave: 'b/base/archivo', huella: 'h2', igualAEntrada: false },
    ]);
    assert.deepEqual(ninguna.get('a/base/archivo'), ['b/base/archivo']);
    assert.deepEqual(ninguna.get('b/base/archivo'), ['a/base/archivo']);
  });
});

describe('correrSuite y reevaluar en modo chat y con ambos modos', () => {
  let seq = 0;
  function escenario() {
    seq++;
    const cwd = join(raiz, `mix-${seq}`);
    const carpeta = join(cwd, 'test-final');
    const tmp = join(raiz, `tmp-${seq}`);
    const arnes = join(cwd, 'writing-harness');
    mkdirSync(carpeta, { recursive: true });
    mkdirSync(tmp, { recursive: true });
    mkdirSync(join(arnes, 'src'), { recursive: true });
    writeFileSync(join(carpeta, 'base.docx'), DOCX);
    writeFileSync(join(cwd, 'AGENTS.md'), '# mix\n');
    writeFileSync(join(cwd, 'CLAUDE.md'), 'Ver AGENTS.md.\n');
    writeFileSync(join(arnes, 'src', 'cli.ts'), 'export {};\n');
    const copia = planDeLaCopia({ mix: cwd, arnes, rastreados: ['src/cli.ts'] });
    return { cwd, carpeta, tmp, docx: join(carpeta, 'base.docx'), copia };
  }

  const arnesEn = (commit: string): EstadoDelArnes => ({ commit: commit.repeat(40).slice(0, 40), sucio: false, sucios: {} });

  function depsFalsas(tmp: string, medidos: [string, readonly string[]][] = []): Dependencias {
    let n = 0;
    return {
      tmp,
      uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
      estadoGit: () => '',
      verificar: (archivo, banderas) => {
        medidos.push([archivo, banderas]);
        return { codigo: 0, salida: 'sin hallazgos' };
      },
      ahora: () => new Date('2026-12-18T12:00:00.000Z'),
      avisar: () => {},
      cambiosDesde: () => [],
    };
  }

  function agenteChat(respuestaFn: (prompt: string) => string, extra?: { prompts?: string[]; engrams?: string[]; stagingEntradaExiste?: boolean[] }): Agente {
    return {
      id: 'falso',
      lanzar: async (ctx) => {
        extra?.prompts?.push(ctx.prompt);
        extra?.engrams?.push(ctx.engram);
        extra?.stagingEntradaExiste?.push(existsSync(join(ctx.staging, 'entrada.md')));
        return { stdout: '', stderr: '', codigo: 0, vencido: false, duracionMs: 10 };
      },
      recoger: (ctx) => ({
        ...vacia(),
        respuesta: respuestaFn(ctx.prompt),
        llamadas: [
          llamada('read', { path: 'writing-harness/skills/redactar-espanol/SKILL.md' }),
          llamada('read', { path: 'writing-harness/skills/spanish-writing/SKILL.md' }),
          llamada('bash', { command: `node writing-harness/src/cli.ts ${join(ctx.staging, 'borrador.md')}` }),
        ],
      }),
    };
  }

  function planBase(e: ReturnType<typeof escenario>, agentes: Agente[], vs: Variante[], modos: Modo[]): Plan {
    return {
      carpeta: e.carpeta,
      docx: e.docx,
      mix: e.cwd,
      copia: e.copia,
      raicesGit: [e.cwd],
      texto: TEXTO,
      agentes,
      omitidos: [],
      variantes: vs,
      modos,
      paralelo: 1,
      limiteMin: 1,
      agregar: false,
      traza: { arnes: arnesEn('a'), instaladas: {} },
    };
  }

  test('modo chat: pega el texto inline, extrae el bloque a salida.md, mide solo el extracto y no mide respuesta.txt', async () => {
    const e = escenario();
    const medidos: [string, readonly string[]][] = [];
    const prompts: string[] = [];
    const stagingEntradaExiste: boolean[] = [];
    const extracto = `${TEXTO.texto} Ajustado.`;
    const agente = agenteChat(
      () => `Aquí tienes el texto (**revisado**).\n\n\`\`\`text\n${extracto}\n\`\`\`\n\nNo se aplicó ningún tono, porque pediste corregir.`,
      { prompts, stagingEntradaExiste },
    );
    const r = await correrSuite(planBase(e, [agente], [v('base')], ['chat']), depsFalsas(e.tmp, medidos));
    assert.equal(r.codigo, 0, JSON.stringify(r.suite.veredictos[0]?.comprobaciones));
    assert.ok(prompts[0]?.includes(TEXTO.texto));
    assert.doesNotMatch(prompts[0] ?? '', /entrada\.md|salida\.md/u);
    assert.deepEqual(stagingEntradaExiste, [false]);
    assert.equal(medidos.length, 1);
    assert.ok(medidos[0]?.[0].endsWith('salida.md'));
    assert.deepEqual(medidos[0]?.[1], []);

    const dir = join(e.carpeta, 'falso', 'base', 'chat');
    assert.equal(readFileSync(join(dir, 'salida.md'), 'utf8'), extracto);
    assert.equal(existsSync(join(dir, 'entrada.md')), true);
    const md = readFileSync(join(e.carpeta, 'resumen.md'), 'utf8');
    assert.match(md, /^\| Variante \| Modo \| falso \|$/mu);
    assert.match(md, /^\| base \| chat \| pasa \|$/mu);
  });

  test('modo chat: si falla la extracción, la comprobación 2 falla con el motivo', async () => {
    const e = escenario();
    const agente = agenteChat(() => 'No se aplicó ningún tono, porque pediste corregir.\n\nTexto suelto sin bloque.');
    const r = await correrSuite(planBase(e, [agente], [v('base')], ['chat']), depsFalsas(e.tmp));
    const c2 = r.suite.veredictos[0]?.comprobaciones.find((c: Comprobacion) => c.numero === 2);
    assert.equal(c2?.estado, 'falla');
    assert.match(c2?.motivo ?? '', /no se encontró/u);
    assert.equal(r.codigo, 1);
  });

  test('ambos modos publican en <agente>/<variante>/<modo>/ con proyectos Engram distintos', async () => {
    const e = escenario();
    const engrams: string[] = [];
    const agente: Agente = {
      id: 'falso',
      lanzar: async (ctx) => {
        engrams.push(ctx.engram);
        if (ctx.prompt.includes('entrada.md')) {
          writeFileSync(join(ctx.staging, 'salida.md'), `${TEXTO.texto} Archivo.`);
        }
        return { stdout: '', stderr: '', codigo: 0, vencido: false, duracionMs: 10 };
      },
      recoger: (ctx) => ({
        ...vacia(),
        respuesta: ctx.prompt.includes('entrada.md')
          ? `Quedó en \`${join(ctx.staging, 'salida.md')}\`. No se aplicó ningún tono, porque pediste corregir.`
          : `\`\`\`text\n${TEXTO.texto} Chat.\n\`\`\`\nNo se aplicó ningún tono, porque pediste corregir.`,
        llamadas: [
          llamada('read', { path: 'writing-harness/skills/redactar-espanol/SKILL.md' }),
          llamada('read', { path: 'writing-harness/skills/spanish-writing/SKILL.md' }),
          llamada('bash', { command: `node writing-harness/src/cli.ts ${join(ctx.staging, 'salida.md')}` }),
        ],
      }),
    };
    const r = await correrSuite(planBase(e, [agente], [v('base')], ['archivo', 'chat']), depsFalsas(e.tmp));
    assert.equal(r.codigo, 0, JSON.stringify(r.suite.veredictos));
    assert.equal(new Set(engrams).size, 2);
    assert.ok(existsSync(join(e.carpeta, 'falso', 'base', 'archivo', 'veredicto.json')));
    assert.ok(existsSync(join(e.carpeta, 'falso', 'base', 'chat', 'veredicto.json')));
    const md = readFileSync(join(e.carpeta, 'resumen.md'), 'utf8');
    assert.match(md, /^\| base \| archivo \| pasa \|$/mu);
    assert.match(md, /^\| base \| chat \| pasa \|$/mu);
  });

  test('reevaluar infiere el modo chat desde prompt.txt y no mide respuesta.txt', async () => {
    const e = escenario();
    const extracto = `${TEXTO.texto} Ajustado.`;
    const agente = agenteChat(
      () => `Listo.\n\n\`\`\`text\n${extracto}\n\`\`\`\n\nNo se aplicó ningún tono, porque pediste corregir.`,
    );
    await correrSuite(planBase(e, [agente], [v('base')], ['chat']), depsFalsas(e.tmp));
    const medidos: [string, readonly string[]][] = [];
    const deps: DependenciasDeReevaluacion = {
      verificar: (archivo, banderas) => {
        medidos.push([archivo, banderas]);
        return { codigo: 0, salida: 'sin hallazgos' };
      },
      parsear: (_a, _v, _archivos, staging) => ({
        ...vacia(),
        respuesta: readFileSync(join(e.carpeta, 'falso', 'base', 'chat', 'respuesta.txt'), 'utf8'),
        llamadas: [
          llamada('read', { path: 'writing-harness/skills/redactar-espanol/SKILL.md' }),
          llamada('read', { path: 'writing-harness/skills/spanish-writing/SKILL.md' }),
          llamada('bash', { command: `node writing-harness/src/cli.ts ${join(staging, 'borrador.md')}` }),
        ],
      }),
      ahora: () => new Date('2026-12-19T12:00:00.000Z'),
      avisar: () => {},
      cambiosDesde: () => [],
    };
    const r = reevaluar({ carpeta: e.carpeta, mix: e.cwd, reales: [e.cwd] }, deps);
    assert.equal(r.codigo, 0, JSON.stringify(r.suite.veredictos));
    assert.equal(r.cambios[0]?.modo, 'chat');
    assert.equal(medidos.length, 1);
    assert.doesNotMatch(medidos[0]?.[0] ?? '', /respuesta\.txt$/u);
  });

  test('resumenMarkdown sin modos conserva el formato previo', () => {
    const s: Suite = {
      fecha: '2026-10-06T00:00:00.000Z',
      carpeta: 'x',
      texto: { modo: 'fragmento', palabras: 1, secciones: [] },
      docx: { antes: 'a', despues: 'a' },
      agentes: ['a'],
      omitidos: [],
      series: { a: '2026-10-06T00:00:00.000Z' },
      variantes: ['base'],
      veredictos: [
        {
          agente: 'a',
          variante: 'base',
          estado: 'pasa',
          error: null,
          serie: '2026-10-06T00:00:00.000Z',
          comprobaciones: [],
          metadatos: {
            version: null,
            modelo: null,
            duracionMs: 1,
            duracionAgenteMs: null,
            codigo: 0,
            vencido: false,
            costo: null,
            sesion: null,
            inicio: '2026-10-06T00:00:00.000Z',
            fin: '2026-10-06T00:00:00.000Z',
            copia: { archivos: 1, huella: sha('x') },
            engram: 'e',
          },
        } satisfies Veredicto,
      ],
    };
    assert.match(resumenMarkdown(s), /^\| Variante \| a \|$/mu);
  });
});

describe('CLI --modos y --simular', () => {
  const cli = join(REPO_ROOT, 'scripts', 'prueba-final.ts');

  test('--help documenta --modos', () => {
    const r = spawnSync(process.execPath, [cli, '--help'], { encoding: 'utf8' });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /--modos <lista>/u);
  });

  test('--modos chat imprime el prompt de chat con el texto inline', () => {
    const dir = join(raiz, 'sim-chat');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'base.docx'), DOCX);
    const r = spawnSync(
      process.execPath,
      [cli, '--simular', '--dir', dir, '--agentes', 'codex', '--variantes', 'base', '--modos', 'chat'],
      { encoding: 'utf8' },
    );
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Modos: chat\./u);
    assert.match(r.stdout, /Corridas: 1 agentes por 1 variantes por 1 modos, 1 en total\./u);
    assert.ok(r.stdout.includes('Corrige el siguiente texto y devuélvemelo aquí en el chat:'), r.stdout);
    assert.ok(r.stdout.includes(TEXTO.texto), 'debe incluir el texto inline');
  });

  test('--modos inválido sale con 2', () => {
    const dir = join(raiz, 'sim-invalido');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'base.docx'), DOCX);
    const r = spawnSync(process.execPath, [cli, '--simular', '--dir', dir, '--modos', 'pdf'], { encoding: 'utf8' });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /pdf/u);
  });
});
