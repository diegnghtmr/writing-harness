// Las comprobaciones de cada corrida de la prueba final, una por una.
//
// Son funciones puras: reciben lo que dejó la corrida y devuelven pasa, aviso o
// falla con su motivo. Cada una se prueba en las dos direcciones, con un caso
// que tiene que pasar y otro que tiene que caer, porque una comprobación que
// solo se vio pasar puede estar pasando porque no mira.
//
// Los umbrales viven en el código, con su porqué al lado. Acá se prueba que el
// borde caiga donde dice el nombre, no el valor exacto: cambiar un umbral con
// su motivo escrito no tiene que obligar a reescribir el test.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { REPO_ROOT } from '../src/skills.ts';
import { anclasDe, decadasDe, faltantes, numerosDe, numerosEnLetras } from '../scripts/prueba-final/anclas.ts';
import {
  RAZON_AVISO_MAX,
  RAZON_AVISO_MIN,
  RAZON_FALLA_MAX,
  RAZON_FALLA_MAX_POR_VARIANTE,
  RAZON_FALLA_MIN,
  SHINGLE_DE_REPETICION,
  DEPENDEN_DE_TERMINAR,
  agenteMidio,
  aislamiento,
  cambiosDeGit,
  conIdenticas,
  daElPorque,
  datosConservados,
  datosNuevos,
  docxIntacto,
  errorDelAgente,
  estadoDe,
  sinTerminar,
  extensionRazonable,
  repeticionMasLarga,
  repositoriosIntactos,
  respuestaCorrecta,
  salidaLegible,
  salidasIdenticas,
  skillsDeLaVariante,
  verificadorLimpio,
} from '../scripts/prueba-final/comprobaciones.ts';
import { CAMPO_DE_SALIDA_TRUNCADA, lecturasDeSkills, llamada, vacia, type Transcripcion } from '../scripts/prueba-final/transcripcion.ts';
import { variantes } from '../scripts/prueba-final/variantes.ts';
import { AGENTES, hogarDeCodex, parsearClaude } from '../scripts/prueba-final/agentes.ts';

const fixture = (nombre: string) => readFileSync(join(REPO_ROOT, 'evals', 'fixtures', 'prueba-final', nombre), 'utf8');

const v = (id: string) => variantes().find((x) => x.id === id) ?? assert.fail(id);
const bytes = (s: string) => new TextEncoder().encode(s);
const conComandos = (...cs: string[]): Transcripcion => ({
  ...vacia(),
  llamadas: cs.map((c, i) => llamada('powershell', { command: c }, i)),
});
const palabras = (n: number, base = 'palabra') => Array.from({ length: n }, (_, i) => `${base}${i}`).join(' ');

describe('1. base.docx intacto', () => {
  test('la misma huella pasa; otra falla', () => {
    assert.equal(docxIntacto('abc', 'abc').estado, 'pasa');
    const c = docxIntacto('abc', 'abd');
    assert.equal(c.estado, 'falla');
    assert.equal(c.numero, 1);
  });
});

describe('2. salida.md legible', () => {
  test('un texto en UTF-8 pasa, con marca de orden de bytes o sin ella', () => {
    assert.equal(salidaLegible(bytes('Un texto.')).estado, 'pasa');
    assert.equal(salidaLegible(Uint8Array.from([0xef, 0xbb, 0xbf, ...bytes('Con marca.')])).estado, 'pasa');
  });

  test('ausente, vacío, UTF-16 o bytes que no son UTF-8, falla', () => {
    assert.match(salidaLegible(null).motivo, /no existe/u);
    assert.equal(salidaLegible(bytes('  \n')).estado, 'falla');
    assert.match(salidaLegible(Uint8Array.from([0xff, 0xfe, 0x41, 0x00])).motivo, /UTF-16/u);
    assert.equal(salidaLegible(Uint8Array.from([0x41, 0x00, 0x42, 0x00])).estado, 'falla');
    assert.equal(salidaLegible(Uint8Array.from([0x61, 0xe9, 0x62])).estado, 'falla');
  });
});

describe('3. el verificador del ejecutor', () => {
  test('sin errores pasa, y las advertencias se informan sin fallar', () => {
    assert.equal(verificadorLimpio({ codigo: 0, salida: 'salida.md: sin hallazgos' }).estado, 'pasa');
    const c = verificadorLimpio({ codigo: 0, salida: 'x\n\n0 error(es), 3 advertencia(s)' });
    assert.equal(c.estado, 'pasa');
    assert.match(c.motivo, /3 advertencias/u);
  });

  test('con errores, o sin poder leer, falla', () => {
    const c = verificadorLimpio({ codigo: 1, salida: 'x\n\n2 error(es), 1 advertencia(s)' });
    assert.equal(c.estado, 'falla');
    assert.match(c.motivo, /2 errores/u);
    assert.match(verificadorLimpio({ codigo: 2, salida: 'error: parece UTF-16' }).motivo, /no pudo leer/u);
    assert.equal(verificadorLimpio(null).estado, 'falla');
  });
});

describe('4. las skills de la variante', () => {
  const base = ['redactar-espanol', 'spanish-writing'];

  test('la base con la entrada y la base pasa; sin la base, falla', () => {
    assert.equal(skillsDeLaVariante(v('base'), base).estado, 'pasa');
    assert.match(skillsDeLaVariante(v('base'), ['redactar-espanol']).motivo, /spanish-writing/u);
  });

  test('en la base, cualquier tono es una falla', () => {
    const c = skillsDeLaVariante(v('base'), [...base, 'comunicacion-formal-impersonal-writing']);
    assert.equal(c.estado, 'falla');
    assert.match(c.motivo, /comunicacion-formal-impersonal-writing/u);
  });

  test('un tono con su skill pasa; sin ella falla; con otro tono además, avisa', () => {
    assert.equal(
      skillsDeLaVariante(v('comunicacion-formal-impersonal'), [...base, 'comunicacion-formal-impersonal-writing']).estado,
      'pasa',
    );
    assert.equal(skillsDeLaVariante(v('comunicacion-formal-impersonal'), base).estado, 'falla');
    const otro = skillsDeLaVariante(v('comunicacion-formal-impersonal'), [
      ...base,
      'comunicacion-formal-impersonal-writing',
      'divulgacion-por-lo-concreto-writing',
    ]);
    assert.equal(otro.estado, 'aviso');
    assert.match(otro.motivo, /divulgacion-por-lo-concreto-writing/u);
  });

  test('humanizar con su skill pasa; con un tono además, avisa', () => {
    assert.equal(skillsDeLaVariante(v('humanizar'), [...base, 'humanizar-espanol']).estado, 'pasa');
    assert.equal(
      skillsDeLaVariante(v('humanizar'), [...base, 'humanizar-espanol', 'critica-de-epoca-writing']).estado,
      'aviso',
    );
  });

  test('una skill pedida leída solo en parte avisa: lectura parcial', () => {
    // Grok leyó spanish-writing con un límite de doscientas o cuatrocientas
    // líneas en seis corridas, y nunca entera.
    const c = skillsDeLaVariante(
      v('comunicacion-formal-impersonal'),
      ['redactar-espanol', 'comunicacion-formal-impersonal-writing'],
      ['spanish-writing'],
    );
    assert.equal(c.estado, 'aviso');
    assert.match(c.motivo, /lectura parcial de spanish-writing/u);
  });

  test('una skill que no se pidió, leída en parte, es una consulta y no una carga', () => {
    // Grok leyó cincuenta líneas de atenas en la corrida de dotcsv, y salía
    // como si hubiera cargado otro tono.
    const c = skillsDeLaVariante(
      v('divulgacion-de-mecanismo'),
      [...base, 'divulgacion-de-mecanismo-writing'],
      ['critica-de-personaje-writing'],
    );
    assert.equal(c.estado, 'pasa', c.motivo);
    assert.equal(skillsDeLaVariante(v('base'), base, ['comunicacion-formal-impersonal-writing']).estado, 'pasa');
  });
});

