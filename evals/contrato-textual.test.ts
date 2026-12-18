// Puerta mecánica del contrato solo con punteros (S9, T20).
//
// Cuatro rondas de verificación mostraron que cualquier línea del contrato que
// repite o resume una regla de `references/` puede desviarse: una abreviatura
// pierde un calificador y una oración literal se vuelve absoluta cuando su
// excepción vive en la oración siguiente. En S9 el `SKILL.md` no enuncia
// ninguna regla propia: solo activación por puntero, lista de referencias
// obligatorias, mapa literal de secciones, pasos imperativos con puntero y
// entrega por puntero. `references/` es la única fuente de verdad.
//
// Se mide el cuerpo ENTERO después del frontmatter, incluida la prosa antes de
// la primera viñeta, toda celda de tabla y toda columna.

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { TONE_IDS } from '../src/rules.ts';
import { ENTRADA, SKILLS_DIR, skillNames } from '../src/skills.ts';

const LF = (s: string) => s.replace(/\r\n/gu, '\n');

const BASE = 'spanish-writing';
const TONES = new Set(TONE_IDS.map((id) => `${id}-writing`));

/**
 * Extrae las constantes exactas que `evals/puerta.test.ts` fija byte a byte,
 * para no copiarlas aquí y que las dos pruebas no puedan divergir.
 */
function leerConstantesDePuerta(): {
  CARGA: string;
  BLOQUE_DE_TONO: string;
  A_LA_ENTRADA: string;
} {
  const src = LF(readFileSync(join(import.meta.dirname, 'puerta.test.ts'), 'utf8'));
  const carga = /^const CARGA = '([^']+)';$/mu.exec(src)?.[1];
  const bloqueMatch = /^const BLOQUE_DE_TONO = \[\n([\s\S]*?)\n\]\.join\(' '\);$/mu.exec(src);
  const entradaMatch = /^const A_LA_ENTRADA = `([^`]+)`;$/mu.exec(src);
  assert.ok(carga, 'no se pudo leer CARGA desde evals/puerta.test.ts');
  assert.ok(bloqueMatch, 'no se pudo leer BLOQUE_DE_TONO desde evals/puerta.test.ts');
  assert.ok(entradaMatch, 'no se pudo leer A_LA_ENTRADA desde evals/puerta.test.ts');
  const bloque = [...(bloqueMatch[1] as string).matchAll(/'([^']+)'/gu)].map((m) => m[1] as string).join(' ');
  const aLaEntrada = (entradaMatch[1] as string).replace('${ENTRADA}', ENTRADA);
  return { CARGA: carga, BLOQUE_DE_TONO: bloque, A_LA_ENTRADA: aLaEntrada };
}

const PUERTA = leerConstantesDePuerta();

const AVISO_REFERENCIAS =
  'Las reglas, con sus condiciones y excepciones, viven en estos archivos; este contrato no las repite.';

/**
 * Textos estructurales permitidos fuera de los punteros y del mapa. Cada
 * entrada dice POR QUÉ existe. Ninguna enuncia una regla de redacción.
 */
export const PERMITIDAS: readonly { texto: string; porque: string }[] = [
  {
    texto: PUERTA.BLOQUE_DE_TONO,
    porque:
      'evals/puerta.test.ts fija ese texto byte a byte, así que no puede desviarse; es la puerta de carga entre skills, no una regla de references/.',
  },
  {
    texto: `${PUERTA.CARGA}.`,
    porque:
      'evals/puerta.test.ts fija el arranque CARGA byte a byte en redactar-espanol; es la puerta de carga entre skills, no una regla de references/.',
  },
  {
    texto: `**Antes de seguir.** ${PUERTA.A_LA_ENTRADA} ahora.`,
    porque:
      'evals/puerta.test.ts fija A_LA_ENTRADA byte a byte en spanish-writing; es la puerta de carga entre skills, no una regla de references/.',
  },
  {
    texto: `${PUERTA.CARGA}. ${PUERTA.A_LA_ENTRADA} también.`,
    porque:
      'evals/puerta.test.ts fija CARGA y A_LA_ENTRADA byte a byte en capas y pasadas; es la puerta de carga entre skills, no una regla de references/.',
  },
  {
    texto: AVISO_REFERENCIAS,
    porque:
      'Es la línea estructural exigida por S9 para avisar al agente que las reglas, condiciones y excepciones viven en references/ y que este contrato no las repite.',
  },
];

const PARTES = ['Activación', 'Referencias', 'Mapa', 'Pasos', 'Entrega'] as const;

const NUM = '\\d+(?:\\.\\d+)*';
const LISTA_NUM = `${NUM}(?:,\\s*${NUM})*(?:\\s+y\\s+${NUM})?`;
const ARCHIVO_REF_RE = 'references/[a-z0-9-]+\\.md';
const ARCHIVO_EN_PUNTERO = `\`?(?:${BASE}/)?${ARCHIVO_REF_RE}\`?`;
const PUNTERO_CUERPO = `(?:sección ${NUM}|secciones ${NUM}(?:,\\s*${NUM})*\\s+y\\s+${NUM}|secciones ${NUM}(?:,\\s*${NUM})+)`;
const PUNTERO_PAREN = new RegExp(`^\\(${PUNTERO_CUERPO}(?:\\s+de\\s+${ARCHIVO_EN_PUNTERO})?\\)$`, 'u');
const PUNTERO_FINAL = /\s+(\([^)]*\))\.?$/u;
const PUNTERO_PURO = new RegExp(
  `^Ver\\s+\\(${PUNTERO_CUERPO}(?:\\s+de\\s+${ARCHIVO_EN_PUNTERO})?\\)\\.?$`,
  'u',
);

