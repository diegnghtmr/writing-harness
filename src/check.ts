// El verificador. Toma un texto entregado y devuelve lo que incumple.

import {
  BASE_RULES,
  PASADAS,
  TONES,
  type Dominio,
  type DocumentFrequencyRule,
  type Rule,
  type Severity,
  assertRules,
} from './rules.ts';
import { countWords, enNfc, lineAt, positionAt, splitParagraphs } from './text.ts';

export type Finding = {
  rule: string;
  severity: Severity;
  line: number;
  column: number;
  /** La línea completa donde cae el hallazgo, para poder verlo sin abrir el archivo. */
  excerpt: string;
  message: string;
  fix: string;
  source: string;
};

export type CheckOptions = {
  /** Identificador del tono. Si se omite, solo corre la capa base. */
  tone?: string;
  /** Pasadas opcionales, que solo corren si se piden. */
  pasadas?: readonly string[];
};

/**
 * Las tres capas, compuestas en el orden en que mandan.
 *
 * La base corre siempre y no cede nada. Encima va el tono, si se pidió uno.
 * Encima van las pasadas, si se pidió alguna, y una pasada puede relevar al
 * tono en lo que declare: cuando el usuario pide humanizar de forma explícita,
 * la pasada decide el ritmo y las reglas de ritmo del tono se retiran.
 *
 * Esa precedencia estaba escrita en `camus-writing` §3.1 y no en el código,
 * así que humanizar un texto académico devolvía once errores de `oracion-maxima`
 * y el arreglo propuesto deshacía la humanización. Las tres combinaciones
 * posibles quedan cubiertas: sin pasada no cambia nada, con pasada y sin tono no
 * hay a quién relevar, y con tono y pasada gana la pasada en su dominio.
 */
export function rulesFor(tone?: string, pasadas: readonly string[] = []): Rule[] {
  // Se quitan las repetidas acá y no solo en el CLI. Pedir dos veces la misma
  // pasada no la aplica dos veces, y sin esto sus reglas entraban duplicadas y
  // `assertRules` abortaba con «regla duplicada», un mensaje interno sobre un
  // error del que llama. El CLI se protegía solo a sí mismo.
  const activas = [...new Set(pasadas)].map((id) => {
    const pasada = PASADAS[id];
    if (pasada === undefined) {
      throw new Error(`pasada desconocida: ${id}. Disponibles: ${Object.keys(PASADAS).join(', ')}`);
    }
    return pasada;
  });

  const relevados = new Set<Dominio>(activas.flatMap((p) => p.anula));
  const registro = tone === undefined ? undefined : TONES[tone]?.registro;
  // Una regla con `registros` solo corre si el tono pedido declara uno de ellos.
  // Sin tono, no hay registro del que opinar.
  const out = BASE_RULES.filter(
    (r) => r.registros === undefined || (registro !== undefined && r.registros.includes(registro)),
  );

  if (tone !== undefined) {
    const t = TONES[tone];
    if (t === undefined) {
      throw new Error(`tono desconocido: ${tone}. Disponibles: ${Object.keys(TONES).join(', ')}`);
    }
    out.push(...t.rules.filter((r) => r.gobierna === undefined || !relevados.has(r.gobierna)));
  }

  for (const pasada of activas) out.push(...pasada.rules);

  return out;
}

/**
 * Qué reglas del tono se retiraron por haber pedido una pasada, y cuál lo hizo.
 *
 * Existe para que la decisión se pueda ver desde fuera. Un texto al que se le
 * relajó el techo de oración sin decirlo se parece demasiado a un texto que
 * pasó porque nadie lo miró.
 */
export function relevadas(tone?: string, pasadas: readonly string[] = []): { regla: string; por: string }[] {
  if (tone === undefined) return [];
  const t = TONES[tone];
  if (t === undefined) return [];
  const out: { regla: string; por: string }[] = [];
  for (const id of pasadas) {
    const pasada = PASADAS[id];
    if (pasada === undefined) continue;
    for (const r of t.rules) {
      if (r.gobierna !== undefined && pasada.anula.includes(r.gobierna)) {
        out.push({ regla: r.id, por: pasada.id });
      }
    }
  }
  return out;
}

