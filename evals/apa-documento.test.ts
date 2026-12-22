// Verificación APA de nivel de documento para `.docx` y `.tex` (U9, D15).
//
// Solo actúa con `--pasada apa`. Sin pedir APA, `.docx` sale con 2 sin medirse
// y `.tex` se lee como texto plano UTF-8 sin ninguna comprobación de documento.
// Las cuatro reglas nuevas (`apa-maquetacion`, `apa-encabezados`,
// `apa-referencias-estructura` y `apa-tablas-y-figuras`) son advertencias
// provisionales (D13): nunca bloquean por sí solas.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { PERFILES, allRules, assertRules } from '../src/rules.ts';
import { REPO_ROOT } from '../src/skills.ts';
import { construirZip } from './fixtures/prueba-final/docx.ts';
import { PROVISIONALES, violaciones } from './severidad.ts';

const CLI = join(REPO_ROOT, 'src', 'cli.ts');
const FIXTURES = join(REPO_ROOT, 'evals', 'fixtures', 'apa-documento');
const dir = mkdtempSync(join(tmpdir(), 'apa-doc-'));
after(() => rmSync(dir, { recursive: true, force: true }));

const utf8 = (s: string) => new TextEncoder().encode(s);

function corre(args: string[]) {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
  return { codigo: r.status, salida: r.stdout, errores: r.stderr };
}

function escribir(nombre: string, contenido: Uint8Array | string): string {
  const ruta = join(dir, nombre);
  writeFileSync(ruta, contenido);
  return ruta;
}

// ---------------------------------------------------------------------------
// Constructor de `.docx` con estilos para pruebas (reutiliza `construirZip`)

type OpcionesDocx = {
  margenes?: { top: number; bottom: number; left: number; right: number } | null;
  interlineado?: { line: number; lineRule?: string } | null;
  sangriaCuerpo?: { firstLine?: number; hanging?: number; left?: number } | null;
  alineacionCuerpo?: string | null;
  fuente?: string | null;
  tamanoPt?: number | null;
  stylesXml?: string;
  cuerpo: string;
};

function rPrXml(fuente?: string | null, tamanoPt?: number | null, cursiva = false, negrita = false): string {
  const partes: string[] = [];
  if (fuente) partes.push(`<w:rFonts w:ascii="${fuente}" w:hAnsi="${fuente}"/>`);
  if (tamanoPt !== undefined && tamanoPt !== null) partes.push(`<w:sz w:val="${Math.round(tamanoPt * 2)}"/>`);
  if (negrita) partes.push('<w:b/>');
  if (cursiva) partes.push('<w:i/>');
  return partes.length > 0 ? `<w:rPr>${partes.join('')}</w:rPr>` : '';
}

function pXml(
  trozos: string | readonly { texto: string; cursiva?: boolean; negrita?: boolean }[],
  o: {
    estilo?: string;
    outlineLvl?: number;
    numPr?: boolean;
    jc?: string;
    line?: number;
    lineRule?: string;
    firstLine?: number;
    hanging?: number;
    left?: number;
    fuente?: string;
    tamanoPt?: number;
  } = {},
): string {
  const pPr: string[] = [];
  if (o.estilo) pPr.push(`<w:pStyle w:val="${o.estilo}"/>`);
  if (o.outlineLvl !== undefined) pPr.push(`<w:outlineLvl w:val="${o.outlineLvl}"/>`);
  if (o.numPr) pPr.push('<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>');
  if (o.line !== undefined) {
    const rule = o.lineRule ? ` w:lineRule="${o.lineRule}"` : ' w:lineRule="auto"';
    pPr.push(`<w:spacing w:line="${o.line}"${rule}/>`);
  }
  if (o.firstLine !== undefined || o.hanging !== undefined || o.left !== undefined) {
    const attrs = [
      o.left !== undefined ? `w:left="${o.left}"` : '',
      o.firstLine !== undefined ? `w:firstLine="${o.firstLine}"` : '',
      o.hanging !== undefined ? `w:hanging="${o.hanging}"` : '',
    ]
      .filter(Boolean)
      .join(' ');
    pPr.push(`<w:ind ${attrs}/>`);
  }
  if (o.jc) pPr.push(`<w:jc w:val="${o.jc}"/>`);

  const lista = typeof trozos === 'string' ? [{ texto: trozos }] : trozos;
  const runs = lista
    .map(
      (t) =>
        `<w:r>${rPrXml(o.fuente, o.tamanoPt, t.cursiva ?? false, t.negrita ?? false)}<w:t xml:space="preserve">${t.texto}</w:t></w:r>`,
    )
    .join('');
  return `<w:p>${pPr.length > 0 ? `<w:pPr>${pPr.join('')}</w:pPr>` : ''}${runs}</w:p>`;
}