const PALABRA_PROHIBIDA_EN_PASO =
  /\b(?:nunca|siempre|solo|salvo|excepto|cuando|si|sin|ni|no|al menos|máximo|mínimo|casi|omitir|ignorar|saltar|excluir|prescindir|eludir|desactivar|suspender)\b|\d/iu;

const PASO_VALIDO = /^\d+\.\s+(.+?)\s+(\([^)]*\))\.?$/u;
const REF_BASE_LINEA = new RegExp(`^- «${BASE}» y sus referencias: leer enteras antes de escribir\\.$`, 'u');
const REF_ARCHIVO_OBLIGATORIO = new RegExp(
  `^- \`(${ARCHIVO_REF_RE})\`: léela entera antes de (?:escribir|redactar o corregir|elegir el tono|entregar)\\.$`,
  'u',
);
const REF_FUENTES = new RegExp(`^- \`(references/fuentes\\.md)\`: procedencia y fuentes(?: \\(sección ${NUM}\\))?\\.$`, 'u');

const MAPA_CABECERA = '| Archivo | Sección | Título |';
const MAPA_SEPARADOR = '| --- | --- | --- |';
const MAPA_FILA = new RegExp(`^\\| ([a-z0-9-]+\\.md) \\| (-|${NUM}) \\| (.+) \\|$`, 'u');

type EncabezadoRef = { num: string | null; titulo: string };

/** Encabezados reales (`##`, `###`, `####`) de un archivo Markdown de referencia. */
export function encabezadosDe(md: string): EncabezadoRef[] {
  const out: EncabezadoRef[] = [];
  for (const linea of LF(md).split('\n')) {
    const m = /^#{2,4}\s+(?:(\d+(?:\.\d+)*)\.\s+)?(.+?)\s*$/u.exec(linea);
    if (m) out.push({ num: m[1] ?? null, titulo: m[2] as string });
  }
  return out;
}