export function check(original: string, options: CheckOptions = {}): Finding[] {
  // Las listas de las reglas están en NFC. Un texto copiado de un PDF, o escrito
  // en macOS, puede traer la tilde como un carácter aparte (NFD), y entonces
  // «tú» o «querés» no coincidían con nada. Se mide la forma compuesta, y cada
  // posición se devuelve a la del texto que se pasó.
  const { text, fuente, aOriginal } = enNfc(original);
  const rules = rulesFor(options.tone, options.pasadas);
  assertRules(rules);

  const findings: Finding[] = [];
  const at = (offset: number) => {
    const enElOriginal = aOriginal(offset);
    const { line, column } = positionAt(fuente, enElOriginal);
    return { line, column, excerpt: lineAt(fuente, enElOriginal).trim() };
  };

  const protegidas = zonasProtegidas(text);
  const protegido = (i: number) => protegidas.some(([a, b]) => i >= a && i < b);


  // Dónde cae un cierre (D5): la primera oración del último párrafo, donde se
  // anuncia, y la última oración del texto, donde se cierra. Lo demás es mitad
  // de texto y la misma fórmula ahí es balance.
  const ultimoParrafo = splitParagraphs(text).at(-1);
  const zonasDeCierre = [ultimoParrafo?.sentences[0], ultimoParrafo?.sentences.at(-1)].flatMap((o) =>
    o === undefined ? [] : [[o.offset, o.offset + o.text.length] as const],
  );
  const enCierre = (i: number) => zonasDeCierre.some(([a, b]) => i >= a && i < b);

  for (const rule of rules) {
    if (rule.kind === 'forbidden-pattern') {
      // La regex es compartida y lleva flag g, así que su lastIndex es estado.
      // Se clona para que dos textos seguidos no se pisen.
      const re = new RegExp(rule.pattern.source, rule.pattern.flags);
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        // Las excepciones se comparan respetando mayúsculas, que es lo único
        // que separa la sigla «TI» del pronombre «ti».
        if (
          protegido(m.index) ||
          rule.excepciones?.includes(m[0]) ||
          (rule.posicion === 'cierre' && !enCierre(m.index))
        ) {
          if (m[0] === '') re.lastIndex++;
          continue;
        }
        findings.push({
          rule: rule.id,
          severity: rule.severity,
          ...at(m.index),
          message: rule.message,
          fix: rule.fix,
          source: rule.source,
        });
        if (m[0] === '') re.lastIndex++;
      }
    }
  }

  const lengthRules = rules.filter((r) => r.kind === 'sentence-length');
  const densityRules = rules.filter((r) => r.kind === 'pattern-density');
  const paraRules = rules.filter((r) => r.kind === 'paragraph-length');
  const runRules = rules.filter((r) => r.kind === 'short-sentence-run');
  const longRunRules = rules.filter((r) => r.kind === 'long-sentence-run');
  const startRules = rules.filter((r) => r.kind === 'sentence-start-run');
  const openingRules = rules.filter((r) => r.kind === 'paragraph-opening');

  const necesitaParrafos =
    lengthRules.length > 0 ||
    densityRules.length > 0 ||
    paraRules.length > 0 ||
    runRules.length > 0 ||
    longRunRules.length > 0 ||
    startRules.length > 0 ||
    openingRules.length > 0;

  if (necesitaParrafos) {
    // El conector con que abrió oraciones el párrafo anterior, por regla, para
    // la medición entre párrafos contiguos. Un párrafo sin ninguno la reinicia:
    // contiguo quiere decir sin nada en medio.
    const abiertosAntes = new Map<string, Set<string>>();
    for (const paragraph of splitParagraphs(text)) {
      for (const sentence of paragraph.sentences) {
        for (const rule of lengthRules) {
          if (sentence.words > rule.max) {
            findings.push({
              rule: rule.id,
              severity: rule.severity,
              ...at(sentence.offset),
              message: `${rule.message} Tiene ${sentence.words}.`,
              fix: rule.fix,
              source: rule.source,
            });
          }
        }
      }

      for (const rule of densityRules) {
        const re = new RegExp(rule.pattern.source, rule.pattern.flags);
        // Se cuentan términos distintos, no apariciones. Repetir una palabra
        // es otro problema, y no el que esta regla mide.
        const distintos = new Set(
          [...paragraph.text.matchAll(re)].map((m) => m[0].toLowerCase().replace(/\s+/gu, ' ')),
        );
        if (distintos.size > rule.maxDistinct) {
          findings.push({
            rule: rule.id,
            severity: rule.severity,
            ...at(paragraph.offset),
            message: `${rule.message} Hay ${distintos.size}: ${[...distintos].sort().join(', ')}.`,
            fix: rule.fix,
            source: rule.source,
          });
        }
      }

      const palabras = countWords(paragraph.text);
      for (const rule of paraRules) {
        const corto = rule.min !== undefined && palabras < rule.min;
        const largo = rule.max !== undefined && palabras > rule.max;
        if (corto || largo) {
          findings.push({
            rule: rule.id,
            severity: rule.severity,
            ...at(paragraph.offset),
            message: `${rule.message} Tiene ${palabras}.`,
            fix: rule.fix,
            source: rule.source,
          });
        }
      }

      // Las rachas no cruzan el corte de párrafo: un punto y aparte reinicia el
      // ritmo, y encadenar a través de él no es lo que describe el patrón.
      for (const rule of runRules) {
        let racha = 0;
        let inicio = paragraph.offset;
        for (const s of paragraph.sentences) {
          if (s.words <= rule.shortWords) {
            if (racha === 0) inicio = s.offset;
            racha++;
          } else {
            racha = 0;
          }
          if (racha === rule.maxRun + 1) {
            findings.push({
              rule: rule.id,
              severity: rule.severity,
              ...at(inicio),
              message: `${rule.message} Hay ${rule.maxRun + 1} de ${rule.shortWords} palabras o menos.`,
              fix: rule.fix,
              source: rule.source,
            });
          }
        }
      }

      // El reverso de la racha corta, y con el mismo criterio: no cruza el
      // corte de párrafo, porque un punto y aparte reinicia el ritmo.
      for (const rule of longRunRules) {
        let racha = 0;
        let inicio = paragraph.offset;
        for (const s of paragraph.sentences) {
          if (s.words >= rule.longWords) {
            if (racha === 0) inicio = s.offset;
            racha++;
          } else {
            racha = 0;
          }
          if (racha === rule.maxRun + 1) {
            findings.push({
              rule: rule.id,
              severity: rule.severity,
              ...at(inicio),
              message: `${rule.message} Hay ${rule.maxRun + 1} de ${rule.longWords} palabras o más.`,
              fix: rule.fix,
              source: rule.source,
            });
          }
        }
      }

      for (const rule of startRules) {
        let racha = 0;
        let inicio = paragraph.offset;
        const abiertos = new Map<string, number>();
        for (const s of paragraph.sentences) {
          const conector = rule.pattern.exec(s.text)?.[0]?.toLowerCase();
          if (conector !== undefined && !abiertos.has(conector)) abiertos.set(conector, s.offset);
          if (rule.pattern.test(s.text)) {
            if (racha === 0) inicio = s.offset;
            racha++;
          } else {
            racha = 0;
          }
          if (racha === rule.maxRun + 1) {
            findings.push({
              rule: rule.id,
              severity: rule.severity,
              ...at(inicio),
              message: rule.message,
              fix: rule.fix,
              source: rule.source,
            });
          }
        }
        if (rule.entreParrafos) {
          const antes = abiertosAntes.get(rule.id);
          for (const [conector, offset] of abiertos) {
            if (antes?.has(conector)) {
              findings.push({
                rule: rule.id,
                severity: rule.severity,
                ...at(offset),
                message: `${rule.message} «${conector}» abre oraciones en este párrafo y en el anterior.`,
                fix: rule.fix,
                source: rule.source,
              });
            }
          }
          abiertosAntes.set(rule.id, new Set(abiertos.keys()));
        }
      }

      const primera = paragraph.sentences[0];
      if (primera !== undefined) {
        for (const rule of openingRules) {
          if (primera.words <= rule.maxWords && rule.pattern.test(primera.text)) {
            const esLaPrimeraDelTexto = paragraph.offset === splitParagraphs(text)[0]?.offset;
            findings.push({
              rule: rule.id,
              severity: rule.severity,
              ...at(primera.offset),
              message: esLaPrimeraDelTexto
                ? `${rule.message} Y es la primera oración del texto, la más sensible de todas.`
                : rule.message,
              fix: rule.fix,
              source: rule.source,
            });
          }
        }
      }
    }
  }

  // Reglas que miran el texto entero, no un párrafo ni una oración.
  const todasLasOraciones = splitParagraphs(text).flatMap((p) => p.sentences);

  for (const rule of rules) {
    if (rule.kind === 'must-contain') {
      if (todasLasOraciones.length < rule.minSentences) continue;
      const re = new RegExp(rule.pattern.source, rule.pattern.flags);
      const distintos = new Set([...text.matchAll(re)].map((m) => m[0].toLowerCase()));
      if (distintos.size < rule.minDistinct) {
        findings.push({
          rule: rule.id,
          severity: rule.severity,
          ...at(0),
          message: `${rule.message} Se esperaban ${rule.minDistinct}, hay ${distintos.size}.`,
          fix: rule.fix,
          source: rule.source,
        });
      }
    }

    if (rule.kind === 'pattern-ratio') {
      if (todasLasOraciones.length < rule.minSentences) continue;
      const encajan = todasLasOraciones.filter((s) => rule.pattern.test(s.text));
      const fraccion = encajan.length / todasLasOraciones.length;
      if (fraccion > rule.max) {
        findings.push({
          rule: rule.id,
          severity: rule.severity,
          ...at(encajan[0]?.offset ?? 0),
          message: `${rule.message} ${encajan.length} de ${todasLasOraciones.length} oraciones, ${Math.round(fraccion * 100)} %.`,
          fix: rule.fix,
          source: rule.source,
        });
      }
    }

    if (rule.kind === 'sentence-length-band') {
      // Una proporción sobre pocas oraciones es ruido, y por eso el piso.
      if (todasLasOraciones.length < rule.minSentences) continue;
      const dentro = todasLasOraciones.filter(
        (s) => s.words >= rule.min && s.words <= rule.max,
      ).length;
      const share = dentro / todasLasOraciones.length;
      const pocas = rule.minShare !== undefined && share < rule.minShare;
      const muchas = rule.maxShare !== undefined && share > rule.maxShare;
      if (pocas || muchas) {
        const techo = rule.max === Number.POSITIVE_INFINITY ? 'en adelante' : `a ${rule.max}`;
        const umbral = (pocas ? rule.minShare : rule.maxShare) as number;
        // Redondear las dos por separado producía «33 % contra al menos 33 %»,
        // que se lee como un falso positivo aunque el hallazgo sea correcto: la
        // proporción real era 32,5. Cuando el redondeo las iguala, se muestran
        // con un decimal, que es la precisión mínima que las separa.
        const pct = (n: number, decimales: number) =>
          `${n.toFixed(decimales).replace('.', ',')} %`;
        const colisiona = Math.round(share * 100) === Math.round(umbral * 100);
        const decimales = colisiona ? 1 : 0;
        const declarado = pocas
          ? `al menos el ${pct(umbral * 100, decimales)}`
          : `como mucho el ${pct(umbral * 100, decimales)}`;
        findings.push({
          rule: rule.id,
          severity: rule.severity,
          ...at(0),
          message:
            `${rule.message} ${dentro} de ${todasLasOraciones.length} oraciones ` +
            `(${pct(share * 100, decimales)}) caen de ${rule.min} ${techo} palabras, ` +
            `y la skill declara ${declarado}.`,
          fix: rule.fix,
          source: rule.source,
        });
      }
    }

    if (rule.kind === 'sentence-length-mean') {
      if (todasLasOraciones.length < rule.minSentences) continue;
      const media =
        todasLasOraciones.reduce((a, s) => a + s.words, 0) / todasLasOraciones.length;
      if (media < rule.min || media > rule.max) {
        findings.push({
          rule: rule.id,
          severity: rule.severity,
          ...at(0),
          message: `${rule.message} La media es ${media.toFixed(1)} y la banda declarada va de ${rule.min} a ${rule.max}.`,
          fix: rule.fix,
          source: rule.source,
        });
      }
    }

    if (rule.kind === 'paragraph-opening-ratio') {
      // Mismo criterio de prosa que la dispersión: un párrafo de una línea es un
      // título o un pie, y ni abre declarando nada ni debe engordar el
      // denominador. El primer párrafo del texto queda fuera porque no tiene
      // anterior con el que relacionarse.
      const prosa = splitParagraphs(text).filter(
        (par) => par.sentences.reduce((n, o) => n + o.words, 0) >= 10,
      );
      const candidatos = prosa.slice(1);
      if (candidatos.length >= rule.minParagraphs) {
        const abren = candidatos.filter((par) => rule.pattern.test(par.text));
        const share = abren.length / candidatos.length;
        if (share < rule.minShare) {
          findings.push({
            rule: rule.id,
            severity: rule.severity,
            ...at(candidatos[0]?.offset ?? 0),
            message:
              `${rule.message} ${abren.length} de ${candidatos.length} párrafos, ` +
              `${Math.round(share * 100)} %, y el mínimo es ${Math.round(rule.minShare * 100)} %.`,
            fix: rule.fix,
            source: rule.source,
          });
        }
      }
    }

    if (rule.kind === 'pattern-ratio-floor') {
      if (todasLasOraciones.length < rule.minSentences) continue;
      const encajan = todasLasOraciones.filter((s) => rule.pattern.test(s.text));
      const share = encajan.length / todasLasOraciones.length;
      if (share < rule.minShare) {
        findings.push({
          rule: rule.id,
          severity: rule.severity,
          ...at(0),
          message:
            `${rule.message} ${encajan.length} de ${todasLasOraciones.length} oraciones, ` +
            `${Math.round(share * 100)} %, y el mínimo es ${Math.round(rule.minShare * 100)} %.`,
          fix: rule.fix,
          source: rule.source,
        });
      }
    }

    if (rule.kind === 'paragraph-length-spread') {
      // Se mide sobre los párrafos que son prosa. Un párrafo de una línea suelta
      // no es un párrafo corto del registro: es un título, una firma o un pie, y
      // contarlo inflaría la dispersión justo en los textos que no la tienen.
      const largos = splitParagraphs(text)
        .map((par) => par.sentences.reduce((n, o) => n + o.words, 0))
        .filter((n) => n >= 10);
      if (largos.length >= rule.minParagraphs) {
        const media = largos.reduce((a, b) => a + b, 0) / largos.length;
        const de = Math.sqrt(largos.reduce((a, b) => a + (b - media) ** 2, 0) / largos.length);
        const variacion = media > 0 ? de / media : 0;
        if (variacion < rule.minVariation) {
          findings.push({
            rule: rule.id,
            severity: rule.severity,
            ...at(0),
            message:
              `${rule.message} Varían un ${Math.round(variacion * 100)} %, y el mínimo es ` +
              `${Math.round(rule.minVariation * 100)} %: ${largos.length} párrafos entre ` +
              `${Math.min(...largos)} y ${Math.max(...largos)} palabras.`,
            fix: rule.fix,
            source: rule.source,
          });
        }
      }
    }

    if (rule.kind === 'sentence-length-spread') {
      if (todasLasOraciones.length < rule.minSentences) continue;
      const breves = todasLasOraciones.filter((s) => s.words <= rule.shortWords).length;
      const largas = todasLasOraciones.filter((s) => s.words >= rule.longWords).length;
      if (breves === 0 || largas === 0) {
        findings.push({
          rule: rule.id,
          severity: rule.severity,
          ...at(0),
          message: `${rule.message} ${breves} de ${rule.shortWords} palabras o menos, ${largas} de ${rule.longWords} o más.`,
          fix: rule.fix,
          source: rule.source,
        });
      }
    }

    if (rule.kind === 'document-frequency' && rule.max !== undefined) {
      const m = medirDocumento(rule, text, protegido);
      if (m !== undefined && m.valor > rule.max) {
        findings.push({
          rule: rule.id,
          severity: rule.severity,
          ...at(0),
          message: `${rule.message} ${m.detalle}.`,
          fix: rule.fix,
          source: rule.source,
        });
      }
    }

    if (rule.kind === 'quote-level') {
      for (const offset of comillasDePrimerNivel(text, protegido)) {
        findings.push({
          rule: rule.id,
          severity: rule.severity,
          ...at(offset),
          message: rule.message,
          fix: rule.fix,
          source: rule.source,
        });
      }
    }
  }

  // El racimo se decide al final, porque agrega los hallazgos de las demás. El
  // pasaje es una ventana deslizante de `ventana` párrafos (D3): tres señales
  // lejanas no se combinan. Las señales que no corren (una pasada que no se
  // pidió) no suman.
  const racimos = rules.filter((r) => r.kind === 'signal-cluster');
  if (racimos.length > 0) {
    const parrafos = splitParagraphs(text);
    const inicios = parrafos.map((p) => at(p.offset).line);
    const parrafoDe = (linea: number) => {
      let k = 0;
      for (let i = 0; i < inicios.length; i++) if ((inicios[i] as number) <= linea) k = i;
      return k;
    };
    for (const rule of racimos) {
      const dichas = findings
        .filter((f) => rule.senales.includes(f.rule))
        .map((f) => ({ f, par: parrafoDe(f.line) }));
      if (dichas.length === 0) continue;
      const n = Math.max(parrafos.length, 1);
      const ancho = Math.min(rule.ventana, n);
      let mejor: { desde: number; distintas: string[]; primera: Finding } | undefined;
      for (let desde = 0; desde + ancho <= n; desde++) {
        const dentro = dichas.filter((d) => d.par >= desde && d.par < desde + ancho);
        const distintas = [...new Set(dentro.map((d) => d.f.rule))].sort();
        if (distintas.length < rule.reforzarEn) continue;
        if (mejor === undefined || distintas.length > mejor.distintas.length) {
          const primera = dentro
            .map((d) => d.f)
            .reduce((x, y) => (y.line < x.line || (y.line === x.line && y.column < x.column) ? y : x));
          mejor = { desde, distintas, primera };
        }
      }
      if (mejor === undefined) continue;
      const bloquea = mejor.distintas.length >= rule.bloquearEn;
      const hasta = mejor.desde + ancho;
      const rango = ancho === 1 ? `párrafo ${mejor.desde + 1}` : `párrafos ${mejor.desde + 1} a ${hasta}`;
      findings.push({
        rule: rule.id,
        severity: bloquea ? 'error' : 'warning',
        line: mejor.primera.line,
        column: mejor.primera.column,
        excerpt: mejor.primera.excerpt,
        message:
          `${rule.message} En los ${rango} coinciden ${mejor.distintas.length} señales distintas: ${mejor.distintas.join(', ')}. ` +
          (bloquea
            ? `Bloquea desde ${rule.bloquearEn}. `
            : `Aviso reforzado desde ${rule.reforzarEn}; bloquea desde ${rule.bloquearEn}. `) +
          `Umbral y ventana de ${rule.ventana} párrafos provisionales, sin calibrar con un corpus humano: una persona debe revisarlo antes de dar el texto por malo.`,
        fix: rule.fix,
        source: rule.source,
      });
    }
  }

  return findings.sort((a, b) => a.line - b.line || a.column - b.column);
}

