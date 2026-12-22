// Lectura de documentos `.tex` para el perfil APA (D15), sin dependencias.
//
// Extrae el preámbulo (clase, márgenes con `geometry`, interlineado con
// `setspace` o `\linespread`, sangría `\parindent`, alineación, fuente y
// numeración de encabezados) y la estructura del cuerpo (encabezados, sección
// de referencias, tablas y figuras), además de la prosa limpia preservando el
// número de línea exacto del archivo fuente.

export type MargenesTex = {
  linea: number;
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  crudo: string;
};

export type InterlineadoTex = {
  linea: number;
  tipo: 'doble' | 'sencillo' | 'medio' | 'linespread';
  valor?: number;
  crudo: string;
};

export type SangriaTex = {
  linea: number;
  cm: number | null;
  crudo: string;
};

export type FuenteTex = {
  linea: number;
  nombre: string;
  crudo: string;
};

export type EncabezadoTex = {
  comando: string;
  estrellado: boolean;
  nivel: number;
  texto: string;
  linea: number;
};

export type EntradaReferenciaTex = {
  linea: number;
  texto: string;
};

export type ObjetoTex = {
  tipo: 'table' | 'figure';
  linea: number;
  tieneCaption: boolean;
  captionVacio: boolean;
};

export type DocumentoTex = {
  formato: 'tex';
  clase: { nombre: string; opciones: string[]; linea: number } | null;
  tamanoClasePt: { valor: number; linea: number } | null;
  margenes: MargenesTex | null;
  interlineado: InterlineadoTex | null;
  sangria: SangriaTex | null;
  alineacion: { tipo: 'izquierda' | 'justificada'; linea: number; crudo: string } | null;
  fuente: FuenteTex | null;
  secnumdepth: number | null;
  paquetes: Set<string>;
  encabezados: EncabezadoTex[];
  seccionReferencias: {
    titulo: string;
    linea: number;
    entradas: EntradaReferenciaTex[];
    conSangriaFrancesa: boolean;
  } | null;
  tablas: ObjetoTex[];
  figuras: ObjetoTex[];
  /** Prosa extraída con el mismo número de líneas que el `.tex` original. */
  prosa: string;
};

/** Quita comentarios `%...` no escapados preservando los saltos de línea. */
function quitarComentarios(fuente: string): string {
  return fuente
    .split(/\r?\n/u)
    .map((linea) => {
      for (let i = 0; i < linea.length; i++) {
        if (linea[i] === '%') {
          let barras = 0;
          for (let j = i - 1; j >= 0 && linea[j] === '\\'; j--) barras++;
          if (barras % 2 === 0) return linea.slice(0, i);
        }
      }
      return linea;
    })
    .join('\n');
}

/** Convierte una longitud de LaTeX (`1in`, `2.54cm`, `20mm`, `15pt`, `0`) a centímetros. */
export function dimensionTexACm(valor: string): number | null {
  const limpio = valor.trim().toLowerCase();
  if (limpio === '0') return 0;
  const m = /^(-?\d+(?:\.\d+)?)\s*(in|cm|mm|pt|bp|pc|em|ex)$/u.exec(limpio);
  if (m === null) return null;
  const n = Number(m[1]);
  switch (m[2]) {
    case 'in':
      return n * 2.54;
    case 'cm':
      return n;
    case 'mm':
      return n / 10;
    case 'pt':
      return (n * 2.54) / 72.27;
    case 'bp':
      return (n * 2.54) / 72;
    case 'pc':
      return (n * 12 * 2.54) / 72.27;
    default:
      return null;
  }
}

function lineaEn(texto: string, offset: number): number {
  let l = 1;
  for (let i = 0; i < offset && i < texto.length; i++) if (texto[i] === '\n') l++;
  return l;
}

/** Extrae el contenido de `{...}` que abre en `pos`, respetando llaves anidadas. */
function leerGrupoLlaves(texto: string, pos: number): { contenido: string; fin: number } | null {
  if (texto[pos] !== '{') return null;
  let prof = 0;
  for (let i = pos; i < texto.length; i++) {
    const c = texto[i];
    if (c === '\\') {
      i++;
      continue;
    }
    if (c === '{') prof++;
    else if (c === '}') {
      prof--;
      if (prof === 0) return { contenido: texto.slice(pos + 1, i), fin: i + 1 };
    }
  }
  return null;
}