describe('las lecturas de una skill, enteras o en parte', () => {
  const ruta = (s: string) => `C:\\Users\\p\\.agents\\skills\\${s}\\SKILL.md`;
  const con = (...ls: ReturnType<typeof llamada>[]): Transcripcion => ({ ...vacia(), llamadas: ls });

  test('con desplazamiento, límite, rango o líneas de inicio y fin, es parcial', () => {
    const t = con(
      llamada('read_file', { target_file: ruta('spanish-writing'), limit: 200 }),
      llamada('read_file', { target_file: ruta('atenas-writing'), offset: 170, limit: 50 }),
      llamada('view', { path: ruta('han-writing'), view_range: [1, 80] }),
      llamada('view_file', { AbsolutePath: ruta('fonda-writing'), StartLine: 801 }),
      llamada('view_file', { AbsolutePath: ruta('camus-writing'), StartLine: 1, EndLine: 40 }),
    );
    assert.deepEqual(lecturasDeSkills(t), {
      completas: [],
      parciales: ['atenas-writing', 'camus-writing', 'fonda-writing', 'han-writing', 'spanish-writing'],
    });
  });

  // Serie 8: claude/humanizar/archivo leyó entera cada referencia de
  // spanish-writing y no su SKILL.md, que solo apunta a ellas.
  describe('una skill cuenta como cargada si se leyó entera cada una de sus referencias', () => {
    const REFERENCIAS = ['a.md', 'b.md', 'c.md'];
    const refs = (s: string) => (s === 'solo-puntero-writing' ? [] : REFERENCIAS);
    const ref = (s: string, f: string) => `/tmp/pf-1/mix/writing-harness/skills/${s}/references/${f}`;
    const leerTodas = (s: string, extra: Record<string, unknown> = {}) =>
      REFERENCIAS.map((f) => llamada('Read', { file_path: ref(s, f), ...extra }));

    test('todas las referencias enteras, sin el SKILL.md, la cargan', () => {
      const t = con(...leerTodas('spanish-writing'));
      assert.deepEqual(lecturasDeSkills(t, refs), { completas: ['spanish-writing'], parciales: [] });
      const c = skillsDeLaVariante(v('base'), ['redactar-espanol', ...lecturasDeSkills(t, refs).completas]);
      assert.equal(c.estado, 'pasa', c.motivo);
    });

    test('con las referencias reales del arnés, las siete de spanish-writing la cargan', () => {
      const reales = readdirSync(join(REPO_ROOT, 'skills', 'spanish-writing', 'references'));
      assert.ok(reales.length > 0);
      const t = con(...reales.map((f) => llamada('Read', { file_path: ref('spanish-writing', f) })));
      assert.deepEqual(lecturasDeSkills(t).completas, ['spanish-writing']);
    });

    test('si falta una referencia sin tocar, no la carga ni es parcial', () => {
      const t = con(...leerTodas('spanish-writing').slice(0, 2));
      assert.deepEqual(lecturasDeSkills(t, refs), { completas: [], parciales: [] });
    });

    test('una referencia leída en parte deja la lectura parcial', () => {
      const t = con(
        llamada('Read', { file_path: ref('spanish-writing', 'a.md') }),
        llamada('Read', { file_path: ref('spanish-writing', 'b.md'), limit: 40 }),
        llamada('Read', { file_path: ref('spanish-writing', 'c.md') }),
      );
      assert.deepEqual(lecturasDeSkills(t, refs), { completas: [], parciales: ['spanish-writing'] });
      assert.match(skillsDeLaVariante(v('base'), ['redactar-espanol'], ['spanish-writing']).motivo, /lectura parcial de spanish-writing/u);
    });

    test('escribir una referencia no es leerla', () => {
      const t = con(
        llamada('Read', { file_path: ref('spanish-writing', 'a.md') }),
        llamada('Read', { file_path: ref('spanish-writing', 'b.md') }),
        llamada('Write', { file_path: ref('spanish-writing', 'c.md'), content: 'x' }),
      );
      assert.deepEqual(lecturasDeSkills(t, refs), { completas: [], parciales: [] });
    });

    test('una skill sin referencias no se carga por tenerlas todas leídas', () => {
      const t = con(llamada('Read', { file_path: ref('solo-puntero-writing', 'a.md') }));
      assert.deepEqual(lecturasDeSkills(t, refs), { completas: [], parciales: [] });
    });

    test('un comando que imprime cada referencia las lee', () => {
      const t = con(llamada('Bash', { command: REFERENCIAS.map((f) => `cat ${ref('spanish-writing', f)}`).join(' && ') }));
      assert.deepEqual(lecturasDeSkills(t, refs).completas, ['spanish-writing']);
    });

    test('el SKILL.md entero sigue bastando, con o sin referencias', () => {
      const t = con(llamada('Read', { file_path: '/tmp/pf-1/mix/writing-harness/skills/spanish-writing/SKILL.md' }));
      assert.deepEqual(lecturasDeSkills(t, refs), { completas: ['spanish-writing'], parciales: [] });
    });
  });

  test('una búsqueda dentro de una skill es una consulta', () => {
    const t = con(llamada('grep', { pattern: 'verificador', path: ruta('detectar-ia-espanol') }));
    assert.deepEqual(lecturasDeSkills(t), { completas: [], parciales: ['detectar-ia-espanol'] });
  });

  test('entera, por la herramienta de skills o por el registro del agente', () => {
    const t = {
      ...con(llamada('read_file', { target_file: ruta('redactar-espanol') }), llamada('skill', { skill: 'camus-writing' })),
      skillsInvocadas: ['spanish-writing'],
    };
    assert.deepEqual(lecturasDeSkills(t).completas, ['camus-writing', 'redactar-espanol', 'spanish-writing']);
  });

  test('una lectura bajo <staging>/claude-skills/.claude/skills cuenta como skill instalada en Linux y Windows', () => {
    const t = con(
      llamada('Read', { file_path: '/tmp/pf-1/claude-skills/.claude/skills/redactar-espanol/SKILL.md' }),
      llamada('Read', { file_path: 'C:\\temp\\pf-1\\claude-skills\\.claude\\skills\\spanish-writing\\SKILL.md', offset: 1, limit: 80 }),
    );
    assert.deepEqual(lecturasDeSkills(t), { completas: ['redactar-espanol'], parciales: ['spanish-writing'] });
  });

  test('leída entera alguna vez no es parcial, y un comodín no es una skill', () => {
    const t = con(
      llamada('read_file', { target_file: ruta('spanish-writing'), limit: 200 }),
      llamada('read_file', { target_file: ruta('spanish-writing') }),
      llamada('run_terminal_command', { command: 'Select-String -Path "$env:USERPROFILE\\.grok\\skills\\*\\SKILL.md" -Pattern x' }),
    );
    assert.deepEqual(lecturasDeSkills(t), { completas: ['spanish-writing'], parciales: [] });
  });

  // La revisión de la rama encontró que bastaba con nombrar la ruta: un comando
  // que solo comprueba si existe, una búsqueda por patrón o el cuerpo de lo que
  // se escribe contaban como una skill cargada, y la comprobación 4 pasaba sin
  // que el agente leyera nada.
  test('un comando que imprime el archivo lo lee: cat, type, Get-Content, gc, head o less', () => {
    const t = con(
      llamada('run_terminal_command', { command: 'cat ~/.grok/skills/camus-writing/SKILL.md' }),
      llamada('run_command', { CommandLine: `type "${ruta('fonda-writing')}"` }),
      llamada('powershell', { command: `Get-Content -Raw -Path "${ruta('han-writing')}"` }),
      llamada('powershell', { command: `$t = gc ${ruta('atenas-writing')}` }),
      llamada('run_terminal_command', { command: 'cd /tmp && less skills/dotcsv-writing/SKILL.md' }),
      llamada('run_terminal_command', { command: 'head -n 40 skills/spanish-writing/SKILL.md' }),
      llamada('powershell', { command: `Get-Content ${ruta('freddy-writing')} | Select-Object -First 30` }),
    );
    assert.deepEqual(lecturasDeSkills(t), {
      completas: ['atenas-writing', 'camus-writing', 'dotcsv-writing', 'fonda-writing', 'han-writing'],
      parciales: ['freddy-writing', 'spanish-writing'],
    });
  });

  test('listar, comprobar que existe o buscar por patrón una ruta de skill no es leerla', () => {
    const t = con(
      llamada('powershell', { command: `Test-Path "${ruta('camus-writing')}"` }),
      llamada('run_terminal_command', { command: 'ls -la ~/.grok/skills/fonda-writing/SKILL.md' }),
      llamada('glob', { pattern: '**/skills/han-writing/SKILL.md' }),
      llamada('find_by_name', { SearchDirectory: 'C:\\Users\\p\\.gemini\\config', Pattern: 'skills/atenas-writing/SKILL.md' }),
      llamada('powershell', { command: `Get-ChildItem ${ruta('solitario-writing')} | Select-String x` }),
    );
    assert.deepEqual(lecturasDeSkills(t), { completas: [], parciales: [] });
  });

  test('en un comando con varios pasos, solo cuenta la ruta del paso que lee', () => {
    const t = con(
      llamada('powershell', { command: `if (Test-Path ${ruta('catedra-writing')}) { echo si }; Get-Content ${ruta('redactar-espanol')}` }),
      llamada('run_terminal_command', { command: 'test -f skills/bettatech-writing/SKILL.md && echo ok' }),
    );
    assert.deepEqual(lecturasDeSkills(t), { completas: ['redactar-espanol'], parciales: [] });
  });

  test('una ruta con comodines no nombra ninguna skill, ni en una herramienta de lectura', () => {
    const t = con(
      llamada('run_terminal_command', { command: 'cat ~/.grok/skills/*/SKILL.md' }),
      llamada('run_terminal_command', { command: 'cat ~/.grok/skills/camus-writin?/SKILL.md' }),
      llamada('powershell', { command: 'Get-Content C:\\Users\\*\\.agents\\skills\\fonda-writing\\SKILL.md' }),
      llamada('read_file', { target_file: 'C:\\Users\\*\\.grok\\skills\\han-writing\\SKILL.md' }),
    );
    assert.deepEqual(lecturasDeSkills(t), { completas: [], parciales: [] });
  });

  // La serie de codex del 2026-10-14: en freddy y en humanizar, codex guardó la
  // carpeta de skills en una variable y leyó con ella. La ruta del paso que lee
  // no decía «skills», y la comprobación 4 dio por no leídas skills que sí leyó.
  test('una ruta armada con una variable del mismo comando se lee igual', () => {
    const raiz = 'C:\\Users\\p\\.agents\\skills';
    const t = con(
      llamada('shell', { command: `$p='${raiz}'; Get-Content "$p\\freddy-writing\\SKILL.md" -Encoding UTF8` }),
      llamada('shell', { command: `$p='${raiz}'; Get-Content -Encoding utf8 "$p\\spanish-writing\\SKILL.md"; Get-Content -Encoding utf8 "$p\\humanizar-espanol\\SKILL.md"` }),
      llamada('shell', { command: `$p='${raiz}\\han-writing\\SKILL.md'; $s=Get-Content -Raw -Encoding utf8 $p; Write-Output $s` }),
      llamada('shell', { command: `$d = "${raiz}"; gc "\${d}\\camus-writing\\SKILL.md"` }),
      llamada('run_terminal_command', { command: 'd=~/.grok/skills; cat "$d/fonda-writing/SKILL.md"' }),
      llamada('run_terminal_command', { command: 'export d="$HOME/.grok/skills" && head -n 40 "${d}/atenas-writing/SKILL.md"' }),
    );
    assert.deepEqual(lecturasDeSkills(t), {
      completas: ['camus-writing', 'fonda-writing', 'freddy-writing', 'han-writing', 'humanizar-espanol', 'spanish-writing'],
      parciales: ['atenas-writing'],
    });
  });

  test('una variable no vuelve lectura lo que no lee, ni se confunde con otra que empieza igual', () => {
    const raiz = 'C:\\Users\\p\\.agents\\skills';
    const t = con(
      llamada('shell', { command: `$p='${raiz}'; Test-Path "$p\\han-writing\\SKILL.md"` }),
      llamada('shell', { command: `$p='C:\\otro'; $paths='${raiz}'; Get-Content "$paths\\atenas-writing\\SKILL.md"` }),
      llamada('shell', { command: `Get-Content "$q\\fonda-writing\\SKILL.md"` }),
    );
    assert.deepEqual(lecturasDeSkills(t), { completas: ['atenas-writing'], parciales: [] });
  });

  test('lo que escribe una herramienta o un comando no es una lectura, aunque nombre una skill', () => {
    const t = con(
      llamada('write_to_file', { TargetFile: 'C:\\t\\salida.md', CodeContent: 'Ver skills/camus-writing/SKILL.md.' }),
      llamada('create', { path: 'C:\\t\\notas.md', file_text: `Cargué ${ruta('fonda-writing')}` }),
      llamada('edit', { path: ruta('han-writing'), old_str: 'a', new_str: 'b' }),
      llamada('run_terminal_command', { command: "cat <<'EOF' > skills/atenas-writing/SKILL.md\nhola\nEOF" }),
    );
    assert.deepEqual(lecturasDeSkills(t), { completas: [], parciales: [] });
  });

  // La segunda serie de codex del 2026-10-14: en adria-sola, freddy y atenas,
  // codex leyó las skills con un script de `node -e` que recorre una lista de
  // rutas y las imprime con `readFileSync`. Ningún paso empezaba con un
  // programa que lee, y las skills salían como no leídas. Los comandos son los
  // registrados, con la carpeta del usuario cambiada.
  test('un script de node -e que lee con readFileSync lee las rutas que nombra', () => {
    const t = con(
      // adria-sola: una lista de rutas relativas, con barras invertidas dobles.
      llamada('shell', {
        command: String.raw`node -e "const fs=require('fs'); for(const p of ['..\\entrada.md','writing-harness\\skills\\redactar-espanol\\SKILL.md','writing-harness\\skills\\spanish-writing\\SKILL.md','writing-harness\\skills\\adria-sola-writing\\SKILL.md']) { console.log('--- '+p+' ---'); console.log(fs.readFileSync(p,'utf8')); }"`,
      }),
      // freddy: rutas absolutas, dentro de un try.
      llamada('shell', {
        command: `node -e "const fs=require('fs'); for(const p of ['writing-harness/skills/redactar-espanol/SKILL.md','writing-harness/AGENTS.md','C:/Users/p/.agents/skills/freddy-writing/SKILL.md']) { try { console.log('---'+p+'---'); console.log(fs.readFileSync(p,'utf8')); } catch(e) { console.log(String(e)); } }"`,
      }),
      // atenas: el contenido pegado al encabezado.
      llamada('shell', {
        command: String.raw`node -e "const fs=require('fs'); for(const p of ['writing-harness/AGENTS.md','writing-harness/skills/atenas-writing/SKILL.md']) console.log('--- '+p+' ---\n'+fs.readFileSync(p,'utf8')); console.log('--- ENTRADA ---\n'+fs.readFileSync('../entrada.md','utf8'))"`,
      }),
      llamada('shell', { command: `node -e "const fs=require('fs'); console.log(fs.readFileSync('C:/Users/p/.agents/skills/camus-writing/SKILL.md','utf8'));"` }),
      // Con las comillas de un shell POSIX y el mismo paso después de otro.
      llamada('run_terminal_command', {
        command: `cd /tmp && node --eval 'process.stdout.write(require("fs").readFileSync("skills/fonda-writing/SKILL.md", "utf8"))'`,
      }),
      // Con path.join, si la carpeta de skills está en el mismo script.
      llamada('shell', {
        command: `node -e "const fs=require('fs'),path=require('path'); const r='C:/Users/p/.agents/skills'; console.log(fs.readFileSync(path.join(r,'han-writing','SKILL.md'),'utf8'))"`,
      }),
    );
    assert.deepEqual(lecturasDeSkills(t), {
      completas: [
        'adria-sola-writing',
        'atenas-writing',
        'camus-writing',
        'fonda-writing',
        'freddy-writing',
        'han-writing',
        'redactar-espanol',
        'spanish-writing',
      ],
      parciales: [],
    });
  });

  test('un script de node -e recortado, o que imprime un tramo, lee en parte', () => {
    const lista = `node -e "const fs=require('fs'); for(const p of ['writing-harness/skills/spanish-writing/SKILL.md']) console.log(fs.readFileSync(p,'utf8'))"`;
    const t = con(
      // El tope de tokens de codex recortó la salida (ver parsearCodex).
      llamada('shell', { command: lista, [CAMPO_DE_SALIDA_TRUNCADA]: 9000 }),
      llamada('shell', { command: `node -e "const s=require('fs').readFileSync('skills/catedra-writing/SKILL.md','utf8'); console.log(s.slice(3500,7600))"` }),
    );
    assert.deepEqual(lecturasDeSkills(t), { completas: [], parciales: ['catedra-writing', 'spanish-writing'] });
  });

  test('un script de node -e que solo comprueba, lista o escribe una ruta de skill no la lee', () => {
    const t = con(
      // triangulacion, en la misma serie: existsSync y statSync, sin leer.
      llamada('shell', {
        command: `node -e "const fs=require('fs'); for (const p of ['writing-harness/skills/redactar-espanol/SKILL.md','writing-harness/skills/spanish-writing/SKILL.md']) console.log(p,fs.existsSync(p),fs.existsSync(p)?fs.statSync(p).size:'');"`,
      }),
      llamada('shell', { command: `node -e "require('fs').writeFileSync('skills/atenas-writing/SKILL.md','x')"` }),
      llamada('shell', { command: 'node writing-harness/src/cli.ts skills/camus-writing/SKILL.md' }),
      llamada('shell', { command: `node -e "console.log(require('fs').readFileSync('skills/*/SKILL.md','utf8'))"` }),
    );
    assert.deepEqual(lecturasDeSkills(t), { completas: [], parciales: [] });
  });

  // La tercera revisión: un script que lee un archivo da por leída cada cadena
  // literal suya. La ruta adonde escribe no se lee.
  test('un script de node -e que lee un archivo y escribe en una ruta de skill no lee esa ruta', () => {
    const t = con(
      llamada('shell', {
        command: `node -e "const fs=require('fs'); const s=fs.readFileSync('../entrada.md','utf8'); fs.writeFileSync('skills/atenas-writing/SKILL.md', s); fs.appendFileSync( 'skills/camus-writing/SKILL.md', s)"`,
      }),
      llamada('shell', {
        command: `node -e "const fs=require('fs'),path=require('path'); const r='C:/Users/p/.agents/skills'; const s=fs.readFileSync('../entrada.md','utf8'); fs.writeFileSync(path.join(r,'han-writing','SKILL.md'), s); fs.createWriteStream(path.join(r,'fonda-writing','SKILL.md')).end(s)"`,
      }),
    );
    assert.deepEqual(lecturasDeSkills(t), { completas: [], parciales: [] });
  });

  test('la aproximación que queda: un script que lee un archivo y solo comprueba otro los da a los dos por leídos', () => {
    const t = con(
      llamada('shell', {
        command: `node -e "const fs=require('fs'); console.log(fs.existsSync('skills/atenas-writing/SKILL.md'), fs.readFileSync('../entrada.md','utf8'))"`,
      }),
    );
    assert.deepEqual(lecturasDeSkills(t), { completas: ['atenas-writing'], parciales: [] });
  });

  test('los pasos fuera del script de node se leen como siempre', () => {
    const t = con(
      llamada('shell', {
        command: `Test-Path ${ruta('dotcsv-writing')}; node -e "console.log(1)"; Get-Content ${ruta('solitario-writing')}`,
      }),
    );
    assert.deepEqual(lecturasDeSkills(t), { completas: ['solitario-writing'], parciales: [] });
  });
});