/** Lo que mide una frecuencia de documento: el valor que se compara con el techo y cómo se lee. */
type Medida = { valor: number; detalle: string };

/**
 * Mide una frecuencia de documento, o `undefined` si la muestra no alcanza el piso.
 * La comparten el verificador, que la contrasta con el techo, y `conteos`, que la
 * informa sola.
 */
function medirDocumento(
  rule: DocumentFrequencyRule,
  text: string,
  protegido: (i: number) => boolean,
): Medida | undefined {
  const coma = (n: number, d = 1) => n.toFixed(d).replace('.', ',');
  const palabras = countWords(text);

  if (rule.medida === 'dos-puntos' || rule.medida === 'conectores') {
    if (palabras < rule.minimo) return undefined;
    // Los dos puntos van seguidos de espacio, fin de línea o el cierre de una
    // negrita: «10:30» y «https:» no son rótulos ni anunciadores.
    const re =
      rule.medida === 'dos-puntos'
        ? /:(?=\s|\*\*|$)/gmu
        : new RegExp((rule.inventario as RegExp).source, (rule.inventario as RegExp).flags);
    const n = [...text.matchAll(re)].filter((m) => !protegido(m.index)).length;
    const valor = (n * 1000) / palabras;
    const que = rule.medida === 'dos-puntos' ? 'dos puntos' : 'conectores';
    return { valor, detalle: `Hay ${n} ${que} en ${palabras} palabras, ${coma(valor)} por cada mil` };
  }

  if (rule.medida === 'parrafos-con-conector') {
    // Mismo criterio de prosa que la dispersión de párrafo: una línea suelta es un
    // título o un pie. El primer párrafo no tiene anterior con el que enlazar.
    const prosa = splitParagraphs(text).filter((par) => par.sentences.reduce((n, o) => n + o.words, 0) >= 10);
    const candidatos = prosa.slice(1);
    if (candidatos.length < rule.minimo) return undefined;
    const abre = new RegExp(`^(?:${(rule.inventario as RegExp).source})\\s*,`, 'iu');
    const n = candidatos.filter((par) => abre.test(par.text)).length;
    const valor = n / candidatos.length;
    return {
      valor,
      detalle: `${n} de ${candidatos.length} párrafos abren con conector y coma, ${Math.round(valor * 100)} %`,
    };
  }

  // dispersion-de-oracion
  const largos = splitParagraphs(text).flatMap((par) => par.sentences.map((o) => o.words));
  if (largos.length < rule.minimo) return undefined;
  const media = largos.reduce((a, b) => a + b, 0) / largos.length;
  const de = Math.sqrt(largos.reduce((a, b) => a + (b - media) ** 2, 0) / largos.length);
  const cv = media > 0 ? de / media : 0;
  return {
    valor: de,
    detalle: `Desviación típica ${coma(de)} y coeficiente de variación ${coma(cv, 2)} sobre ${largos.length} oraciones`,
  };
}