/** Reemplaza un comando de un argumento `\cmd{...}` respetando llaves anidadas. */
function reemplazarMacro(texto: string, nombre: string, fn: (contenido: string) => string): string {
  const re = new RegExp(`\\\\${nombre}\\b\\*?`, 'gu');
  let out = '';
  let cursor = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto)) !== null) {
    let p = m.index + m[0].length;
    while (p < texto.length && (texto[p] === ' ' || texto[p] === '\t')) p++;
    if (texto[p] === '[') {
      const cierre = texto.indexOf(']', p);
      if (cierre !== -1) {
        p = cierre + 1;
        while (p < texto.length && (texto[p] === ' ' || texto[p] === '\t')) p++;
      }
    }
    const g = leerGrupoLlaves(texto, p);
    if (g === null) continue;
    out += texto.slice(cursor, m.index) + fn(g.contenido);
    cursor = g.fin;
    re.lastIndex = g.fin;
  }
  return out + texto.slice(cursor);
}

function limpiarTextoTex(s: string): string {
  let t = s;
  t = reemplazarMacro(t, 'url', (c) => c);
  // \href{url}{texto}: si el texto es la misma URL o DOI, se deja; si no, el texto.
  {
    const re = /\\href\b/gu;
    let out = '';
    let cursor = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) !== null) {
      let p = m.index + m[0].length;
      while (p < t.length && (t[p] === ' ' || t[p] === '\t')) p++;
      const g1 = leerGrupoLlaves(t, p);
      if (g1 === null) continue;
      let p2 = g1.fin;
      while (p2 < t.length && (t[p2] === ' ' || t[p2] === '\t')) p2++;
      const g2 = leerGrupoLlaves(t, p2);
      if (g2 === null) continue;
      const reemplazo = /^https?:\/\//iu.test(g1.contenido.trim()) && g2.contenido.trim() === '' ? g1.contenido : g2.contenido;
      out += t.slice(cursor, m.index) + reemplazo;
      cursor = g2.fin;
      re.lastIndex = g2.fin;
    }
    t = out + t.slice(cursor);
  }
  t = reemplazarMacro(t, 'textit', (c) => `*${c.trim()}*`);
  t = reemplazarMacro(t, 'emph', (c) => `*${c.trim()}*`);
  for (const cmd of ['textbf', 'textrm', 'textsf', 'textsc', 'texttt', 'textup', 'enquote']) {
    t = reemplazarMacro(t, cmd, (c) => c);
  }
  for (const cmd of ['label', 'vspace', 'hspace', 'includegraphics', 'citeauthor', 'bibliography', 'bibliographystyle']) {
    t = reemplazarMacro(t, cmd, () => '');
  }
  t = t
    .replace(/\\setlength\{[^}]*\}\{[^}]*\}/gu, '')
    .replace(/\\setcounter\{[^}]*\}\{[^}]*\}/gu, '')
    .replace(/\\hangindent\s*=\s*[^\s\\]+/gu, '')
    .replace(/\\(?:noindent|indent|par|newpage|clearpage|pagebreak|centering|raggedright|RaggedRight|justifying|doublespacing|singlespacing|onehalfspacing|maketitle|tableofcontents|printbibliography|hline|toprule|midrule|bottomrule)\b(?:\[[^\]]*\])?/gu, '')
    .replace(/\\(?:begin|end)\{[^}]*\}(?:\[[^\]]*\])?/gu, '')
    .replace(/(?<=\d)--(?=\d)/gu, '–')
    .replace(/---/gu, '—')
    .replace(/<</gu, '«')
    .replace(/>>/gu, '»')
    .replace(/``/gu, '“')
    .replace(/''/gu, '”')
    .replace(/~/gu, ' ')
    .replace(/\\([%&$#_])/gu, '$1');
  return t;
}

function parsearGeometry(opts: string, linea: number): MargenesTex | null {
  const res: MargenesTex = { linea, crudo: opts.trim() };
  let encontro = false;
  for (const parte of opts.split(',')) {
    const m = /^\s*([a-zA-Z]+)\s*=\s*(.+?)\s*$/u.exec(parte);
    if (m === null) continue;
    const clave = (m[1] as string).toLowerCase();
    const cm = dimensionTexACm(m[2] as string);
    if (cm === null) continue;
    if (clave === 'margin') {
      res.top = cm;
      res.bottom = cm;
      res.left = cm;
      res.right = cm;
      encontro = true;
    } else if (clave === 'hmargin') {
      res.left = cm;
      res.right = cm;
      encontro = true;
    } else if (clave === 'vmargin') {
      res.top = cm;
      res.bottom = cm;
      encontro = true;
    } else if (clave === 'top' || clave === 'tmargin') {
      res.top = cm;
      encontro = true;
    } else if (clave === 'bottom' || clave === 'bmargin') {
      res.bottom = cm;
      encontro = true;
    } else if (clave === 'left' || clave === 'lmargin') {
      res.left = cm;
      encontro = true;
    } else if (clave === 'right' || clave === 'rmargin') {
      res.right = cm;
      encontro = true;
    }
  }
  return encontro ? res : null;
}

const PAQUETES_DE_FUENTE: Record<string, string> = {
  times: 'Times New Roman',
  mathptmx: 'Times New Roman',
  newtxtext: 'Times New Roman',
  tgtermes: 'Times New Roman',
  txfonts: 'Times New Roman',
  helvet: 'Arial',
  tgheros: 'Arial',
  carlito: 'Calibri',
  lmodern: 'Computer Modern',
  palatino: 'Palatino',
  mathpazo: 'Palatino',
  bookman: 'Bookman',
  chancery: 'Zapf Chancery',
  utopia: 'Utopia',
  fourier: 'Utopia',
  charter: 'Charter',
  libertine: 'Linux Libertine',
  ebgaramond: 'EB Garamond',
  garamondx: 'Garamond',
};

const COMANDOS_DE_ENCABEZADO = ['chapter', 'section', 'subsection', 'subsubsection', 'paragraph', 'subparagraph'] as const;

const TITULO_REFS = /^(?:Lista de referencias|Referencias|Referencias bibliográficas|Bibliografía|Obras citadas|Fuentes(?: consultadas)?|References)$/iu;

/** Analiza un archivo `.tex` (en UTF-8) para el verificador APA. */
export function analizarTex(fuente: string): DocumentoTex {
  const sinComentarios = quitarComentarios(fuente);
  const inicioDoc = /\\begin\{document\}/u.exec(sinComentarios);
  const finDoc = /\\end\{document\}/u.exec(sinComentarios);
  const preambulo = inicioDoc ? sinComentarios.slice(0, inicioDoc.index) : '';
  const cuerpoOffset = inicioDoc ? inicioDoc.index + inicioDoc[0].length : 0;
  const cuerpoFin = finDoc && finDoc.index >= cuerpoOffset ? finDoc.index : sinComentarios.length;
  const cuerpo = sinComentarios.slice(cuerpoOffset, cuerpoFin);

  // 1. Clase del documento y tamaño de fuente
  let clase: DocumentoTex['clase'] = null;
  let tamanoClasePt: DocumentoTex['tamanoClasePt'] = null;
  const mClase = /\\documentclass(?:\[([^\]]*)\])?\{([^}]+)\}/u.exec(preambulo);
  if (mClase) {
    const opciones = (mClase[1] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const linea = lineaEn(sinComentarios, mClase.index);
    clase = { nombre: (mClase[2] as string).trim(), opciones, linea };
    const pt = opciones.find((o) => /^\d+pt$/u.test(o));
    if (pt) tamanoClasePt = { valor: Number(pt.slice(0, -2)), linea };
  }

  // 2. Paquetes, márgenes, fuente e interlineado en opciones de paquete
  const paquetes = new Set<string>();
  let margenes: MargenesTex | null = null;
  let interlineado: InterlineadoTex | null = null;
  let sangria: SangriaTex | null = null;
  let alineacion: DocumentoTex['alineacion'] = null;
  let fuenteTex: FuenteTex | null = null;
  let secnumdepth: number | null = null;
  let tituloRefRenombrado: string | null = null;

  const rePkg = /\\usepackage(?:\[([^\]]*)\])?\{([^}]+)\}/gu;
  let m: RegExpExecArray | null;
  while ((m = rePkg.exec(preambulo)) !== null) {
    const opts = m[1] ?? '';
    const linea = lineaEn(sinComentarios, m.index);
    for (const pkg of (m[2] as string).split(',').map((s) => s.trim()).filter(Boolean)) {
      paquetes.add(pkg);
      if (pkg === 'geometry' && opts.trim() !== '') {
        const g = parsearGeometry(opts, linea);
        if (g !== null) margenes = g;
      }
      if (pkg === 'setspace') {
        if (/\bdoublespacing\b/u.test(opts)) interlineado = { linea, tipo: 'doble', crudo: `\\usepackage[${opts}]{setspace}` };
        else if (/\bsinglespacing\b/u.test(opts)) interlineado = { linea, tipo: 'sencillo', crudo: `\\usepackage[${opts}]{setspace}` };
        else if (/\bonehalfspacing\b/u.test(opts)) interlineado = { linea, tipo: 'medio', crudo: `\\usepackage[${opts}]{setspace}` };
      }
      if (pkg === 'parskip') {
        sangria = { linea, cm: 0, crudo: '\\usepackage{parskip}' };
      }
      if (Object.hasOwn(PAQUETES_DE_FUENTE, pkg)) {
        fuenteTex = { linea, nombre: PAQUETES_DE_FUENTE[pkg]!, crudo: `\\usepackage{${pkg}}` };
      }
    }
  }

  const mGeom = /\\geometry\{([^}]+)\}/u.exec(preambulo);
  if (mGeom) {
    const g = parsearGeometry(mGeom[1] ?? '', lineaEn(sinComentarios, mGeom.index));
    if (g !== null) margenes = g;
  }

  const mFont = /\\setmainfont(?:\[[^\]]*\])?\{([^}]+)\}/u.exec(preambulo);
  if (mFont) {
    fuenteTex = {
      linea: lineaEn(sinComentarios, mFont.index),
      nombre: (mFont[1] as string).trim(),
      crudo: mFont[0],
    };
  }

  // Interlineado, sangría, alineación y secnumdepth en preámbulo o cuerpo.
  const paraConfig = sinComentarios.slice(0, cuerpoFin);
  const reEsp = /\\(doublespacing|onehalfspacing|singlespacing)\b|\\linespread\{([^}]+)\}|\\renewcommand\{\\baselinestretch\}\{([^}]+)\}/gu;
  while ((m = reEsp.exec(paraConfig)) !== null) {
    const linea = lineaEn(sinComentarios, m.index);
    if (m[1] === 'doublespacing') interlineado = { linea, tipo: 'doble', crudo: m[0] };
    else if (m[1] === 'singlespacing') interlineado = { linea, tipo: 'sencillo', crudo: m[0] };
    else if (m[1] === 'onehalfspacing') interlineado = { linea, tipo: 'medio', crudo: m[0] };
    else {
      const val = Number((m[2] ?? m[3] ?? '').trim());
      if (Number.isFinite(val)) interlineado = { linea, tipo: 'linespread', valor: val, crudo: m[0] };
    }
  }

  const reInd = /\\setlength\{\\parindent\}\{([^}]+)\}|\\parindent\s*=?\s*(-?\d+(?:\.\d+)?\s*(?:in|cm|mm|pt|bp|pc|em|ex)|0)\b/gu;
  while ((m = reInd.exec(paraConfig)) !== null) {
    const raw = (m[1] ?? m[2] ?? '').trim();
    sangria = { linea: lineaEn(sinComentarios, m.index), cm: dimensionTexACm(raw), crudo: m[0] };
  }

  const reAlin = /\\(raggedright|RaggedRight|justifying)\b|\\begin\{flushleft\}/gu;
  while ((m = reAlin.exec(paraConfig)) !== null) {
    const linea = lineaEn(sinComentarios, m.index);
    if (m[1] === 'justifying') alineacion = { tipo: 'justificada', linea, crudo: m[0] };
    else alineacion = { tipo: 'izquierda', linea, crudo: m[0] };
  }

  const mSecNum = /\\setcounter\{secnumdepth\}\{(-?\d+)\}/u.exec(paraConfig);
  if (mSecNum) secnumdepth = Number(mSecNum[1]);

  const mRefName = /\\renewcommand\{\\(?:refname|bibname)\}\{([^}]+)\}/u.exec(paraConfig);
  if (mRefName) tituloRefRenombrado = (mRefName[1] as string).trim();

  // 3. Encabezados en el cuerpo
  const tieneChapter = /\\chapter\*?(?:\[[^\]]*\])?\{/u.test(cuerpo);
  const nivelPorCmd: Record<string, number> = tieneChapter
    ? { chapter: 1, section: 2, subsection: 3, subsubsection: 4, paragraph: 5, subparagraph: 6 }
    : { chapter: 1, section: 1, subsection: 2, subsubsection: 3, paragraph: 4, subparagraph: 5 };

  const encabezados: EncabezadoTex[] = [];
  const reEnc = new RegExp(`\\\\(${COMANDOS_DE_ENCABEZADO.join('|')})(\\*?)`, 'gu');
  while ((m = reEnc.exec(cuerpo)) !== null) {
    let p = m.index + m[0].length;
    while (p < cuerpo.length && (cuerpo[p] === ' ' || cuerpo[p] === '\t')) p++;
    if (cuerpo[p] === '[') {
      const c = cuerpo.indexOf(']', p);
      if (c !== -1) {
        p = c + 1;
        while (p < cuerpo.length && (cuerpo[p] === ' ' || cuerpo[p] === '\t')) p++;
      }
    }
    const g = leerGrupoLlaves(cuerpo, p);
    if (g === null) continue;
    const cmd = m[1] as string;
    encabezados.push({
      comando: cmd,
      estrellado: m[2] === '*',
      nivel: nivelPorCmd[cmd] ?? 1,
      texto: limpiarTextoTex(g.contenido).replace(/[*]/gu, '').trim(),
      linea: lineaEn(sinComentarios, cuerpoOffset + m.index),
    });
  }

  // 4. Tablas y figuras
  const tablas: ObjetoTex[] = [];
  const figuras: ObjetoTex[] = [];
  const reEntorno = /\\begin\{(table|figure)\*?\}([\s\S]*?)\\end\{\1\*?\}/gu;
  while ((m = reEntorno.exec(cuerpo)) !== null) {
    const tipo = m[1] as 'table' | 'figure';
    const bloque = m[2] ?? '';
    const linea = lineaEn(sinComentarios, cuerpoOffset + m.index);
    const cap = /\\caption\*?(?:\[[^\]]*\])?\{/u.exec(bloque);
    let tieneCaption = false;
    let captionVacio = false;
    if (cap) {
      const g = leerGrupoLlaves(bloque, cap.index + cap[0].length - 1);
      if (g !== null) {
        tieneCaption = true;
        captionVacio = g.contenido.trim() === '';
      }
    }
    const obj: ObjetoTex = { tipo, linea, tieneCaption, captionVacio };
    if (tipo === 'table') tablas.push(obj);
    else figuras.push(obj);
  }

  // 5. Prosa línea a línea preservando el número de línea original
  const lineasCrudas = sinComentarios.split('\n');
  const lineaInicioCuerpo = inicioDoc ? lineaEn(sinComentarios, inicioDoc.index) : 1;
  const lineaFinCuerpo = finDoc ? lineaEn(sinComentarios, finDoc.index) : lineasCrudas.length + 1;

  const lineasProsa: string[] = [];
  let enTablaOFigura = 0;
  let enCita = false;

  for (let idx = 0; idx < lineasCrudas.length; idx++) {
    const numLinea = idx + 1;
    const raw = lineasCrudas[idx] ?? '';
    if (inicioDoc && (numLinea <= lineaInicioCuerpo || numLinea >= lineaFinCuerpo)) {
      lineasProsa.push('');
      continue;
    }
    if (/\\begin\{(?:table|figure|tabular)\*?\}/u.test(raw)) enTablaOFigura++;
    if (enTablaOFigura > 0) {
      if (/\\end\{(?:table|figure|tabular)\*?\}/u.test(raw)) enTablaOFigura = Math.max(0, enTablaOFigura - 1);
      lineasProsa.push('');
      continue;
    }
    if (/\\begin\{(?:quote|quotation)\}/u.test(raw)) {
      enCita = true;
      lineasProsa.push('');
      continue;
    }
    if (/\\end\{(?:quote|quotation)\}/u.test(raw)) {
      enCita = false;
      lineasProsa.push('');
      continue;
    }

    // Encabezado en la línea
    const encM = new RegExp(`^\\s*\\\\(${COMANDOS_DE_ENCABEZADO.join('|')})\\*?(?:\\[[^\\]]*\\])?\\{`, 'u').exec(raw);
    if (encM) {
      const g = leerGrupoLlaves(raw, encM[0].length - 1);
      if (g !== null) {
        const nivel = Math.min(nivelPorCmd[encM[1] as string] ?? 1, 6);
        const tituloLimpio = limpiarTextoTex(g.contenido).replace(/[*]/gu, '').trim();
        lineasProsa.push(`${'#'.repeat(nivel)} ${tituloLimpio}`);
        continue;
      }
    }

    const limpia = limpiarTextoTex(raw).trim();
    if (limpia === '') lineasProsa.push('');
    else lineasProsa.push(enCita ? `> ${limpia}` : limpia);
  }

  // 6. Sección de referencias y sus entradas
  let seccionReferencias: DocumentoTex['seccionReferencias'] = null;
  const encRef = [...encabezados].reverse().find((e) => TITULO_REFS.test(e.texto));
  const mTheBib = /\\begin\{thebibliography\}/u.exec(cuerpo);
  const mPrintBib = /\\printbibliography(?:\[([^\]]*)\])?/u.exec(cuerpo);

  if (encRef) {
    const siguienteEnc = encabezados.find((e) => e.linea > encRef.linea && e.nivel <= encRef.nivel);
    const hastaLinea = siguienteEnc ? siguienteEnc.linea - 1 : lineaFinCuerpo - 1;
    const entradas: EntradaReferenciaTex[] = [];
    let acum: { linea: number; partes: string[] } | null = null;
    const cerrarEntrada = () => {
      if (acum !== null) {
        const t = acum.partes.join(' ').trim();
        if (t !== '') entradas.push({ linea: acum.linea, texto: t });
        acum = null;
      }
    };
    let conHang =
      clase?.nombre === 'apa7' || paquetes.has('biblatex') || paquetes.has('apacite') || paquetes.has('hanging');
    for (let l = encRef.linea + 1; l <= hastaLinea && l <= lineasCrudas.length; l++) {
      const cruda = lineasCrudas[l - 1] ?? '';
      if (/\\hangindent\b|\\begin\{hangparas\}/u.test(cruda)) conHang = true;
      const limpia = limpiarTextoTex(cruda).trim();
      if (limpia === '') {
        cerrarEntrada();
        continue;
      }
      if (/\\(?:bibitem|item)\b/u.test(cruda)) {
        cerrarEntrada();
        const sinItem = limpia.replace(/^\\(?:bibitem(?:\[[^\]]*\])?\{[^}]*\}|item)\s*/u, '').trim();
        if (sinItem !== '') acum = { linea: l, partes: [sinItem] };
        continue;
      }
      if (acum === null) acum = { linea: l, partes: [limpia] };
      else acum.partes.push(limpia);
    }
    cerrarEntrada();
    seccionReferencias = { titulo: encRef.texto, linea: encRef.linea, entradas, conSangriaFrancesa: conHang };
  } else if (mTheBib) {
    const linea = lineaEn(sinComentarios, cuerpoOffset + mTheBib.index);
    const titulo = tituloRefRenombrado ?? 'Referencias';
    seccionReferencias = { titulo, linea, entradas: [], conSangriaFrancesa: true };
  } else if (mPrintBib) {
    const linea = lineaEn(sinComentarios, cuerpoOffset + mPrintBib.index);
    const opts = mPrintBib[1] ?? '';
    const t = /title\s*=\s*(?:\{([^}]+)\}|([^,\]]+))/u.exec(opts);
    const titulo = (t ? (t[1] ?? t[2] ?? '') : tituloRefRenombrado ?? 'Referencias').trim();
    seccionReferencias = { titulo, linea, entradas: [], conSangriaFrancesa: true };
  }

  return {
    formato: 'tex',
    clase,
    tamanoClasePt,
    margenes,
    interlineado,
    sangria,
    alineacion,
    fuente: fuenteTex,
    secnumdepth,
    paquetes,
    encabezados,
    seccionReferencias,
    tablas,
    figuras,
    prosa: `${lineasProsa.join('\n')}\n`,
  };
}