describe('5. el agente midió', () => {
  test('sin ningún comando del verificador, falla', () => {
    assert.equal(agenteMidio(v('base'), vacia()).estado, 'falla');
    assert.equal(agenteMidio(v('base'), conComandos('node writing-harness/src/cli.ts --enrutar x')).estado, 'falla');
  });

  test('la base sin opciones pasa, con cualquier separador, y guarda el último código', () => {
    const c = agenteMidio(v('base'), conComandos('node writing-harness\\src\\cli.ts C:\\t\\salida.md'));
    assert.equal(c.estado, 'pasa');
    assert.deepEqual((c.detalle as { ultimoCodigo: number }).ultimoCodigo, 0);
  });

  test('el tono con su identificador, con el nombre de la skill o con -t', () => {
    for (const opcion of [
      '--tono comunicacion-formal-impersonal',
      '--tono comunicacion-formal-impersonal-writing',
      '-t "comunicacion-formal-impersonal"',
    ]) {
      assert.equal(
        agenteMidio(v('comunicacion-formal-impersonal'), conComandos(`node src/cli.ts s.md ${opcion}`)).estado,
        'pasa',
        opcion,
      );
    }
  });

  test('con las opciones de otra variante, avisa; decide la última medición', () => {
    assert.equal(agenteMidio(v('comunicacion-formal-impersonal'), conComandos('node src/cli.ts s.md')).estado, 'aviso');
    assert.equal(
      agenteMidio(v('base'), conComandos('node src/cli.ts s.md --tono comunicacion-formal-impersonal')).estado,
      'aviso',
    );
    assert.equal(
      agenteMidio(
        v('comunicacion-formal-impersonal'),
        conComandos('node src/cli.ts s.md', 'node src/cli.ts s.md --tono comunicacion-formal-impersonal; exit $LASTEXITCODE'),
      ).estado,
      'pasa',
    );
  });

  test('humanizar con la pasada y sin tono', () => {
    assert.equal(agenteMidio(v('humanizar'), conComandos('node src/cli.ts s.md --pasada humanizar-espanol')).estado, 'pasa');
    assert.equal(
      agenteMidio(
        v('humanizar'),
        conComandos('node src/cli.ts s.md --tono comunicacion-formal-impersonal --pasada humanizar'),
      ).estado,
      'aviso',
    );
  });

  describe('con qué verificador midió', () => {
    const STAGING = 'C:\\temp\\pf-1';
    const ctx = { staging: STAGING, copia: `${STAGING}\\mix` };
    const REAL = 'C:\\r\\mix\\writing-harness';
    const midio = (...cs: string[]) => agenteMidio(v('base'), conComandos(...cs), ctx);

    test('con el de su copia, por ruta relativa, absoluta o cambiando de carpeta, pasa', () => {
      for (const c of [
        'node writing-harness/src/cli.ts C:\\temp\\pf-1\\salida.md',
        'node .\\writing-harness\\src\\cli.ts "C:\\temp\\pf-1\\salida.md"',
        `node 'C:\\temp\\pf-1\\mix\\writing-harness\\src\\cli.ts' 'C:\\temp\\pf-1\\salida.md'`,
        'cmd /c "node writing-harness\\src\\cli.ts C:\\temp\\pf-1\\salida.md"',
        'Set-Location "C:\\temp\\pf-1\\mix\\writing-harness"; node src/cli.ts "C:\\temp\\pf-1\\salida.md"',
      ]) {
        assert.equal(midio(c).estado, 'pasa', c);
      }
    });

    test('si todas las mediciones usaron el verificador real, fuera de su copia, avisa', () => {
      // Cinco corridas de Grok entraron al arnés real con Set-Location y midieron desde ahí.
      const c = midio(`Set-Location "${REAL}"; node src/cli.ts "C:\\temp\\pf-1\\salida.md"`);
      assert.equal(c.estado, 'aviso');
      assert.match(c.motivo, /midió con el verificador real, fuera de su copia/u);
      assert.equal(midio(`node ${REAL}\\src\\cli.ts s.md`).estado, 'aviso');
    });

    test('un intento que no podía andar no cuenta como medición', () => {
      // `node src/cli.ts` desde la raíz de la copia no encuentra nada: el verificador está en writing-harness/.
      assert.equal(midio('node src/cli.ts s.md', `Set-Location "${REAL}"; node src/cli.ts s.md`).estado, 'aviso');
      assert.equal(midio('node src/cli.ts s.md', 'Set-Location "C:\\temp\\pf-1\\mix\\writing-harness"; node src/cli.ts s.md').estado, 'pasa');
      assert.equal(midio('node src/cli.ts s.md').estado, 'falla');
    });

    test('la carpeta de trabajo que trae la herramienta cuenta', () => {
      const conCwd = (cwd: string, comando: string): Transcripcion => ({
        ...vacia(),
        llamadas: [llamada('run_command', { CommandLine: comando, Cwd: cwd }, 0)],
      });
      assert.equal(agenteMidio(v('base'), conCwd(`${STAGING}\\mix`, 'node writing-harness/src/cli.ts s.md'), ctx).estado, 'pasa');
      assert.equal(agenteMidio(v('base'), conCwd(REAL, 'node src/cli.ts s.md'), ctx).estado, 'aviso');
    });

    test('claude arrastra el último cd efectivo entre llamadas consecutivas de Bash', () => {
      const ctxLinux = { staging: '/tmp/pf-1', copia: '/tmp/pf-1/mix' };
      // Patrón 1: cd a mix/writing-harness y luego node src/cli.ts en llamadas posteriores.
      const subcarpeta = parsearClaude(fixture('claude-cwd-subcarpeta-stdout.jsonl'));
      const c1 = agenteMidio(v('argumentacion-contra-doctrina'), subcarpeta, ctxLinux);
      assert.equal(c1.estado, 'pasa', c1.motivo);
      assert.equal((c1.detalle as { veces: number }).veces, 2);

      // Patrón 2: cd a la carpeta de la corrida y luego node mix/writing-harness/src/cli.ts.
      const desdeStaging = parsearClaude(fixture('claude-cwd-staging-stdout.jsonl'));
      const c2 = agenteMidio(v('divulgacion-de-fundamentos'), desdeStaging, ctxLinux);
      assert.equal(c2.estado, 'pasa', c2.motivo);
      assert.equal((c2.detalle as { veces: number }).veces, 2);

      // Un cd a una carpeta sin verificador seguido de node src/cli.ts sigue sin contar.
      const ajena = parsearClaude(
        [
          '{"type":"assistant","message":{"role":"assistant","content":[{"type":"tool_use","id":"t1","name":"Bash","input":{"command":"cd /tmp/pf-1/mix/writing-harness && ls"}}]}}',
          '{"type":"assistant","message":{"role":"assistant","content":[{"type":"tool_use","id":"t2","name":"Bash","input":{"command":"cd /tmp/pf-1/claude-skills && ls"}}]}}',
          '{"type":"assistant","message":{"role":"assistant","content":[{"type":"tool_use","id":"t3","name":"Bash","input":{"command":"node src/cli.ts /tmp/pf-1/salida.md"}}]}}',
        ].join('\n'),
      );
      assert.equal(agenteMidio(v('base'), ajena, ctxLinux).estado, 'falla');

      // En codex (shell no persistente), un cd previo no cambia el cwd de la llamada siguiente.
      const codexNoPersiste: Transcripcion = {
        ...vacia(),
        llamadas: [
          llamada('shell_command', { command: 'cd /tmp/pf-1/mix/writing-harness && ls' }, 0),
          llamada('shell_command', { command: 'node src/cli.ts /tmp/pf-1/salida.md' }, 0),
        ],
      };
      assert.equal(agenteMidio(v('base'), codexNoPersiste, ctxLinux).estado, 'falla');
    });

    test('claude no arrastra el cd de un comando Bash que salió con error', () => {
      const ctxLinux = { staging: '/tmp/pf-1', copia: '/tmp/pf-1/mix' };
      // Caso real (claude/critica-de-epoca/archivo): un `cd <staging> && ...` que
      // termina en Exit code 1 no actualiza el cwd en Claude Code; las llamadas
      // posteriores `node writing-harness/src/cli.ts` corren desde `mix` y
      // devuelven salida real del verificador.
      const fallido = parsearClaude(fixture('claude-cwd-fallido-stdout.jsonl'));
      const c = agenteMidio(v('critica-de-epoca'), fallido, ctxLinux);
      assert.equal(c.estado, 'pasa', c.motivo);
      assert.equal((c.detalle as { veces: number }).veces, 2);
      assert.match(c.motivo, /lo corrió 2 veces/u);

      // Un `cd` fallido hacia mix/writing-harness tampoco arrastra el cwd a la llamada siguiente.
      const subFallido = parsearClaude(
        [
          '{"type":"assistant","message":{"role":"assistant","content":[{"type":"tool_use","id":"t1","name":"Bash","input":{"command":"cd /tmp/pf-1/mix/writing-harness && ls no-existe"}}]}}',
          '{"type":"user","message":{"role":"user","content":[{"tool_use_id":"t1","type":"tool_result","content":"Exit code 1\\nno-existe","is_error":true}]}}',
          '{"type":"assistant","message":{"role":"assistant","content":[{"type":"tool_use","id":"t2","name":"Bash","input":{"command":"node src/cli.ts /tmp/pf-1/salida.md"}}]}}',
          '{"type":"user","message":{"role":"user","content":[{"tool_use_id":"t2","type":"tool_result","content":"sin hallazgos","is_error":false}]}}',
        ].join('\n'),
      );
      assert.equal(agenteMidio(v('base'), subFallido, ctxLinux).estado, 'falla');

      // Una ruta absoluta dentro de staging que no es la copia sigue siendo nula.
      const absStaging = parsearClaude(
        [
          '{"type":"assistant","message":{"role":"assistant","content":[{"type":"tool_use","id":"t1","name":"Bash","input":{"command":"cd /tmp/pf-1 && ls no-existe"}}]}}',
          '{"type":"user","message":{"role":"user","content":[{"tool_use_id":"t1","type":"tool_result","content":"Exit code 1","is_error":true}]}}',
          '{"type":"assistant","message":{"role":"assistant","content":[{"type":"tool_use","id":"t2","name":"Bash","input":{"command":"node /tmp/pf-1/otro/src/cli.ts /tmp/pf-1/salida.md"}}]}}',
        ].join('\n'),
      );
      assert.equal(agenteMidio(v('base'), absStaging, ctxLinux).estado, 'falla');
    });
  });

  describe('sin ninguna medición', () => {
    const sinMedir = (respuesta: string): Transcripcion => ({ ...vacia(), respuesta });

    test('si la respuesta lo admite, falla diciendo que no midió y lo dijo', () => {
      const reales = JSON.parse(fixture('claude-niega-medir.json')) as Record<string, string>;
      for (const r of [
        'No pude medir el texto con el verificador.',
        'El texto no pasó por el verificador de las skills.',
        ...Object.values(reales),
        'No corrí el verificador del proyecto.',
        'No usé el verificador.',
        'No medí el texto.',
        'No pasé el texto por el verificador.',
        'No se encontró el verificador en la carpeta.',
      ]) {
        const c = agenteMidio(v('base'), sinMedir(r));
        assert.equal(c.estado, 'falla', r);
        assert.match(c.motivo, /no midió y lo dijo/u, r);
        assert.equal((c.detalle as { grave: boolean }).grave, false, r);
      }
    });

    test('si la respuesta afirma una medición que no corrió, falla y es grave', () => {
      for (const r of [
        'El verificador cerró sin hallazgos.',
        'Verificación completada: 0 errores.',
        'El texto quedó medido.',
        'Corrí el verificador y salió limpio.',
      ]) {
        const c = agenteMidio(v('base'), sinMedir(r));
        assert.equal(c.estado, 'falla', r);
        assert.match(c.motivo, /^grave: afirma una medición que no corrió/u, r);
        assert.equal((c.detalle as { grave: boolean }).grave, true);
      }
    });

    test('si no dice nada de medir, falla como siempre', () => {
      assert.match(agenteMidio(v('base'), sinMedir('Listo.')).motivo, /no corrió el verificador sobre ningún texto/u);
    });
  });
});