/**
 * Los recuentos de documento que informan sin juzgar.
 *
 * Existe porque la investigación dice «calibrar» sin dar cifra para los dos
 * puntos y la dispersión de oración, y una cifra inventada no puede ni avisar.
 * Se imprime con `--conteos` y no produce ningún hallazgo ni cambia el código de
 * salida.
 */
export function conteos(original: string): { regla: string; texto: string }[] {
  const { text } = enNfc(original);
  const protegidas = zonasProtegidas(text);
  const protegido = (i: number) => protegidas.some(([a, b]) => i >= a && i < b);
  return BASE_RULES.flatMap((r) => {
    if (r.kind !== 'document-frequency' || r.max !== undefined) return [];
    const m = medirDocumento(r, text, protegido);
    return [{ regla: r.id, texto: m === undefined ? 'muestra insuficiente' : m.detalle }];
  });
}

/**
 * Tramos del texto que no se lintean como prosa española.
 *
 * Una URL lleva `?` en su cadena de consulta, `#` en su fragmento y puntos
 * decimales en cualquier parte, así que dispara los signos de apertura, los
 * hashtags y las convenciones de número sin que nada de eso sea prosa. Un
 * fragmento de código entre acentos graves tiene el mismo problema.
 *
 * Lo encontró un agente al escribir una sección de fuentes: todas sus URLs de
 * video quedaban marcadas por el `?v=`.
 *
 * El bloque de código cercado entró después, por el mismo motivo: un comando
 * citado en un bloque disparaba las comillas y las convenciones de número, y la
 * expresión de una sola línea no lo alcanzaba porque el contenido del bloque no
 * lleva acentos graves propios. El bloque termina en la primera cerca de cierre
 * y no en la última, para no tragarse la prosa que queda entre dos bloques, y
 * una cerca sin cerrar no protege nada: tomarla hasta el final del texto dejaría
 * sin medir el resto del documento por un descuido de quien lo escribió.
 */