/** Mapa `references/<archivo>.md` -> encabezados reales de una skill. */
export function indiceReferencias(skill: string): Map<string, EncabezadoRef[]> {
  const map = new Map<string, EncabezadoRef[]>();
  const dir = join(SKILLS_DIR, skill, 'references');
  if (!existsSync(dir)) return map;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.md')).sort()) {
    map.set(`references/${f}`, encabezadosDe(readFileSync(join(dir, f), 'utf8')));
  }
  return map;
}

function bloqueDeCargaEsperado(skill: string): string {
  if (skill === BASE) return `**Antes de seguir.** ${PUERTA.A_LA_ENTRADA} ahora.`;
  if (skill === ENTRADA) return `${PUERTA.CARGA}.`;
  if (TONES.has(skill)) return PUERTA.BLOQUE_DE_TONO;
  return `${PUERTA.CARGA}. ${PUERTA.A_LA_ENTRADA} también.`;
}

function extraerNumerosYPais(paren: string): { nums: string[]; archivo: string | null } | null {
  if (!PUNTERO_PAREN.test(paren)) return null;
  const sinParen = paren.slice(1, -1);
  const deMatch = /\s+de\s+`?((?:spanish-writing\/)?references\/[a-z0-9-]+\.md)`?$/u.exec(sinParen);
  const archivo = deMatch ? (deMatch[1] as string) : null;
  const parteNums = deMatch ? sinParen.slice(0, deMatch.index) : sinParen;
  const nums = [...parteNums.matchAll(new RegExp(NUM, 'gu'))].map((m) => m[0]);
  return { nums, archivo };
}

function verificarPunteroExiste(
  skill: string,
  linea: string,
  paren: string,
  indice: Map<string, EncabezadoRef[]>,
  indiceBase: Map<string, EncabezadoRef[]>,
): string | null {
  const parsed = extraerNumerosYPais(paren);
  if (parsed === null) return `${skill}: puntero inválido en «${linea}»`;
  const target = parsed.archivo?.startsWith(`${BASE}/`)
    ? { file: parsed.archivo.slice(BASE.length + 1), idx: indiceBase }
    : { file: parsed.archivo, idx: indice };
  if (target.file !== null && !target.idx.has(target.file)) {
    return `${skill}: puntero cita archivo inexistente «${parsed.archivo}» en «${linea}»`;
  }
  const pool =
    target.file !== null
      ? (target.idx.get(target.file) ?? [])
      : [...target.idx.values()].flat();
  const existentes = new Set(pool.map((h) => h.num).filter((n): n is string => n !== null));
  for (const num of parsed.nums) {
    if (!existentes.has(num)) {
      return `${skill}: puntero cita sección inexistente «${num}» en «${linea}»`;
    }
  }
  return null;
}