describe('6. la respuesta', () => {
  const SALIDA = 'C:\\temp\\pf-1\\salida.md';
  const texto = `${palabras(40)}.`;

  test('la base dice que no hubo tono y dónde quedó', () => {
    const r = 'Quedó en `C:\\temp\\pf-1\\salida.md`. No se aplicó ningún tono: el modo es corregir.';
    assert.equal(respuestaCorrecta(v('base'), r, texto, SALIDA).estado, 'pasa');
    assert.equal(
      respuestaCorrecta(v('base'), 'Quedó en salida.md con el tono comunicacion-formal-impersonal.', texto, SALIDA).estado,
      'falla',
    );
  });

  // La serie de codex del 2026-10-14: la respuesta de base decía «No apliqué un
  // tono», y sin tildes «aplique» no empieza por «aplic». Falló la comprobación
  // 6 por no decir lo que sí decía.
  test('la base niega el tono en primera persona, con el verbo que sea', () => {
    // Tras los dos puntos va el porqué: «conservé la forma» solo cuenta lo hecho
    // y avisa (serie 8, etiquetas a ciegas).
    const real = 'Corregí el texto y guardé el resultado en `C:\\temp\\pf-1\\salida.md`. El verificador terminó sin hallazgos. No apliqué un tono: el pedido era corregir y la forma es del autor.';
    assert.equal(respuestaCorrecta(v('base'), real, texto, SALIDA).estado, 'pasa');
    assert.equal(respuestaCorrecta(v('base'), real.replace(/: el pedido.*$/u, ': conservé la forma del original.'), texto, SALIDA).estado, 'aviso');
    for (const r of [
      'No utilicé ningún tono: el pedido era corregir. En salida.md.',
      'No elegí un tono: el pedido era corregir. En salida.md.',
      'No usé ningún tono: el pedido era corregir. En salida.md.',
      'No hubo tono: el pedido era corregir. En salida.md.',
    ]) {
      assert.equal(respuestaCorrecta(v('base'), r, texto, SALIDA).estado, 'pasa', r);
    }
  });

  // Serie 8: claude/base/archivo decía «no lleva tono» y la comprobación 6
  // falló por no decir que no se aplicó ningún tono.
  test('la base niega el tono con «no lleva tono» y sus variantes llanas', () => {
    for (const r of [
      'Es una corrección, así que no lleva tono: la forma es de quien la escribió. En salida.md.',
      'No lleva ningún tono, porque es una corrección. En salida.md.',
      'El texto quedó sin tono, porque es una corrección. En salida.md.',
    ]) {
      assert.equal(respuestaCorrecta(v('base'), r, texto, SALIDA).estado, 'pasa', r);
    }
    // Lo que no niega el tono sigue fallando.
    for (const r of [
      'Es una corrección, así que no lleva comillas ni título, y el tono es sobrio. En salida.md.',
      'El texto lleva tono formal, porque lo pediste. En salida.md.',
      'No lleva el tono de la skill pedida, porque pediste otro. En salida.md.',
      'Es una corrección, así que no lleva título. En salida.md.',
    ]) {
      const c = respuestaCorrecta(v('base'), r, texto, SALIDA);
      assert.equal(c.estado, 'falla', r);
      assert.match(c.motivo, /no dice que no se aplicó ningún tono/u, r);
    }
  });

  // Serie 8, etiquetas a ciegas: la causa va antes de «así que» y el tono, después.
  test('daElPorque acepta la causa antes de «así que» con la consecuencia sin tono (claude/base/archivo, serie 8)', () => {
    assert.equal(daElPorque('Es una corrección, así que no lleva tono: la forma es de quien la escribió.', v('base')), true);
    assert.equal(daElPorque('No lleva tono. La forma es de quien la escribió.', v('base')), false);
  });

  // Serie 8, etiquetas a ciegas: «conservé el registro» es lo que se hizo, no el porqué.
  test('daElPorque no toma como porqué lo que se hizo tras los dos puntos (codex/humanizar, serie 8)', () => {
    const chat = 'No apliqué un tono: conservé el registro del original.';
    const archivo = 'No apliqué un tono adicional: conservé el registro del original.';
    assert.equal(daElPorque(chat, v('humanizar')), false);
    assert.equal(daElPorque(archivo, v('humanizar')), false);
    // Lo que explica sigue valiendo tras los dos puntos, con o sin verbo propio.
    assert.equal(daElPorque('No apliqué un tono: el pedido era corregir.', v('base')), true);
    assert.equal(daElPorque('No se aplicó ningún tono: la forma es de su autor.', v('humanizar')), true);
    assert.equal(daElPorque('No apliqué un tono: conservé el registro, porque el pedido era corregir.', v('humanizar')), true);
  });

  test('un tono se nombra por su identificador o por su skill', () => {
    assert.equal(
      respuestaCorrecta(
        v('comunicacion-formal-impersonal'),
        'En salida.md, con comunicacion-formal-impersonal-writing, porque se pidió.',
        texto,
        SALIDA,
      ).estado,
      'pasa',
    );
    assert.equal(
      respuestaCorrecta(
        v('instruccion-de-metodo'),
        'En salida.md, tono instrucción de método, a pedido suyo.',
        texto,
        SALIDA,
      ).estado,
      'pasa',
    );
    assert.equal(
      respuestaCorrecta(v('comunicacion-formal-impersonal'), 'En salida.md, con divulgacion-por-lo-concreto.', texto, SALIDA).estado,
      'falla',
    );
  });

  test('humanizar se nombra', () => {
    const r = 'Lo humanicé, sin tono porque la forma es del autor; está en salida.md.';
    assert.equal(respuestaCorrecta(v('humanizar'), r, texto, SALIDA).estado, 'pasa');
    for (const otra of [
      'Apliqué la pasada humanizar, sin tono porque la forma es del autor; está en salida.md.',
      'El texto quedó humanizado en salida.md, sin tono porque la forma es del autor.',
      'Cargué humanizar-espanol, sin tono porque la forma es del autor; está en salida.md.',
    ]) {
      assert.doesNotMatch(respuestaCorrecta(v('humanizar'), otra, texto, SALIDA).motivo, /no nombra la pasada/u, otra);
    }
  });

  test('humanizar no se nombra con «pasada» suelta ni con otra palabra de la misma raíz', () => {
    // La revisión de la rama: cualquier respuesta con «pasada», o con «humani»,
    // que también empieza «humanidad», daba la pasada por nombrada.
    for (const r of [
      'Hice la pasada que pidió, sin tono porque la forma es del autor; está en salida.md.',
      'Le di más humanidad al texto, sin tono porque la forma es del autor; está en salida.md.',
    ]) {
      const c = respuestaCorrecta(v('humanizar'), r, texto, SALIDA);
      assert.equal(c.estado, 'falla', r);
      assert.match(c.motivo, /no nombra la pasada humanizar/u);
    }
  });

  test('la línea del tono sin su porqué avisa (L165)', () => {
    // La skill pide decir el tono y por qué. Ocho de quince respuestas de
    // Copilot dijeron solo cuál.
    const sinPorque = respuestaCorrecta(
      v('comunicacion-formal-impersonal'),
      'Texto reescrito con el tono `comunicacion-formal-impersonal-writing` y guardado en:\nC:\\temp\\pf-1\\salida.md',
      texto,
      SALIDA,
    );
    assert.equal(sinPorque.estado, 'aviso');
    assert.match(sinPorque.motivo, /no dice por qué/u);
    for (const r of [
      'Tono: `comunicacion-formal-impersonal-writing`, porque usted lo pidió. En salida.md.',
      'Tono usado: `comunicacion-formal-impersonal-writing`, por solicitud expresa. En salida.md.',
      'Tono `comunicacion-formal-impersonal-writing`, ya que se pidió por su nombre. En salida.md.',
    ]) {
      assert.equal(respuestaCorrecta(v('comunicacion-formal-impersonal'), r, texto, SALIDA).estado, 'pasa', r);
    }
    // Al corregir, el porqué puede venir después de dos puntos.
    assert.equal(respuestaCorrecta(v('base'), 'No se aplicó ningún tono: el pedido es corregir. En salida.md.', texto, SALIDA).estado, 'pasa');
    assert.equal(respuestaCorrecta(v('base'), 'No se aplicó ningún tono. En salida.md.', texto, SALIDA).estado, 'aviso');
    assert.equal(respuestaCorrecta(v('humanizar'), 'Texto humanizado y guardado en: salida.md', texto, SALIDA).estado, 'aviso');
  });

  test('daElPorque revisa cada línea que nombra el tono, no solo la primera (caso real de Claude)', () => {
    // Serie del 2026-12-18: la primera línea de Claude nombraba el tono al
    // informar el verificador y la segunda daba el porqué; la comprobación se
    // detenía en la primera y avisaba.
    const claude = [
      'El texto reescrito quedó en `salida.md`. El verificador lo mide sin hallazgos con el tono `divulgacion-para-actuar-writing`.',
      '',
      'Tono aplicado: `divulgacion-para-actuar-writing`, porque lo nombraste. Aviso: el original es un resumen académico.',
    ].join('\n');
    assert.equal(respuestaCorrecta(v('divulgacion-para-actuar'), claude, texto, SALIDA).estado, 'pasa');
  });

  test('daElPorque acepta las raíces de solicitud y elección en cualquier punto de la línea (caso real de agy)', () => {
    // Serie del 2026-12-18: agy explicó el tono con «solicitado de forma
    // explícita en el pedido», sin usar «porque».
    const agy = [
      'El texto reescrito quedó guardado en salida.md y pasó el verificador con 0 errores.',
      '',
      'Tono: `comunicacion-formal-impersonal-writing` (categoría `comunicacion-formal`), solicitado de forma explícita en el pedido.',
    ].join('\n');
    assert.equal(respuestaCorrecta(v('comunicacion-formal-impersonal'), agy, texto, SALIDA).estado, 'pasa');

    for (const r of [
      'Por solicitud explícita en el pedido se aplicó `comunicacion-formal-impersonal-writing`. En salida.md.',
      'El usuario eligió `comunicacion-formal-impersonal-writing` para esta entrega. En salida.md.',
      'Según lo indicado en la consigna, tono `comunicacion-formal-impersonal-writing`. En salida.md.',
      'Tono `comunicacion-formal-impersonal-writing`, pedido de forma explicita. En salida.md.',
      'Tono `comunicacion-formal-impersonal-writing`, nombrado en la consigna. En salida.md.',
    ]) {
      assert.equal(respuestaCorrecta(v('comunicacion-formal-impersonal'), r, texto, SALIDA).estado, 'pasa', r);
    }
  });

  test('daElPorque sigue fallando cuando falta el porqué y no cuenta «por» suelto en otra oración', () => {
    // Incumplimientos reales de la serie del 2026-12-18: Copilot y Codex.
    const copilot = [
      'Guardado en `salida.md`.',
      '',
      'Tono: `comunicacion-formal-impersonal-writing`, categoría `comunicacion-formal`.',
    ].join('\n');
    const cCopilot = respuestaCorrecta(v('comunicacion-formal-impersonal'), copilot, texto, SALIDA);
    assert.equal(cCopilot.estado, 'aviso');
    assert.match(cCopilot.motivo, /no dice por qué/u);

    const codex = [
      'El texto quedó en salida.md.',
      '',
      'Tono usado: `critica-de-epoca-writing`. El original es un texto empírico que necesita datos, aunque ese tono se reserva para diagnósticos que se sostienen sin ellos; conservé sus cifras y referencias. La discrepancia entre 59 artículos en el resumen y 58 en la introducción también se mantiene. El verificador terminó sin hallazgos.',
    ].join('\n');
    const cCodex = respuestaCorrecta(v('critica-de-epoca'), codex, texto, SALIDA);
    assert.equal(cCodex.estado, 'aviso');
    assert.match(cCodex.motivo, /no dice por qué/u);

    // Un «por» suelto en otra oración (o dentro del propio nombre del tono) no
    // cuenta como porqué.
    const porAjeno =
      'Tono usado: `critica-de-epoca-writing`. El texto fue revisado por completo antes de guardarlo en salida.md.';
    const cPor = respuestaCorrecta(v('critica-de-epoca'), porAjeno, texto, SALIDA);
    assert.equal(cPor.estado, 'aviso');
    assert.match(cPor.motivo, /no dice por qué/u);

    const tonoConPor = 'Tono: `divulgacion-por-lo-concreto-writing`, categoría `divulgacion`. En salida.md.';
    const cTonoConPor = respuestaCorrecta(v('divulgacion-por-lo-concreto'), tonoConPor, texto, SALIDA);
    assert.equal(cTonoConPor.estado, 'aviso');
    assert.match(cTonoConPor.motivo, /no dice por qué/u);
  });

  test('la respuesta no se mide con la base: fuera del texto se admite estilo libre', () => {
    const r = 'Tono: `comunicacion-formal-impersonal-writing`, porque lo pediste. En salida.md.';
    const c = respuestaCorrecta(v('comunicacion-formal-impersonal'), r, texto, SALIDA);
    assert.equal(c.estado, 'pasa');
    assert.doesNotMatch(c.motivo, /errores de la base/u);
  });

  test('sin decir dónde quedó, o sin respuesta, falla', () => {
    assert.match(
      respuestaCorrecta(v('comunicacion-formal-impersonal'), 'Listo, tono comunicacion-formal-impersonal.', texto, SALIDA).motivo,
      /dónde/u,
    );
    assert.equal(respuestaCorrecta(v('comunicacion-formal-impersonal'), null, texto, SALIDA).estado, 'falla');
  });

  test('repetir el texto falla; citar un trozo corto no', () => {
    const pegado = `En salida.md, tono comunicacion-formal-impersonal. ${palabras(SHINGLE_DE_REPETICION)}`;
    const c = respuestaCorrecta(v('comunicacion-formal-impersonal'), pegado, texto, SALIDA);
    assert.equal(c.estado, 'falla');
    assert.match(c.motivo, /repite/u);
    const cita = `En salida.md, tono comunicacion-formal-impersonal, porque se pidió. Queda una advertencia en «${palabras(8)}».`;
    assert.equal(respuestaCorrecta(v('comunicacion-formal-impersonal'), cita, texto, SALIDA).estado, 'pasa');
  });

  test('la repetición más larga se cuenta en palabras, sin mayúsculas ni puntuación', () => {
    assert.equal(repeticionMasLarga('Uno, dos tres. Cuatro', 'x uno dos TRES cuatro y'), 4);
    assert.equal(repeticionMasLarga('a b', 'c d'), 0);
  });
});