function zonasProtegidas(text: string): [number, number][] {
  const out: [number, number][] = [];
  const re = /^ {0,3}(`{3,}|~{3,})[^`\n]*\n[\s\S]*?^ {0,3}\1[ \t]*$|(?:https?:\/\/|www\.)\S+|`[^`\n]+`/gmu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    out.push([m.index, m.index + m[0].length]);
  }
  return out;
}

/**
 * Desplazamientos de las comillas inglesas usadas en primer nivel.
 *
 * Recorre el texto llevando la cuenta de las angulares abiertas. Dentro de unas
 * angulares, las inglesas son el segundo nivel y son correctas. Fuera, no. Esa
 * diferencia no la expresa ninguna regex, y por eso este escaneo existe.
 *
 * Las zonas protegidas se saltan enteras, angulares incluidas, igual que en las
 * reglas de patrón. Este escaneo no las consultaba, y un documento que citaba
 * un comando entre acentos graves salía con error por las comillas del comando.
 * Se saltan durante el recorrido y no al filtrar el resultado, porque una
 * comilla suelta dentro del código se emparejaría con la primera de la prosa y
 * dejaría sin marcar el par que viene detrás.
 */
function comillasDePrimerNivel(text: string, protegido: (i: number) => boolean): number[] {
  const out: number[] = [];
  let dentro = 0;
  let abierta = -1;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    // La zona se consulta solo para los signos que cuentan. Consultarla por cada
    // carácter recorrería la lista de zonas una vez por letra del texto.
    const esSigno = c === '«' || c === '»' || c === '"' || c === '“' || c === '”';
    if (!esSigno || protegido(i)) continue;
    if (c === '«') dentro++;
    else if (c === '»') dentro = Math.max(0, dentro - 1);
    else if (c === '"' || c === '“' || c === '”') {
      if (dentro > 0) continue;
      // Se marca el par, no cada comilla suelta, para no duplicar el hallazgo.
      if (abierta === -1) abierta = i;
      else {
        out.push(abierta);
        abierta = -1;
      }
    }
  }
  return out;
}

export function format(findings: Finding[], path: string): string {
  if (findings.length === 0) return `${path}: sin hallazgos`;
  const lines = findings.map((f) => {
    const head = `${path}:${f.line}:${f.column}  ${f.severity}  ${f.rule}  [${f.source}]`;
    return `${head}\n    ${f.message}\n    ${f.fix}\n    > ${f.excerpt}`;
  });
  const errors = findings.filter((f) => f.severity === 'error').length;
  const warnings = findings.length - errors;
  lines.push(`\n${errors} error(es), ${warnings} advertencia(s)`);
  return lines.join('\n');
}