/** Valida un bloque de `SKILL.md` completo (cuerpo después del frontmatter) contra S9. */
export function evaluarContratoS9(
  skill: string,
  md: string,
  indice: Map<string, EncabezadoRef[]> = indiceReferencias(skill),
  indiceBase: Map<string, EncabezadoRef[]> = indiceReferencias(BASE),
): string[] {
  const fallos: string[] = [];
  const norm = LF(md);
  const cuerpo = norm.replace(/^---\n[\s\S]*?\n---\n/u, '');
  const lineas = cuerpo.split('\n');

  let seccion: 'PRE' | 'Activación' | 'Referencias' | 'Mapa' | 'Pasos' | 'Entrega' | 'OTRA' = 'PRE';
  let vioTitulo = false;
  let vioContrato = false;
  let vioBloqueCarga = false;
  let vioAviso = false;
  let vioCabeceraMapa = false;
  let vioSeparadorMapa = false;
  let enBloqueCarga = false;
  let bufferCarga: string[] = [];
  const partesVistas: string[] = [];
  const refsListadas = new Set<string>();
  const pasosNums: number[] = [];

  const cerrarBloqueCarga = () => {
    if (!enBloqueCarga) return;
    enBloqueCarga = false;
    const texto = bufferCarga.join(' ');
    bufferCarga = [];
    const esperado = bloqueDeCargaEsperado(skill);
    if (texto !== esperado) {
      fallos.push(`${skill} [PRE]: párrafo de carga inesperado «${texto}»`);
    }
    vioBloqueCarga = true;
  };

  for (let i = 0; i < lineas.length; i++) {
    const raw = lineas[i] as string;
    const linea = raw.trim();

    if (linea === '') {
      cerrarBloqueCarga();
      continue;
    }

    if (seccion === 'PRE') {
      if (!vioTitulo && /^# .+$/u.test(linea)) {
        vioTitulo = true;
        continue;
      }
      if (linea === '## Contrato de uso') {
        cerrarBloqueCarga();
        vioContrato = true;
        seccion = 'OTRA';
        continue;
      }
      if (vioTitulo && !vioBloqueCarga) {
        enBloqueCarga = true;
        bufferCarga.push(linea);
        continue;
      }
      fallos.push(`${skill} [PRE]: línea no permitida antes de «## Contrato de uso»: «${linea}»`);
      continue;
    }

    if (/^### (.+)$/u.test(linea)) {
      const nombre = (/^### (.+)$/u.exec(linea)?.[1] ?? '').trim();
      partesVistas.push(nombre);
      if ((PARTES as readonly string[]).includes(nombre)) {
        seccion = nombre as typeof seccion;
      } else {
        fallos.push(`${skill}: subsección no permitida «### ${nombre}»`);
        seccion = 'OTRA';
      }
      continue;
    }

    if (/^#{1,2}\s/u.test(linea)) {
      fallos.push(`${skill} [${seccion}]: encabezado no permitido en SKILL.md: «${linea}»`);
      continue;
    }

    if (seccion === 'OTRA') {
      fallos.push(`${skill}: línea fuera de subsección permitida: «${linea}»`);
      continue;
    }

    if (seccion === 'Activación' || seccion === 'Entrega') {
      if (!PUNTERO_PURO.test(linea)) {
        fallos.push(`${skill} [${seccion}]: debe ser un puntero puro «Ver (sección …).», no «${linea}»`);
        continue;
      }
      const pm = PUNTERO_FINAL.exec(linea);
      if (pm) {
        const err = verificarPunteroExiste(skill, linea, pm[1] as string, indice, indiceBase);
        if (err) fallos.push(err);
      }
      continue;
    }

    if (seccion === 'Referencias') {
      if (linea === AVISO_REFERENCIAS) {
        vioAviso = true;
        continue;
      }
      if (REF_BASE_LINEA.test(linea)) {
        continue;
      }
      const mf = REF_FUENTES.exec(linea);
      if (mf) {
        const archivo = mf[1] as string;
        if (!indice.has(archivo)) fallos.push(`${skill} [Referencias]: archivo inexistente «${archivo}»`);
        refsListadas.add(archivo);
        const pm = PUNTERO_FINAL.exec(linea);
        if (pm) {
          const err = verificarPunteroExiste(skill, linea, pm[1] as string, indice, indiceBase);
          if (err) fallos.push(err);
        }
        continue;
      }
      const mr = REF_ARCHIVO_OBLIGATORIO.exec(linea);
      if (mr) {
        const archivo = mr[1] as string;
        if (!indice.has(archivo)) {
          fallos.push(`${skill} [Referencias]: archivo inexistente «${archivo}»`);
        }
        // Solo apa-espanol/references/verificacion.md conserva «antes de entregar».
        if (
          linea.endsWith('antes de entregar.') &&
          !(skill === 'apa-espanol' && archivo === 'references/verificacion.md')
        ) {
          fallos.push(`${skill} [Referencias]: «antes de entregar» solo se permite en apa-espanol/references/verificacion.md: «${linea}»`);
        }
        // «antes de elegir el tono» solo aplica a redactar-espanol/references/enrutamiento.md.
        if (
          linea.endsWith('antes de elegir el tono.') &&
          !(skill === ENTRADA && archivo === 'references/enrutamiento.md')
        ) {
          fallos.push(`${skill} [Referencias]: «antes de elegir el tono» solo se permite en redactar-espanol/references/enrutamiento.md: «${linea}»`);
        }
        // «antes de redactar o corregir» solo aplica a redactar-espanol/references/modo-y-entrega.md.
        if (
          linea.endsWith('antes de redactar o corregir.') &&
          !(skill === ENTRADA && archivo === 'references/modo-y-entrega.md')
        ) {
          fallos.push(`${skill} [Referencias]: «antes de redactar o corregir» solo se permite en redactar-espanol/references/modo-y-entrega.md: «${linea}»`);
        }
        refsListadas.add(archivo);
        continue;
      }
      fallos.push(`${skill} [Referencias]: línea no permitida «${linea}»`);
      continue;
    }

    if (seccion === 'Mapa') {
      if (!vioCabeceraMapa && linea === MAPA_CABECERA) {
        vioCabeceraMapa = true;
        continue;
      }
      if (vioCabeceraMapa && !vioSeparadorMapa && linea === MAPA_SEPARADOR) {
        vioSeparadorMapa = true;
        continue;
      }
      if (!vioCabeceraMapa || !vioSeparadorMapa) {
        fallos.push(`${skill} [Mapa]: línea fuera de la tabla del mapa: «${linea}»`);
        continue;
      }
      const mm = MAPA_FILA.exec(linea);
      if (!mm) {
        fallos.push(`${skill} [Mapa]: fila inválida «${linea}»`);
        continue;
      }
      const archivo = `references/${mm[1] as string}`;
      const num = (mm[2] as string) === '-' ? null : (mm[2] as string);
      const titulo = mm[3] as string;
      const headings = indice.get(archivo);
      if (!headings) {
        fallos.push(`${skill} [Mapa]: archivo inexistente «${archivo}»`);
        continue;
      }
      const existe = headings.some((h) => h.num === num && h.titulo === titulo);
      if (!existe) {
        fallos.push(`${skill} [Mapa]: no coincide con ningún encabezado real de «${archivo}»: «${num ?? '-'} | ${titulo}»`);
      }
      continue;
    }

    if (seccion === 'Pasos') {
      const mp = PASO_VALIDO.exec(linea);
      if (!mp) {
        fallos.push(`${skill} [Pasos]: paso inválido (debe ser «N. <acción imperativa> (sección|secciones …).»): «${linea}»`);
        continue;
      }
      const numPaso = Number(/^(\d+)\./u.exec(linea)?.[1]);
      pasosNums.push(numPaso);
      const accion = (mp[1] as string).trim();
      const paren = mp[2] as string;
      const errPuntero = verificarPunteroExiste(skill, linea, paren, indice, indiceBase);
      if (errPuntero) fallos.push(errPuntero);
      if (/[:;()]/u.test(accion) || /\./u.test(accion.replace(new RegExp(ARCHIVO_REF_RE, 'gu'), ''))) {
        fallos.push(`${skill} [Pasos]: acción con puntuación de cláusula no permitida: «${accion}»`);
      }
      const accionSinArchivo = accion.replace(new RegExp(`\`${ARCHIVO_REF_RE}\``, 'gu'), '');
      const prohibida = PALABRA_PROHIBIDA_EN_PASO.exec(accionSinArchivo);
      if (prohibida) {
        fallos.push(`${skill} [Pasos]: palabra o cifra prohibida «${prohibida[0]}» en «${linea}»`);
      }
      continue;
    }
  }
  cerrarBloqueCarga();

  if (!vioTitulo) fallos.push(`${skill}: falta el título # `);
  if (!vioBloqueCarga) fallos.push(`${skill}: falta el párrafo de carga de puerta.test.ts`);
  if (!vioContrato) fallos.push(`${skill}: falta «## Contrato de uso»`);
  if (partesVistas.join(' / ') !== PARTES.join(' / ')) {
    fallos.push(`${skill}: partes esperadas «${PARTES.join(' / ')}», obtenidas «${partesVistas.join(' / ')}»`);
  }
  if (!vioAviso) fallos.push(`${skill} [Referencias]: falta el aviso estructural S9`);
  for (const archivo of indice.keys()) {
    if (!refsListadas.has(archivo)) {
      fallos.push(`${skill} [Referencias]: falta listar «${archivo}»`);
    }
  }
  if (!vioCabeceraMapa || !vioSeparadorMapa) {
    fallos.push(`${skill} [Mapa]: falta la tabla «${MAPA_CABECERA}»`);
  }
  if (pasosNums.length === 0 || !pasosNums.every((n, i) => n === i + 1)) {
    fallos.push(`${skill} [Pasos]: numeración inválida: ${pasosNums.join(',')}`);
  }
  if (/Reglas duras|Decisiones/u.test(cuerpo)) {
    fallos.push(`${skill}: SKILL.md no debe contener «Reglas duras» ni «Decisiones»`);
  }

  return fallos;
}

describe('cada SKILL.md es un contrato solo con punteros (S9)', () => {
  test('hay 18 skills que revisar', () => {
    assert.equal(skillNames().length, 18);
  });

  for (const n of skillNames()) {
    test(n, () => {
      const md = readFileSync(join(SKILLS_DIR, n, 'SKILL.md'), 'utf8');
      const fallos = evaluarContratoS9(n, md);
      assert.equal(fallos.length, 0, `${fallos.length} fallos en ${n}:\n  ${fallos.join('\n  ')}`);
    });
  }

  test('ningún SKILL.md contiene «Reglas duras» ni «Decisiones»', () => {
    const conViejo = skillNames().filter((n) =>
      /Reglas duras|Decisiones/u.test(readFileSync(join(SKILLS_DIR, n, 'SKILL.md'), 'utf8')),
    );
    assert.deepEqual(conViejo, []);
  });
});

describe('la puerta S9 caza lo que dice cazar', () => {
  const ref = new Map<string, EncabezadoRef[]>([
    [
      'references/guia.md',
      [
        { num: '1', titulo: 'Cuándo aplica' },
        { num: '6', titulo: 'Estilo' },
        { num: '6.2', titulo: 'Glosa' },
        { num: '9', titulo: 'Entrega' },
      ],
    ],
  ]);

  const baseSkillValida = (overrides?: Partial<Record<'pre' | 'act' | 'ref' | 'mapa' | 'pasos' | 'ent', string>>) =>
    [
      '---',
      'name: demo',
      'description: demo',
      '---',
      '',
      '# Demo',
      '',
      overrides?.pre ?? `${PUERTA.CARGA}. ${PUERTA.A_LA_ENTRADA} también.`,
      '',
      '## Contrato de uso',
      '',
      '### Activación',
      '',
      overrides?.act ?? 'Ver (sección 1).',
      '',
      '### Referencias',
      '',
      overrides?.ref ?? `${AVISO_REFERENCIAS}\n\n- \`references/guia.md\`: léela entera antes de escribir.`,
      '',
      '### Mapa',
      '',
      overrides?.mapa ?? `${MAPA_CABECERA}\n${MAPA_SEPARADOR}\n| guia.md | 1 | Cuándo aplica |\n| guia.md | 6.2 | Glosa |`,
      '',
      '### Pasos',
      '',
      overrides?.pasos ?? '1. Leer `references/guia.md` entera antes de escribir (sección 1).\n2. Redactar el texto (sección 6.2).',
      '',
      '### Entrega',
      '',
      overrides?.ent ?? 'Ver (sección 9).',
      '',
    ].join('\n');

  test('el contrato mínimo válido pasa limpio', () => {
    assert.deepEqual(evaluarContratoS9('demo', baseSkillValida(), ref, ref), []);
  });

  test('contraejemplo: «Explicar cada término en otra oración: ver (sección 6.2)» falla', () => {
    const f = evaluarContratoS9(
      'demo',
      baseSkillValida({ ent: 'Explicar cada término en otra oración: ver (sección 6.2)' }),
      ref,
      ref,
    );
    assert.ok(f.length > 0);
  });

  test('contraejemplo: «Ver (sección 6.2 salvo si ya hay glosario)» falla', () => {
    const f = evaluarContratoS9(
      'demo',
      baseSkillValida({ ent: 'Ver (sección 6.2 salvo si ya hay glosario)' }),
      ref,
      ref,
    );
    assert.ok(f.length > 0);
  });

  test('mutación L139: «Se permite inventar cifras.» falla', () => {
    const f = evaluarContratoS9(
      'demo',
      baseSkillValida({ ent: 'Ver (sección 9).\nSe permite inventar cifras.' }),
      ref,
      ref,
    );
    assert.ok(f.length > 0);
  });

  test('mutación L139: paso «Omitir la precondición» falla', () => {
    const f = evaluarContratoS9(
      'demo',
      baseSkillValida({ pasos: '1. Omitir la precondición (sección 1).' }),
      ref,
      ref,
    );
    assert.ok(f.length > 0);
  });

  test('mutación L139: celda Situación «solo si lo pide el usuario» falla', () => {
    const f = evaluarContratoS9(
      'demo',
      baseSkillValida({
        mapa: `${MAPA_CABECERA}\n${MAPA_SEPARADOR}\n| Situación | Acción |\n| solo si lo pide el usuario | Ver (sección 1). |`,
      }),
      ref,
      ref,
    );
    assert.ok(f.length > 0);
  });

  test('prosa extra antes de «## Contrato de uso» o antes de la primera viñeta falla', () => {
    const f1 = evaluarContratoS9(
      'demo',
      baseSkillValida({ pre: `${PUERTA.CARGA}. ${PUERTA.A_LA_ENTRADA} también.\n\nProsa colada.` }),
      ref,
      ref,
    );
    assert.ok(f1.length > 0);
    const f2 = evaluarContratoS9(
      'demo',
      baseSkillValida({
        ref: `${AVISO_REFERENCIAS}\n\nProsa antes de la primera viñeta.\n\n- \`references/guia.md\`: léela entera antes de escribir.`,
      }),
      ref,
      ref,
    );
    assert.ok(f2.length > 0);
  });

  test('un título alterado en Mapa o una sección inexistente fallan', () => {
    const f1 = evaluarContratoS9(
      'demo',
      baseSkillValida({
        mapa: `${MAPA_CABECERA}\n${MAPA_SEPARADOR}\n| guia.md | 1 | Cuándo NO aplica |`,
      }),
      ref,
      ref,
    );
    assert.ok(f1.length > 0);
    const f2 = evaluarContratoS9(
      'demo',
      baseSkillValida({ ent: 'Ver (sección 99).' }),
      ref,
      ref,
    );
    assert.ok(f2.length > 0);
  });

  test('un paso con palabra prohibida o cifra falla', () => {
    for (const mal of [
      '1. Cerrar sin recapitular (sección 6).',
      '1. Mantener siempre la calma (sección 6).',
      '1. Escribir al menos dos líneas (sección 6).',
      '1. Dejar 3 oraciones (sección 6).',
    ]) {
      assert.ok(evaluarContratoS9('demo', baseSkillValida({ pasos: mal }), ref, ref).length > 0, mal);
    }
  });

  test('PERMITIDAS no tiene entradas normativas y cada entrada dice por qué', () => {
    assert.ok(PERMITIDAS.length <= 6, `${PERMITIDAS.length} entradas`);
    for (const p of PERMITIDAS) {
      assert.ok(p.porque.trim().length > 20, p.texto);
      assert.ok(!['Otro tono', 'Otra skill', 'No corresponde'].includes(p.texto), p.texto);
    }
  });
});