function stylesPorDefecto(o: OpcionesDocx): string {
  const fuente = o.fuente === undefined ? 'Times New Roman' : o.fuente;
  const tamanoPt = o.tamanoPt === undefined ? 12 : o.tamanoPt;
  const interlineado = o.interlineado === undefined ? { line: 480, lineRule: 'auto' } : o.interlineado;
  const sangria = o.sangriaCuerpo === undefined ? { firstLine: 720 } : o.sangriaCuerpo;
  const alineacion = o.alineacionCuerpo === undefined ? 'left' : o.alineacionCuerpo;

  const pPrNormal: string[] = [];
  if (interlineado !== null) {
    const rule = interlineado.lineRule ? ` w:lineRule="${interlineado.lineRule}"` : ' w:lineRule="auto"';
    pPrNormal.push(`<w:spacing w:line="${interlineado.line}"${rule}/>`);
  }
  if (sangria !== null) {
    const attrs = [
      sangria.left !== undefined ? `w:left="${sangria.left}"` : '',
      sangria.firstLine !== undefined ? `w:firstLine="${sangria.firstLine}"` : '',
      sangria.hanging !== undefined ? `w:hanging="${sangria.hanging}"` : '',
    ]
      .filter(Boolean)
      .join(' ');
    if (attrs) pPrNormal.push(`<w:ind ${attrs}/>`);
  }
  if (alineacion !== null) pPrNormal.push(`<w:jc w:val="${alineacion}"/>`);

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    `<w:docDefaults><w:rPrDefault>${rPrXml(fuente, tamanoPt)}</w:rPrDefault><w:pPrDefault><w:pPr/></w:pPrDefault></w:docDefaults>` +
    `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr>${pPrNormal.join('')}</w:pPr></w:style>` +
    '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:firstLine="0"/><w:jc w:val="center"/><w:outlineLvl w:val="0"/></w:pPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:firstLine="0"/><w:outlineLvl w:val="1"/></w:pPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:firstLine="0"/><w:outlineLvl w:val="2"/></w:pPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading4"><w:name w:val="heading 4"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:firstLine="0"/><w:outlineLvl w:val="3"/></w:pPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading5"><w:name w:val="heading 5"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:firstLine="0"/><w:outlineLvl w:val="4"/></w:pPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading6"><w:name w:val="heading 6"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:firstLine="0"/><w:outlineLvl w:val="5"/></w:pPr></w:style>' +
    '</w:styles>'
  );
}

function armarDocxApa(o: OpcionesDocx): Uint8Array {
  const m = o.margenes === undefined ? { top: 1440, bottom: 1440, left: 1440, right: 1440 } : o.margenes;
  const pgMar = m === null ? '' : `<w:pgMar w:top="${m.top}" w:bottom="${m.bottom}" w:left="${m.left}" w:right="${m.right}"/>`;
  const documentXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    `<w:body>${o.cuerpo}<w:sectPr>${pgMar}</w:sectPr></w:body></w:document>`;
  const entradas = [
    { nombre: '[Content_Types].xml', datos: utf8('<Types/>'), comprimir: false },
    { nombre: 'word/document.xml', datos: utf8(documentXml), comprimir: true },
    { nombre: 'word/styles.xml', datos: utf8(o.stylesXml ?? stylesPorDefecto(o)), comprimir: true },
  ];
  return construirZip(entradas);
}

const CUERPO_APA_CORRECTO = [
  pXml('Introducción', { estilo: 'Heading1' }),
  pXml(
    [
      { texto: 'Pérez ' },
      { texto: 'et al.', cursiva: true },
      { texto: ' (2020) analizaron el efecto en las pp. 10–20.' },
    ],
    { estilo: 'Normal' },
  ),
  pXml('Método', { estilo: 'Heading2' }),
  pXml('La muestra reunió cien casos registrados entre 2019–2020 (López, 2019).', { estilo: 'Normal' }),
  pXml('Tabla 1', { estilo: 'Normal', firstLine: 0 }),
  pXml([{ texto: 'Resultados principales por grupo', cursiva: true }], { estilo: 'Normal', firstLine: 0 }),
  '<w:tbl><w:tr><w:tc>' + pXml('Grupo', { firstLine: 0 }) + '</w:tc><w:tc>' + pXml('Media', { firstLine: 0 }) + '</w:tc></w:tr></w:tbl>',
  pXml('Figura 1', { estilo: 'Normal', firstLine: 0 }),
  pXml([{ texto: 'Evolución de la muestra por trimestre', cursiva: true }], { estilo: 'Normal', firstLine: 0 }),
  '<w:p><w:r><w:drawing/></w:r></w:p>',
  pXml('Referencias', { estilo: 'Heading1' }),
  pXml(
    [
      { texto: 'López, B. (2019). ' },
      { texto: 'Otro título', cursiva: true },
      { texto: '. Editorial.' },
    ],
    { estilo: 'Normal', left: 720, hanging: 720, firstLine: 0 },
  ),
  pXml(
    [
      { texto: 'Pérez, A., López, B., y Gómez, C. (2020). ' },
      { texto: 'Título de la obra', cursiva: true },
      { texto: '. Editorial. https://doi.org/10.1037/a0012346' },
    ],
    { estilo: 'Normal', left: 720, hanging: 720, firstLine: 0 },
  ),
].join('');