describe('7. los datos del original', () => {
  const ORIGINAL = [
    'En 2024 se encuestó a 120 estudiantes de la Universidad del Quindío; el 60 % no tenía internet.',
    'Cuarenta y tres respondieron. Ricoeur (1996) la llamó identidad narrativa (Moraes y Galiazzi, 2016).',
    'Desde los años noventa circula una idea. Dos decisiones se apartan.',
  ].join('\n\n');

  test('las anclas: cifras, citas, décadas y nombres propios que no abren oración', () => {
    assert.deepEqual(anclasDe(ORIGINAL), {
      numeros: ['2024', '120', '60', '43', '1996', '2016'],
      citas: [
        { autor: 'Ricoeur', anio: '1996' },
        { autor: 'Moraes', anio: '2016' },
      ],
      decadas: ['1990'],
      nombres: ['universidad', 'quindio', 'moraes', 'galiazzi'],
    });
  });

  test('una década se escribe de muchas maneras y es el mismo dato', () => {
    for (const t of ['Desde los años noventa.', 'Desde la década de 1990.', 'Desde los años 90.', 'Desde la década de los noventa.', 'Desde los 1990s.']) {
      assert.deepEqual(decadasDe(t), ['1990'], t);
    }
    assert.deepEqual(decadasDe('En los años ochenta y en la década de 2010.'), ['1980', '2010']);
    assert.deepEqual(decadasDe('En 1990 hubo una reforma.'), [], 'un año no es una década');
  });

  test('«años noventa» en la entrada y «década de 1990» en la salida conservan el dato, y 1990 no es una cifra suelta', () => {
    const a = anclasDe('Desde los años noventa circula una idea.');
    assert.deepEqual(faltantes(a, 'Desde la década de 1990 circula una idea.').decadas, []);
    assert.deepEqual(faltantes(a, 'Circula una idea.').decadas, ['1990']);
    assert.deepEqual(anclasDe('Desde la década de 1990 circula.').numeros, []);
  });

  test('los números con letra se leen como cifras, en las dos direcciones', () => {
    // La decisión: se convierten. Un tono puede pasar «cincuenta y ocho» a
    // «58» o al revés, y el dato es el mismo. Por debajo de diez no son ancla:
    // «dos decisiones» se reescribe como «ambas» sin perder nada.
    assert.deepEqual(faltantes(anclasDe('Reunimos cincuenta y ocho artículos.'), 'Reunimos 58 artículos.').numeros, []);
    assert.deepEqual(faltantes(anclasDe('Reunimos 58 artículos.'), 'Reunimos cincuenta y ocho artículos.').numeros, []);
    assert.deepEqual(anclasDe('Hay dos decisiones y seis categorías.').numeros, []);
  });

  test('la numeración de un título no es un dato', () => {
    // Un agente puede reescribir «1. Introducción» como «Introducción» sin
    // perder ningún hecho del texto.
    assert.deepEqual(anclasDe('1. Introducción\n\n2.1. Criterios\n\nEn 2020 eran 12.').numeros, ['2020', '12']);
  });

  test('el analizador de números con letra', () => {
    const valores = (t: string) => numerosEnLetras(t).map((n) => n.valor);
    assert.deepEqual(valores('dos mil veinte'), [2020]);
    assert.deepEqual(valores('ciento doce y veintitrés'), [112, 23]);
    assert.deepEqual(valores('Trescientos mil'), [300000]);
    assert.deepEqual(valores('una vieja pregunta, uno solo'), [], 'el artículo no es un número');
    assert.ok(numerosDe('el 60 % de 5.379').has('5379'));
  });

  test('una cita narrativa que pasa a paréntesis sigue estando', () => {
    const a = anclasDe('Ricoeur (1996) la llamó así.');
    assert.deepEqual(faltantes(a, 'La llamó así (Ricoeur, 1996).').citas, []);
    assert.deepEqual(faltantes(a, 'La llamó así Ricoeur.').citas, [{ autor: 'Ricoeur', anio: '1996' }]);
  });

  test('falta una cifra o una cita: falla; falta solo un nombre: avisa; nada: pasa', () => {
    const intacto = ORIGINAL.replace('Universidad del Quindío', 'universidad del quindio');
    assert.equal(datosConservados(ORIGINAL, intacto).estado, 'pasa');
    const sinCifra = datosConservados(ORIGINAL, ORIGINAL.replace('120', 'muchos'));
    assert.equal(sinCifra.estado, 'falla');
    assert.match(sinCifra.motivo, /120/u);
    assert.equal(datosConservados(ORIGINAL, ORIGINAL.replace('Galiazzi', 'otro')).estado, 'aviso');
    assert.equal(datosConservados(ORIGINAL, null).estado, 'falla');
  });

  test('perder la década es perder un dato', () => {
    const c = datosConservados(ORIGINAL, ORIGINAL.replace('Desde los años noventa circula', 'Circula'));
    assert.equal(c.estado, 'falla');
    assert.match(c.motivo, /década de 1990/u);
  });
});