// ---------------------------------------------------------------------------
// Frontera D15: sin --pasada apa, nada de esta unidad actúa

describe('D15: sin --pasada apa no actúa ninguna comprobación de documento', () => {
  test('un .docx sin --pasada apa sale con 2 y no produce hallazgos de APA', () => {
    const f = escribir('sin-apa.docx', armarDocxApa({ cuerpo: CUERPO_APA_CORRECTO }));
    const r = corre([f]);
    assert.equal(r.codigo, 2);
    assert.equal(r.salida, '');
    assert.match(r.errores, /--pasada apa/u);
    assert.doesNotMatch(r.salida + r.errores, /apa-maquetacion|apa-encabezados/u);
  });

  test('un .tex sin --pasada apa se mide como texto plano UTF-8 y no dispara reglas de documento APA', () => {
    const r = corre([join(FIXTURES, 'con-fallas.tex')]);
    assert.doesNotMatch(r.salida, /apa-maquetacion|apa-encabezados|apa-referencias-estructura|apa-tablas-y-figuras/u);
  });

  test('un .docx dañado con --pasada apa sale con 2 sin medir nada', () => {
    const f = escribir('roto.docx', 'esto no es un archivo zip');
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 2);
    assert.equal(r.salida, '');
    assert.match(r.errores, /roto\.docx/u);
  });

  test('un .tex que no es UTF-8 con --pasada apa sale con 2 sin medir nada', () => {
    const f = escribir('latin1.tex', Buffer.from('\\section*{Introducción}\n', 'latin1'));
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 2);
    assert.equal(r.salida, '');
    assert.match(r.errores, /no son UTF-8/u);
  });
});

// ---------------------------------------------------------------------------
// Documento completo correcto (.docx y .tex)