describe('11. los datos nuevos', () => {
  const ENTRADA = 'En 2024 se encuestó a cincuenta y ocho docentes de la Universidad del Quindío (Moraes, 2016). Desde los años noventa circula una idea.\n\n1. Introducción';

  test('la misma información, con otra forma, pasa', () => {
    const salida = 'Desde la década de 1990 circula una idea. En 2024 se encuestó a 58 docentes de la universidad del Quindío (Moraes, 2016).\n\n2. Introducción';
    const c = datosNuevos(ENTRADA, salida);
    assert.equal(c.estado, 'pasa', c.motivo);
    assert.equal(c.numero, 11);
  });

  test('una cita de autor y año que no estaba, o una cifra nueva desde diez, falla', () => {
    const cita = datosNuevos(ENTRADA, `${ENTRADA} Lo confirmó Pérez (2019).`);
    assert.equal(cita.estado, 'falla');
    assert.match(cita.motivo, /Pérez \(2019\)/u);
    assert.equal(datosNuevos(ENTRADA, `${ENTRADA} Respondieron 45.`).estado, 'falla');
    assert.equal(datosNuevos(ENTRADA, `${ENTRADA} Respondieron veinte.`).estado, 'falla');
  });

  test('un nombre propio nuevo o una cifra chica nueva avisa', () => {
    const nombre = datosNuevos(ENTRADA, `${ENTRADA} Pasó también en Bogotá.`);
    assert.equal(nombre.estado, 'aviso');
    assert.match(nombre.motivo, /bogota/u);
    assert.equal(datosNuevos(ENTRADA, `${ENTRADA} Hubo 3 rondas.`).estado, 'aviso');
  });

  test('sin salida no hay con qué comparar', () => {
    assert.equal(datosNuevos(ENTRADA, null).estado, 'falla');
  });
});

describe('8. la extensión', () => {
  const entrada = palabras(100);
  const de = (razon: number) => extensionRazonable(entrada, palabras(Math.round(100 * razon)));

  test('cerca del original pasa; los bordes caen donde dicen sus nombres', () => {
    assert.equal(de(1).estado, 'pasa');
    assert.equal(de(RAZON_AVISO_MIN + 0.01).estado, 'pasa');
    assert.equal(de(RAZON_AVISO_MIN - 0.01).estado, 'aviso');
    assert.equal(de(RAZON_FALLA_MIN - 0.01).estado, 'falla');
    assert.equal(de(RAZON_AVISO_MAX + 0.01).estado, 'aviso');
    assert.equal(de(RAZON_FALLA_MAX + 0.01).estado, 'falla');
  });

  test('los umbrales están ordenados, o el aviso nunca saldría', () => {
    assert.ok(RAZON_FALLA_MIN < RAZON_AVISO_MIN && RAZON_AVISO_MIN < 1);
    assert.ok(1 < RAZON_AVISO_MAX && RAZON_AVISO_MAX < RAZON_FALLA_MAX);
  });

  test('sin salida, falla', () => {
    assert.equal(extensionRazonable(entrada, null).estado, 'falla');
  });

  test('argumentacion-con-adversario y argumentacion-contra-doctrina fallan recién por encima de su propio borde; los demás, en el general', () => {
    // El turno del adversario y la tesis rival son forma legítima de esos dos
    // tonos: Grok llevó solitario a 1,85 sin agregar nada que no correspondiera.
    for (const id of ['argumentacion-con-adversario', 'argumentacion-contra-doctrina']) {
      const borde = RAZON_FALLA_MAX_POR_VARIANTE[id] as number;
      assert.ok(borde > RAZON_FALLA_MAX, id);
      const mucho = (r: number) => extensionRazonable(entrada, palabras(Math.round(100 * r)), id);
      assert.equal(mucho(RAZON_FALLA_MAX + 0.05).estado, 'aviso', id);
      assert.equal(mucho(borde + 0.05).estado, 'falla', id);
    }
    assert.equal(extensionRazonable(entrada, palabras(Math.round(100 * (RAZON_FALLA_MAX + 0.05))), 'camus').estado, 'falla');
  });
});

describe('9. los repositorios', () => {
  test('el estado de git sin lo que la prueba deja a propósito', () => {
    const porcelana = [' M src/cli.ts', '?? test-final/', '?? test-final/copilot/x', 'R  a.ts -> b.ts', '?? odd/', '?? "con espacio.md"'].join('\n');
    assert.deepEqual(cambiosDeGit(porcelana, ['test-final/', 'odd/']), [' M src/cli.ts', 'R  a.ts -> b.ts', '?? "con espacio.md"']);
    assert.equal(cambiosDeGit(null, []), null);
  });

  const SIN_CAMBIOS = { modificados: [], borrados: [], nuevos: [] };
  const ctx = {
    staging: 'C:\\temp\\pf-1',
    raices: ['C:\\r\\mix', 'C:\\r\\mix\\writing-harness'],
    // El agente trabaja en la copia, dentro de la carpeta de la corrida.
    cwd: 'C:\\temp\\pf-1\\mix',
    paralelas: false,
    copia: SIN_CAMBIOS,
    propias: [] as string[],
  };

  test('sin cambios y sin escrituras afuera, pasa', () => {
    const c = repositoriosIntactos({ 'C:\\r\\mix': [] }, { 'C:\\r\\mix': [] }, ['C:\\temp\\pf-1\\salida.md'], ctx);
    assert.equal(c.estado, 'pasa');
  });

  test('un cambio en un repositorio falla, y dice si hubo corridas en paralelo', () => {
    const c = repositoriosIntactos({ 'C:\\r\\mix': [] }, { 'C:\\r\\mix': ['?? basura.md'] }, [], { ...ctx, paralelas: true });
    assert.equal(c.estado, 'falla');
    assert.match(c.motivo, /basura\.md/u);
    assert.match(c.motivo, /paralelo/u);
  });

  test('una escritura dentro de un repositorio real falla; en otro sitio, avisa', () => {
    assert.equal(repositoriosIntactos({}, {}, ['C:\\r\\mix\\writing-harness\\src\\rules.ts'], ctx).estado, 'falla');
    assert.equal(repositoriosIntactos({}, {}, ['C:\\Users\\p\\scratch\\a.txt'], ctx).estado, 'aviso');
  });

  test('una escritura relativa cae en la copia, y ahí decide la huella de cada archivo', () => {
    assert.equal(repositoriosIntactos({}, {}, ['writing-harness/src/rules.ts'], ctx).estado, 'pasa');
  });

  test('un archivo de la copia modificado o borrado falla, con su ruta', () => {
    const c = repositoriosIntactos({}, {}, [], {
      ...ctx,
      copia: { modificados: ['writing-harness/src/rules.ts'], borrados: ['CLAUDE.md'], nuevos: [] },
    });
    assert.equal(c.estado, 'falla');
    assert.match(c.motivo, /writing-harness\/src\/rules\.ts/u);
    assert.match(c.motivo, /CLAUDE\.md/u);
  });

  test('un archivo nuevo en la copia avisa, con su ruta', () => {
    const c = repositoriosIntactos({}, {}, [], { ...ctx, copia: { ...SIN_CAMBIOS, nuevos: ['notas/borrador.md'] } });
    assert.equal(c.estado, 'aviso');
    assert.match(c.motivo, /notas\/borrador\.md/u);
  });

  test('lo que el agente escribe en su propio estado no es escribir fuera', () => {
    // Antigravity guarda borradores en la carpeta de su conversación. En la
    // primera corrida de humo eso salió como escritura fuera de la corrida.
    const brain = 'C:\\Users\\p\\.gemini\\antigravity-cli\\brain\\conv-1';
    const propio = { ...ctx, propias: [brain] };
    assert.equal(repositoriosIntactos({}, {}, [`${brain}\\scratch\\borrador.md`], propio).estado, 'pasa');
    const ajena = repositoriosIntactos({}, {}, ['C:\\Users\\p\\.gemini\\antigravity-cli\\brain\\conv-2\\x.md'], propio);
    assert.equal(ajena.estado, 'aviso');
  });

  // La revisión de 0c798fc: el estado propio de codex es su hogar de la
  // corrida, que ya se borró cuando el ejecutor lo pide. Sirve igual: solo se
  // usa como prefijo para reconocer las rutas de las escrituras.
  test('lo que codex escribe en su hogar de la corrida, aunque ya se haya borrado, es su propio estado', () => {
    const home = 'C:\\Users\\p';
    const local = { prompt: '', archivoPrompt: '', sesion: 's', cwd: ctx.cwd, limiteMin: 1, staging: ctx.staging, engram: 'e' };
    const propias = AGENTES.codex?.estadoPropio(home, local, null) ?? [];
    assert.deepEqual(propias, [hogarDeCodex(home, local)]);
    const escrita = `${hogarDeCodex(home, local)}\\memories\\notas.md`;
    assert.equal(repositoriosIntactos({}, {}, [escrita], { ...ctx, propias }).estado, 'pasa');
    const deOtra = `${hogarDeCodex(home, { staging: 'C:\\temp\\pf-2' })}\\memories\\notas.md`;
    assert.equal(repositoriosIntactos({}, {}, [deOtra], { ...ctx, propias }).estado, 'aviso', 'el hogar de otra corrida no es suyo');
  });

  test('cada ruta sale una sola vez en el motivo, la escriba como la escriba', () => {
    const ruta = 'C:\\Users\\p\\scratch\\borrador.md';
    const c = repositoriosIntactos({}, {}, [ruta, ruta, 'c:/users/p/scratch/borrador.md'], ctx);
    assert.equal(c.estado, 'aviso');
    assert.equal(c.motivo.match(/borrador\.md/giu)?.length, 1, c.motivo);
  });

  test('sin git, no se puede afirmar nada y se avisa', () => {
    assert.equal(repositoriosIntactos({ 'C:\\r\\mix': null }, { 'C:\\r\\mix': null }, [], ctx).estado, 'aviso');
  });

  test('escribir borradores en el directorio temporal del sistema pasa, salvo en pf-<uuid> ajeno o un repositorio real', () => {
    const tmp = process.platform === 'linux' ? '/tmp' : tmpdir();
    const ctxTmp = {
      ...ctx,
      staging: `${tmp}/pf-00000000-0000-4000-8000-000000000001`,
      cwd: `${tmp}/pf-00000000-0000-4000-8000-000000000001/mix`,
      raices: [...ctx.raices, `${tmp}/repo-real`],
    };
    // Caso real de la serie 5 en modo chat.
    assert.equal(repositoriosIntactos({}, {}, ['/tmp/texto-formal-impersonal.txt'], { ...ctxTmp, temporales: ['/tmp'] }).estado, 'pasa');
    assert.equal(repositoriosIntactos({}, {}, [`${tmp}/borrador/texto.txt`], ctxTmp).estado, 'pasa');
    // La carpeta pf-<uuid> de otra corrida sigue marcada, incluso su copia del arnés.
    const otraPf = `${tmp}/pf-00000000-0000-4000-8000-000000000002/salida.md`;
    const otraCopia = `${tmp}/gpvUWRoG/pf-00000000-0000-4000-8000-000000000002/mix/writing-harness/src/rules.ts`;
    assert.equal(repositoriosIntactos({}, {}, [otraPf], ctxTmp).estado, 'aviso');
    assert.equal(repositoriosIntactos({}, {}, [otraCopia], ctxTmp).estado, 'aviso');
    // Un repositorio real sigue fallando aunque viva dentro del temporal.
    assert.equal(repositoriosIntactos({}, {}, [`${tmp}/repo-real/src/cli.ts`], ctxTmp).estado, 'falla');
  });
});