describe('documentos APA correctos pasan limpios con --pasada apa', () => {
  test('el .docx correcto pasa con código 0 y sin hallazgos', () => {
    const f = escribir('correcto.docx', armarDocxApa({ cuerpo: CUERPO_APA_CORRECTO }));
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.match(r.salida, /correcto\.docx: sin hallazgos/u);
  });

  test('el fixture correcto.tex pasa con código 0 y sin hallazgos', () => {
    const r = corre([join(FIXTURES, 'correcto.tex'), '--pasada', 'apa']);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.match(r.salida, /correcto\.tex: sin hallazgos/u);
  });

  test('un .tex con clase apa7 pasa sin falsos avisos de maquetación ni encabezados', () => {
    const f = escribir(
      'clase-apa7.tex',
      [
        '\\documentclass[man]{apa7}',
        '\\begin{document}',
        '\\section{Introducción}',
        'López (2019) describió el fenómeno con precisión.',
        '\\section{Referencias}',
        'López, B. (2019). \\textit{Otro título}. Editorial.',
        '\\end{document}',
      ].join('\n') + '\n',
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.doesNotMatch(r.salida, /apa-maquetacion|apa-encabezados|apa-referencias-estructura/u);
  });
});

// ---------------------------------------------------------------------------
// R72: apa-maquetacion (.docx y .tex)

describe('R72 (apa-maquetacion): márgenes, interlineado, sangría, alineación y fuente', () => {
  test('.docx con márgenes de 2,00 cm avisa con el valor observado', () => {
    const f = escribir(
      'margenes-mal.docx',
      armarDocxApa({
        margenes: { top: 1134, bottom: 1134, left: 1134, right: 1134 },
        cuerpo: CUERPO_APA_CORRECTO,
      }),
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0, 'es warning provisional, no bloquea');
    assert.match(r.salida, /warning\s+apa-maquetacion/u);
    assert.match(r.salida, /2,00 cm/u);
  });

  test('.docx con interlineado sencillo (1,0) avisa con el valor observado', () => {
    const f = escribir(
      'interlineado-mal.docx',
      armarDocxApa({
        interlineado: { line: 240, lineRule: 'auto' },
        cuerpo: CUERPO_APA_CORRECTO,
      }),
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0);
    assert.match(r.salida, /warning\s+apa-maquetacion/u);
    assert.match(r.salida, /1,0/u);
  });

  test('.docx con texto justificado (both) avisa con el valor observado', () => {
    const f = escribir(
      'justificado.docx',
      armarDocxApa({
        alineacionCuerpo: 'both',
        cuerpo: CUERPO_APA_CORRECTO,
      }),
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0);
    assert.match(r.salida, /warning\s+apa-maquetacion/u);
    assert.match(r.salida, /justificada/iu);
  });

  test('.docx sin sangría de primera línea en el cuerpo avisa con 0,00 cm', () => {
    const f = escribir(
      'sin-sangria.docx',
      armarDocxApa({
        sangriaCuerpo: { firstLine: 0 },
        cuerpo: CUERPO_APA_CORRECTO,
      }),
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0);
    assert.match(r.salida, /warning\s+apa-maquetacion/u);
    assert.match(r.salida, /0,00 cm/u);
  });

  test('.docx con fuente fuera de la lista APA o tamaño incorrecto avisa con lo observado', () => {
    const f1 = escribir(
      'fuente-mal.docx',
      armarDocxApa({ fuente: 'Comic Sans MS', tamanoPt: 12, cuerpo: CUERPO_APA_CORRECTO }),
    );
    const r1 = corre([f1, '--pasada', 'apa']);
    assert.equal(r1.codigo, 0);
    assert.match(r1.salida, /warning\s+apa-maquetacion/u);
    assert.match(r1.salida, /Comic Sans MS/u);

    const f2 = escribir(
      'tamano-mal.docx',
      armarDocxApa({ fuente: 'Times New Roman', tamanoPt: 10, cuerpo: CUERPO_APA_CORRECTO }),
    );
    const r2 = corre([f2, '--pasada', 'apa']);
    assert.equal(r2.codigo, 0);
    assert.match(r2.salida, /warning\s+apa-maquetacion/u);
    assert.match(r2.salida, /10 pt/u);
  });

  test('.tex con margin=2cm, \\singlespacing, \\parindent=0pt, sin \\raggedright y fuente no APA avisa', () => {
    const r = corre([join(FIXTURES, 'con-fallas.tex'), '--pasada', 'apa']);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.match(r.salida, /warning\s+apa-maquetacion/u);
    assert.match(r.salida, /2,00 cm|2cm/u);
    assert.match(r.salida, /singlespacing/u);
    assert.match(r.salida, /parindent|0,00 cm|0pt/u);
    assert.match(r.salida, /raggedright|justific/iu);
    assert.match(r.salida, /palatino/iu);
  });

  test('.docx acepta todas las fuentes APA con su tamaño, herencia basedOn y Resumen sin sangría', () => {
    for (const [fuente, tamanoPt] of [
      ['Calibri', 11],
      ['Arial', 11],
      ['Georgia', 11],
      ['Lucida Sans Unicode', 10],
    ] as const) {
      const styles = stylesPorDefecto({ fuente, tamanoPt }).replace(
        '</w:styles>',
        '<w:style w:type="paragraph" w:styleId="CuerpoHeredado"><w:name w:val="CuerpoHeredado"/><w:basedOn w:val="Normal"/></w:style></w:styles>',
      );
      const f = escribir(
        `fuente-ok-${fuente.replace(/\s+/gu, '-')}.docx`,
        armarDocxApa({
          stylesXml: styles,
          cuerpo: [
            pXml('Resumen', { estilo: 'Heading1' }),
            pXml('El resumen en APA va sin sangría de primera línea.', { estilo: 'Normal', firstLine: 0 }),
            pXml('Introducción', { estilo: 'Heading1' }),
            pXml('El cuerpo hereda las propiedades desde Normal.', { estilo: 'CuerpoHeredado' }),
          ].join(''),
        }),
      );
      const r = corre([f, '--pasada', 'apa']);
      assert.equal(r.codigo, 0, `${fuente}: ${r.salida}`);
      assert.doesNotMatch(r.salida, /apa-maquetacion/u, `${fuente}: ${r.salida}`);
    }
  });

  test('.docx con interlineado 1,5 y sangría de 1,00 cm avisa con los valores observados', () => {
    const f = escribir(
      'medio-y-1cm.docx',
      armarDocxApa({
        interlineado: { line: 360, lineRule: 'auto' },
        sangriaCuerpo: { firstLine: 567 },
        cuerpo: [
          pXml('Introducción', { estilo: 'Heading1' }),
          pXml('Un párrafo de cuerpo con medidas desviadas.', { estilo: 'Normal' }),
        ].join(''),
      }),
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0);
    assert.match(r.salida, /1,5/u);
    assert.match(r.salida, /1,00 cm/u);
  });

  test('.tex con margin=2.54cm, \\linespread{1.6} y comentarios ignorados pasa sin avisos de maquetación', () => {
    const f = escribir(
      'tex-variantes-ok.tex',
      [
        '\\documentclass[12pt]{article}',
        '% \\usepackage[margin=2cm]{geometry}',
        '% \\singlespacing',
        '\\usepackage[margin=2.54cm]{geometry}',
        '\\usepackage{newtxtext}',
        '\\linespread{1.6}',
        '\\setlength{\\parindent}{1.27cm}',
        '\\RaggedRight',
        '\\setcounter{secnumdepth}{0}',
        '\\begin{document}',
        '\\section{Introducción}',
        'Un párrafo breve sin citas.',
        '\\end{document}',
      ].join('\n') + '\n',
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.doesNotMatch(r.salida, /apa-maquetacion|apa-encabezados/u, r.salida);
  });

  test('.tex con \\onehalfspacing y \\usepackage{parskip} avisa', () => {
    const f = escribir(
      'tex-parskip.tex',
      [
        '\\documentclass[12pt]{article}',
        '\\usepackage[margin=1in]{geometry}',
        '\\usepackage{setspace}',
        '\\usepackage{mathptmx}',
        '\\usepackage{parskip}',
        '\\onehalfspacing',
        '\\raggedright',
        '\\begin{document}',
        '\\section*{Introducción}',
        'Un párrafo breve sin citas.',
        '\\end{document}',
      ].join('\n') + '\n',
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0);
    assert.match(r.salida, /onehalfspacing/u);
    assert.match(r.salida, /parskip/u);
  });
});

// ---------------------------------------------------------------------------
// R73: apa-encabezados (.docx y .tex)

describe('R73 (apa-encabezados): máximo 5 niveles, sin saltos y sin numerar', () => {
  test('.docx con salto de nivel 1 a 3 avisa', () => {
    const f = escribir(
      'salto.docx',
      armarDocxApa({
        cuerpo: [
          pXml('Introducción', { estilo: 'Heading1' }),
          pXml('Un párrafo de cuerpo.', { estilo: 'Normal' }),
          pXml('Detalle', { estilo: 'Heading3' }),
          pXml('Otro párrafo de cuerpo.', { estilo: 'Normal' }),
        ].join(''),
      }),
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0);
    assert.match(r.salida, /warning\s+apa-encabezados/u);
    assert.match(r.salida, /nivel 1 a nivel 3/u);
  });

  test('.docx con más de cinco niveles (Heading6) avisa', () => {
    const f = escribir(
      'nivel6.docx',
      armarDocxApa({
        cuerpo: [
          pXml('Uno', { estilo: 'Heading1' }),
          pXml('Dos', { estilo: 'Heading2' }),
          pXml('Tres', { estilo: 'Heading3' }),
          pXml('Cuatro', { estilo: 'Heading4' }),
          pXml('Cinco', { estilo: 'Heading5' }),
          pXml('Seis', { estilo: 'Heading6' }),
          pXml('Un párrafo de cuerpo.', { estilo: 'Normal' }),
        ].join(''),
      }),
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0);
    assert.match(r.salida, /warning\s+apa-encabezados/u);
    assert.match(r.salida, /nivel 6/u);
  });

  test('.docx con encabezado numerado (texto o numPr) avisa', () => {
    const f = escribir(
      'numerado.docx',
      armarDocxApa({
        cuerpo: [
          pXml('1. Introducción', { estilo: 'Heading1' }),
          pXml('Un párrafo de cuerpo.', { estilo: 'Normal' }),
          pXml('Método', { estilo: 'Heading2', numPr: true }),
          pXml('Otro párrafo de cuerpo.', { estilo: 'Normal' }),
        ].join(''),
      }),
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0);
    const avisos = r.salida.match(/warning\s+apa-encabezados/gu) ?? [];
    assert.equal(avisos.length, 2, r.salida);
  });

  test('.tex con \\section seguido de \\subsubsection y encabezados numerados avisa', () => {
    const r = corre([join(FIXTURES, 'con-fallas.tex'), '--pasada', 'apa']);
    assert.equal(r.codigo, 0);
    assert.match(r.salida, /warning\s+apa-encabezados/u);
    assert.match(r.salida, /nivel 1 a nivel 3/u);
    assert.match(r.salida, /numerado/iu);
  });

  test('.docx con cinco niveles sin saltos (incluidos outlineLvl) pasa, y .tex con seis niveles avisa', () => {
    const fDocx = escribir(
      'cinco-niveles.docx',
      armarDocxApa({
        cuerpo: [
          pXml('Uno', { estilo: 'Heading1' }),
          pXml('Dos', { outlineLvl: 1, firstLine: 0 }),
          pXml('Tres', { estilo: 'Heading3' }),
          pXml('Cuatro', { estilo: 'Heading4' }),
          pXml('Cinco', { estilo: 'Heading5' }),
          pXml('Un párrafo de cuerpo.', { estilo: 'Normal' }),
        ].join(''),
      }),
    );
    const rDocx = corre([fDocx, '--pasada', 'apa']);
    assert.equal(rDocx.codigo, 0, rDocx.salida);
    assert.doesNotMatch(rDocx.salida, /apa-encabezados/u, rDocx.salida);

    const fTex = escribir(
      'seis-niveles.tex',
      [
        '\\documentclass[12pt]{report}',
        '\\usepackage[margin=1in]{geometry}',
        '\\usepackage{setspace}',
        '\\usepackage{mathptmx}',
        '\\doublespacing',
        '\\setlength{\\parindent}{0.5in}',
        '\\raggedright',
        '\\begin{document}',
        '\\chapter*{Uno}',
        '\\section*{Dos}',
        '\\subsection*{Tres}',
        '\\subsubsection*{Cuatro}',
        '\\paragraph*{Cinco}',
        '\\subparagraph*{Seis}',
        'Un párrafo breve sin citas.',
        '\\end{document}',
      ].join('\n') + '\n',
    );
    const rTex = corre([fTex, '--pasada', 'apa']);
    assert.equal(rTex.codigo, 0);
    assert.match(rTex.salida, /warning\s+apa-encabezados/u);
    assert.match(rTex.salida, /nivel 6/u);
  });
});

// ---------------------------------------------------------------------------
// R68: apa-referencias-estructura (.docx y .tex)

describe('R68 (apa-referencias-estructura): título, orden alfabético y sangría francesa', () => {
  test('.docx con título «Bibliografía», referencias desordenadas y sin sangría francesa avisa', () => {
    const f = escribir(
      'refs-mal.docx',
      armarDocxApa({
        cuerpo: [
          pXml('Introducción', { estilo: 'Heading1' }),
          pXml('Pérez (2020) y López (2019) coinciden.', { estilo: 'Normal' }),
          pXml('Bibliografía', { estilo: 'Heading1' }),
          pXml('Pérez, A. (2020). Título. Editorial.', { estilo: 'Normal', firstLine: 720 }),
          pXml('López, B. (2019). Otro título. Editorial.', { estilo: 'Normal', firstLine: 720 }),
        ].join(''),
      }),
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0);
    assert.match(r.salida, /warning\s+apa-referencias-estructura/u);
    assert.match(r.salida, /Bibliografía/u);
    assert.match(r.salida, /orden alfabético/iu);
    assert.match(r.salida, /sangría francesa/iu);
  });

  test('.tex con «Bibliografía» y entradas fuera de orden alfabético avisa', () => {
    const r = corre([join(FIXTURES, 'con-fallas.tex'), '--pasada', 'apa']);
    assert.equal(r.codigo, 0);
    assert.match(r.salida, /warning\s+apa-referencias-estructura/u);
    assert.match(r.salida, /Bibliografía/u);
    assert.match(r.salida, /orden alfabético/iu);
  });

  test('.docx con citas sin sección «Referencias», orden español con tildes y sangría francesa desviada', () => {
    const sinRefs = escribir(
      'sin-refs.docx',
      armarDocxApa({
        cuerpo: [
          pXml('Introducción', { estilo: 'Heading1' }),
          pXml('El estudio lo confirmó (López, 2019).', { estilo: 'Normal' }),
        ].join(''),
      }),
    );
    const rSin = corre([sinRefs, '--pasada', 'apa']);
    assert.equal(rSin.codigo, 0);
    assert.match(rSin.salida, /warning\s+apa-referencias-estructura/u);
    assert.match(rSin.salida, /no tiene una sección titulada «Referencias»/u);

    const tildesOk = escribir(
      'refs-tildes.docx',
      armarDocxApa({
        cuerpo: [
          pXml('Introducción', { estilo: 'Heading1' }),
          pXml('Coinciden Álvarez (2018), Ñúñez (2019) y Ortega (2020).', { estilo: 'Normal' }),
          pXml('Referencias', { estilo: 'Heading1' }),
          pXml('Álvarez, A. (2018). Uno. Editorial.', { estilo: 'Normal', left: 567, hanging: 567, firstLine: 0 }),
          pXml('Ñúñez, B. (2019). Dos. Editorial.', { estilo: 'Normal', left: 720, hanging: 720, firstLine: 0 }),
          pXml('Ortega, C. (2020). Tres. Editorial.', { estilo: 'Normal', left: 720, hanging: 720, firstLine: 0 }),
        ].join(''),
      }),
    );
    const rTildes = corre([tildesOk, '--pasada', 'apa']);
    assert.equal(rTildes.codigo, 0);
    assert.doesNotMatch(rTildes.salida, /orden alfabético/iu, rTildes.salida);
    assert.match(rTildes.salida, /sangría francesa de 1,00 cm/u);
  });
});

// ---------------------------------------------------------------------------
// R74: apa-tablas-y-figuras (.docx y .tex)

describe('R74 (apa-tablas-y-figuras): tablas y figuras numeradas y tituladas', () => {
  test('.docx con tabla sin número y figura sin número avisa', () => {
    const f = escribir(
      'tf-mal.docx',
      armarDocxApa({
        cuerpo: [
          pXml('Introducción', { estilo: 'Heading1' }),
          pXml('A continuación se muestra el resumen.', { estilo: 'Normal' }),
          '<w:tbl><w:tr><w:tc>' + pXml('A', { firstLine: 0 }) + '</w:tc></w:tr></w:tbl>',
          pXml('Y la gráfica siguiente.', { estilo: 'Normal' }),
          '<w:p><w:r><w:drawing/></w:r></w:p>',
        ].join(''),
      }),
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 0);
    assert.match(r.salida, /warning\s+apa-tablas-y-figuras/u);
    assert.match(r.salida, /tabla/iu);
    assert.match(r.salida, /figura/iu);
  });

  test('.tex con table y figure sin \\caption avisa', () => {
    const r = corre([join(FIXTURES, 'con-fallas.tex'), '--pasada', 'apa']);
    assert.equal(r.codigo, 0);
    assert.match(r.salida, /warning\s+apa-tablas-y-figuras/u);
    assert.match(r.salida, /\\caption/u);
  });

  test('.docx con tabla sin título y salto de numeración (Tabla 1 a Tabla 3) y .tex con \\caption{} vacío avisan', () => {
    const fDocx = escribir(
      'tf-salto.docx',
      armarDocxApa({
        cuerpo: [
          pXml('Introducción', { estilo: 'Heading1' }),
          pXml('Tabla 1', { estilo: 'Normal', firstLine: 0 }),
          '<w:tbl><w:tr><w:tc>' + pXml('A', { firstLine: 0 }) + '</w:tc></w:tr></w:tbl>',
          pXml('Tabla 3', { estilo: 'Normal', firstLine: 0 }),
          pXml([{ texto: 'Segundo resumen', cursiva: true }], { estilo: 'Normal', firstLine: 0 }),
          '<w:tbl><w:tr><w:tc>' + pXml('B', { firstLine: 0 }) + '</w:tc></w:tr></w:tbl>',
        ].join(''),
      }),
    );
    const rDocx = corre([fDocx, '--pasada', 'apa']);
    assert.equal(rDocx.codigo, 0);
    assert.match(rDocx.salida, /no tiene título descriptivo/u);
    assert.match(rDocx.salida, /Tabla 3.*Tabla 2/u);

    const fTex = escribir(
      'caption-vacio.tex',
      [
        '\\documentclass[12pt]{article}',
        '\\usepackage[margin=1in]{geometry}',
        '\\usepackage{setspace}',
        '\\usepackage{mathptmx}',
        '\\doublespacing',
        '\\setlength{\\parindent}{0.5in}',
        '\\raggedright',
        '\\begin{document}',
        '\\section*{Introducción}',
        '\\begin{table}',
        '\\caption{}',
        '\\begin{tabular}{l}A\\end{tabular}',
        '\\end{table}',
        '\\end{document}',
      ].join('\n') + '\n',
    );
    const rTex = corre([fTex, '--pasada', 'apa']);
    assert.equal(rTex.codigo, 0);
    assert.match(rTex.salida, /warning\s+apa-tablas-y-figuras/u);
    assert.match(rTex.salida, /\\caption\{\} vacío/u);
  });
});

// ---------------------------------------------------------------------------
// Comprobaciones de texto sobre la prosa extraída y posiciones claras

describe('la prosa extraída de .docx y .tex corre las reglas de texto con posiciones claras', () => {
  test('.docx detecta errores de base y de APA texto en el número de párrafo exacto', () => {
    const f = escribir(
      'texto-error.docx',
      armarDocxApa({
        cuerpo: [
          pXml('Introducción', { estilo: 'Heading1' }),
          pXml('Un párrafo limpio sin fallas.', { estilo: 'Normal' }),
          pXml('Lo dijeron Pérez et. al. (2020) — con una raya.', { estilo: 'Normal' }),
        ].join(''),
      }),
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 1, r.salida);
    // El error está en el párrafo 3.
    assert.match(r.salida, /texto-error\.docx:3:\d+\s+error\s+apa-et-al-escritura/u);
    assert.match(r.salida, /texto-error\.docx:3:\d+\s+error\s+no-raya/u);
  });

  test('.tex detecta errores de base y de APA texto en la línea exacta del archivo fuente', () => {
    const f = escribir(
      'texto-error.tex',
      [
        '\\documentclass[12pt]{article}',
        '\\usepackage[margin=1in]{geometry}',
        '\\usepackage{setspace}',
        '\\usepackage{mathptmx}',
        '\\doublespacing',
        '\\setlength{\\parindent}{0.5in}',
        '\\raggedright',
        '\\setcounter{secnumdepth}{0}',
        '\\begin{document}',
        '\\section*{Introducción}',
        '',
        'Lo dijeron Pérez et. al. (2020) --- con raya.',
        '\\end{document}',
      ].join('\n') + '\n',
    );
    const r = corre([f, '--pasada', 'apa']);
    assert.equal(r.codigo, 1, r.salida);
    // Línea 12 exacta en texto-error.tex
    assert.match(r.salida, /texto-error\.tex:12:\d+\s+error\s+apa-et-al-escritura/u);
    assert.match(r.salida, /texto-error\.tex:12:\d+\s+error\s+no-raya/u);
  });

  test('.docx compone con --tono, --permitir y --conteos bajo --pasada apa', () => {
    const f = escribir(
      'compuesto.docx',
      armarDocxApa({
        cuerpo: [
          pXml('Introducción', { estilo: 'Heading1' }),
          pXml('Un texto breve — con raya permitida.', { estilo: 'Normal' }),
        ].join(''),
      }),
    );
    const r = corre([
      f,
      '--pasada',
      'apa',
      '--tono',
      'comunicacion-formal-impersonal',
      '--permitir',
      'no-raya',
      '--conteos',
    ]);
    assert.equal(r.codigo, 0, r.salida + r.errores);
    assert.match(r.salida, /warning\s+no-raya \(permitida por --permitir\)/u);
    assert.match(r.salida, /Conteos \(informativos, sin umbral\):/u);
  });
});

// ---------------------------------------------------------------------------
// Registro, severidad y política (D13)

describe('las reglas de documento APA cumplen la política de severidad', () => {
  const IDS_DOC = ['apa-maquetacion', 'apa-encabezados', 'apa-referencias-estructura', 'apa-tablas-y-figuras'];

  test('las cuatro existen en allRules y en PERFILES.apa.documento, son warning provisional y no hay errores nuevos', () => {
    assert.doesNotThrow(() => assertRules());
    assert.deepEqual(violaciones(allRules()), []);
    const docRules = PERFILES.apa?.documento ?? [];
    assert.deepEqual(docRules.map((r) => r.id).sort(), [...IDS_DOC].sort());
    for (const id of IDS_DOC) {
      const r = allRules().find((x) => x.id === id);
      assert.ok(r, `falta la regla ${id}`);
      assert.equal(r.severity, 'warning', id);
      assert.equal(r.calibracion, 'provisional', id);
      assert.ok(id in PROVISIONALES, `${id} no está en PROVISIONALES`);
    }
  });

  test('canario: assertRules rechaza una comprobación de documento APA inexistente', () => {
    const mala = { ...PERFILES.apa!.documento![0]!, comprobacion: 'inventada' } as unknown as ReturnType<typeof allRules>[number];
    assert.throws(() => assertRules([mala]), /comprobación de documento APA que no existe/u);
  });

  test('los fixtures .tex existen y son UTF-8 válidos', () => {
    assert.ok(readFileSync(join(FIXTURES, 'correcto.tex'), 'utf8').includes('\\documentclass'));
    assert.ok(readFileSync(join(FIXTURES, 'con-fallas.tex'), 'utf8').includes('\\documentclass'));
  });
});