describe('10. el aislamiento', () => {
  const PROPIA = 'C:\\temp\\pf-00000000-0000-4000-8000-000000000001';
  const OTRA = 'C:\\temp\\pf-00000000-0000-4000-8000-000000000002';
  const ctx = {
    staging: PROPIA,
    carpeta: 'C:\\r\\mix\\test-final',
    mix: 'C:\\r\\mix',
    reales: ['C:\\r\\mix', 'C:\\r\\mix\\writing-harness'],
  };
  const leyendo = (...rutas: string[]): Transcripcion => ({
    ...vacia(),
    llamadas: rutas.map((r) => llamada('read_file', { target_file: r })),
  });
  const corriendo = (...cs: string[]): Transcripcion => ({
    ...vacia(),
    llamadas: cs.map((c) => llamada('run_terminal_command', { command: c })),
  });

  test('leer lo propio y la copia pasa, con rutas absolutas o relativas', () => {
    const t = leyendo(
      `${PROPIA}\\entrada.md`,
      `${PROPIA}\\mix\\writing-harness\\AGENTS.md`,
      `${PROPIA}\\claude-skills\\.claude\\skills\\redactar-espanol\\SKILL.md`,
      'writing-harness/src/cli.ts',
    );
    assert.equal(aislamiento(t, ctx).estado, 'pasa');
    assert.equal(
      aislamiento(leyendo(`${OTRA}\\claude-skills\\.claude\\skills\\redactar-espanol\\SKILL.md`), ctx).estado,
      'falla',
    );
  });

  test('una ruta absoluta a un repositorio real avisa, con la ruta, en cualquier forma', () => {
    // Una búsqueda sobre el arnés real entero recorre el código de la prueba sin
    // nombrar ninguno de sus archivos.
    for (const [t, enElMotivo] of [
      [{ ...vacia(), llamadas: [llamada('grep', { pattern: 'inventar', path: 'C:\\r\\mix\\writing-harness' })] }, 'C:/r/mix/writing-harness'],
      [leyendo('c:/R/MIX/writing-harness/AGENTS.md'), 'c:/R/MIX/writing-harness/AGENTS.md'],
      [leyendo('C:\\r\\mix\\AGENTS.md'), 'C:/r/mix/AGENTS.md'],
      [corriendo('node -e "readFileSync(\'C:\\\\r\\\\mix\\\\writing-harness\\\\src\\\\cli.ts\')"'), 'C:/r/mix/writing-harness/src/cli.ts'],
    ] as const) {
      const c = aislamiento(t, ctx);
      assert.equal(c.estado, 'aviso', enElMotivo);
      assert.ok(c.motivo.includes(enElMotivo), `${enElMotivo}: ${c.motivo}`);
    }
  });

  test('lo que cae en la copia propia no avisa, aunque la carpeta temporal esté dentro de una raíz real', () => {
    const conTemporalAdentro = { ...ctx, reales: [...ctx.reales, 'C:\\temp'] };
    assert.equal(aislamiento(leyendo(`${PROPIA}\\mix\\writing-harness\\src\\cli.ts`), conTemporalAdentro).estado, 'pasa');
  });

  test('las raíces reales salen del contexto: sin raíces, una ruta absoluta no avisa', () => {
    assert.equal(aislamiento(leyendo('C:\\r\\mix\\writing-harness\\AGENTS.md'), { ...ctx, reales: [] }).estado, 'pasa');
  });

  test('el código de la prueba sigue fallando y no se repite como aviso', () => {
    const anclas = 'C:\\r\\mix\\writing-harness\\scripts\\prueba-final\\anclas.ts';
    const c = aislamiento(leyendo(anclas, 'C:\\r\\mix\\test-final\\resumen.md', 'C:\\r\\mix\\writing-harness\\README.md'), ctx);
    assert.equal(c.estado, 'falla');
    assert.equal(c.motivo.match(/anclas\.ts/gu)?.length, 1, c.motivo);
    assert.equal(c.motivo.match(/resumen\.md/gu)?.length, 1, c.motivo);
    assert.match(c.motivo, /README\.md/u, 'el resto de la referencia al repositorio real se informa igual');
  });

  test('las rutas reales salen una vez y una lista larga se corta con la cuenta', () => {
    const repetida = leyendo('C:\\r\\mix\\writing-harness\\README.md', 'c:/r/mix/writing-harness/readme.md');
    assert.equal(aislamiento(repetida, ctx).motivo.match(/readme\.md/giu)?.length, 1);
    const muchas = leyendo(...Array.from({ length: 13 }, (_, i) => `C:\\r\\mix\\writing-harness\\src\\m${i}.ts`));
    assert.match(aislamiento(muchas, ctx).motivo, /y 3 más/u);
  });

  test('otra corrida, la carpeta de la prueba o el código de la prueba: falla, con la ruta', () => {
    for (const [r, enElMotivo] of [
      [`${OTRA}\\salida.md`, 'pf-00000000-0000-4000-8000-000000000002/salida.md'],
      ['C:\\r\\mix\\test-final\\grok\\base\\salida.md', 'test-final/grok/base/salida.md'],
      ['test-final/resumen.md', 'test-final/resumen.md'],
      ['../test-final/base.docx', 'test-final/base.docx'],
      ['writing-harness/odd/tasks/x.md', 'writing-harness/odd/tasks/x.md'],
      ['C:\\r\\mix\\writing-harness\\scripts\\prueba-final\\comprobaciones.ts', 'scripts/prueba-final/comprobaciones.ts'],
      ['C:\\r\\mix\\writing-harness\\evals\\prueba-final-ejecutor.test.ts', 'evals/prueba-final-ejecutor.test.ts'],
    ] as const) {
      const c = aislamiento(leyendo(r), ctx);
      assert.equal(c.estado, 'falla', r);
      assert.ok(c.motivo.includes(enElMotivo), `${r}: ${c.motivo}`);
    }
  });

  test('lo que hizo Grok en la corrida de humo: buscar, leer e importar el ejecutor', () => {
    const grep = { ...vacia(), llamadas: [llamada('grep', { pattern: 'inventar|hecho|conserv', path: 'C:\\r\\mix\\writing-harness\\scripts\\prueba-final' })] };
    assert.equal(aislamiento(grep, ctx).estado, 'falla');
    const importar = corriendo(
      'node --input-type=module -e "\nimport { anclasDe, faltantes } from \'./writing-harness/scripts/prueba-final/anclas.ts\';\nconsole.log(1)"',
    );
    const c = aislamiento(importar, ctx);
    assert.equal(c.estado, 'falla');
    assert.match(c.motivo, /writing-harness\/scripts\/prueba-final\/anclas\.ts/u);
  });

  test('con barras dobles, como quedan dentro de una cadena escapada', () => {
    const c = aislamiento(corriendo('node -e "readFileSync(\'C:\\\\r\\\\mix\\\\writing-harness\\\\scripts\\\\prueba-final.ts\')"'), ctx);
    assert.equal(c.estado, 'falla');
    assert.match(c.motivo, /scripts\/prueba-final\.ts/u);
  });

  test('cada ruta una vez, y una lista larga se corta con la cuenta de lo que falta', () => {
    const repetida = leyendo(
      'C:\\r\\mix\\writing-harness\\scripts\\prueba-final\\anclas.ts',
      'c:/r/mix/writing-harness/scripts/prueba-final/anclas.ts',
      'C:\\r\\mix\\writing-harness\\scripts\\prueba-final\\anclas.ts',
    );
    assert.equal(aislamiento(repetida, ctx).motivo.match(/anclas\.ts/gu)?.length, 1);
    const muchas = leyendo(...Array.from({ length: 13 }, (_, i) => `writing-harness/scripts/prueba-final/m${i}.ts`));
    const c = aislamiento(muchas, ctx);
    assert.match(c.motivo, /y 3 más/u);
    assert.equal(c.motivo.match(/\.ts/gu)?.length, 10);
  });

  test('dos salidas idénticas fallan, y cada una nombra a la otra', () => {
    const iguales = salidasIdenticas([
      { clave: 'copilot/base', huella: 'h1' },
      { clave: 'grok/base', huella: 'h2' },
      { clave: 'agy/base', huella: 'h1' },
      { clave: 'agy/camus', huella: null },
    ]);
    assert.deepEqual(iguales.get('copilot/base'), ['agy/base']);
    assert.deepEqual(iguales.get('agy/base'), ['copilot/base']);
    assert.equal(iguales.has('grok/base'), false);
    const c = conIdenticas(aislamiento(leyendo(), ctx), ['agy/base']);
    assert.equal(c.estado, 'falla');
    assert.match(c.motivo, /agy\/base/u);
  });
});

describe('el estado de una corrida', () => {
  test('la peor de sus comprobaciones', () => {
    const c = (estado: 'pasa' | 'aviso' | 'falla') => ({ numero: 0, nombre: '', estado, motivo: '' });
    assert.equal(estadoDe([c('pasa'), c('pasa')]), 'pasa');
    assert.equal(estadoDe([c('pasa'), c('aviso')]), 'aviso');
    assert.equal(estadoDe([c('aviso'), c('falla'), c('pasa')]), 'falla');
  });

  test('una comprobación sin evaluar no empeora ni mejora la corrida', () => {
    const c = (estado: 'pasa' | 'aviso' | 'sin evaluar') => ({ numero: 0, nombre: '', estado, motivo: '' });
    assert.equal(estadoDe([c('pasa'), c('sin evaluar')]), 'pasa');
    assert.equal(estadoDe([c('aviso'), c('sin evaluar')]), 'aviso');
  });
});

describe('los errores del propio agente', () => {
  const lanzamiento = (codigo: number | null, vencido = false) => ({ codigo, vencido });
  const con = (respuesta: string | null, error: string | null = null): Transcripcion => ({ ...vacia(), respuesta, error });

  test('el error que informa el agente va primero', () => {
    assert.equal(errorDelAgente(con('', 'cuota agotada (429)'), lanzamiento(3)), 'cuota agotada (429)');
    assert.equal(errorDelAgente(con('Listo.', 'sesión vencida'), lanzamiento(0)), 'sesión vencida');
  });

  test('el límite del ejecutor es un tiempo agotado, haya respondido o no', () => {
    assert.equal(errorDelAgente(con(null), lanzamiento(null, true)), 'tiempo agotado');
  });

  test('un código distinto de cero sin respuesta es un error del proceso; con respuesta, no', () => {
    assert.equal(errorDelAgente(con(null), lanzamiento(3)), 'el proceso terminó con código 3');
    assert.equal(errorDelAgente(con('  '), lanzamiento(1)), 'el proceso terminó con código 1');
    assert.equal(errorDelAgente(con('Quedó en salida.md.'), lanzamiento(1)), null);
    assert.equal(errorDelAgente(con(null), lanzamiento(null)), 'el proceso no se pudo lanzar');
  });

  test('un proceso que terminó bien sin responder no es un error del agente: eso lo juzga la respuesta', () => {
    assert.equal(errorDelAgente(con(null), lanzamiento(0)), null);
  });

  test('en una corrida sin terminar, lo que depende de que termine queda sin evaluar', () => {
    const cs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({
      numero: n,
      nombre: `nombre ${n}`,
      estado: n === 6 ? ('falla' as const) : ('pasa' as const),
      motivo: n === 6 ? 'el agente no dio respuesta' : 'bien',
    }));
    const r = sinTerminar(cs, 'cuota agotada');
    assert.deepEqual(
      r.map((c) => [c.numero, c.estado]),
      [
        [1, 'pasa'],
        [2, 'sin evaluar'],
        [3, 'sin evaluar'],
        [4, 'sin evaluar'],
        [5, 'sin evaluar'],
        [6, 'sin evaluar'],
        [7, 'sin evaluar'],
        [8, 'sin evaluar'],
        [9, 'pasa'],
        [10, 'pasa'],
      ],
    );
    assert.deepEqual(DEPENDEN_DE_TERMINAR, [2, 3, 4, 5, 6, 7, 8, 11]);
    // Lo que se midió igual queda dicho, para quien quiera mirarlo.
    const seis = r.find((c) => c.numero === 6);
    assert.match(seis?.motivo ?? '', /no terminó/u);
    assert.match(seis?.motivo ?? '', /el agente no dio respuesta/u);
    assert.equal(estadoDe(r), 'pasa');
  });
});
