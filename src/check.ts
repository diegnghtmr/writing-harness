// El verificador. Toma un texto entregado y devuelve lo que incumple.

import { bloquesCercados, comprobarApa } from './apa.ts';
import { REGLAS_COMPARATIVAS } from './fidelidad.ts';
import {
  ANTI_SLOP,
  BASE_RULES,
  CAPA_IDS,
  CASA,
  PASADAS,
  PERFILES,
  TONES,
  allRules,
  type Dominio,
  type DocumentFrequencyRule,
  type Rule,
  type Severity,
  assertPerfiles,
  assertRules,
} from './rules.ts';
import { countWords, enNfc, lineAt, positionAt, splitParagraphs } from './text.ts';

export type Finding = {
  rule: string;
  severity: Severity;
  /** Solo presente cuando la regla fue rebajada de `error` a `warning` por `--permitir`. */
  permitida?: true;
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
  /**
   * Pasadas y perfiles opcionales, que solo corren si se piden. El perfil `apa`
   * es el único que levanta tramos de la base, y solo mientras corre.
   */
  pasadas?: readonly string[];
  /**
   * Prohibiciones de casa permitidas de forma explícita: siguen corriendo, pero
   * sus hallazgos bajan de `error` a `warning` y salen marcados como permitidos.
   * Solo se admiten las reglas declaradas en `CASA`.
   */
  permitir?: readonly string[];
};

/**
 * Valida y deduplica la lista de reglas pasadas a `--permitir`.
 *
 * Solo admite las prohibiciones de casa declaradas en `CASA`: el bloqueo es el
 * comportamiento por defecto (L46, L47) y ninguna falta objetiva, norma de la
 * RAE, señal anti-slop, regla de tono o regla de APA se puede omitir. Si algún
 * elemento de la lista es inválido, falla antes de medir nada.
 */
export function validarPermitidas(permitir: readonly string[] = []): string[] {
  const permitibles = Object.keys(CASA);
  const unicas = [...new Set(permitir)];
  if (unicas.length === 0) return [];

  const conocidas = new Map<string, Severity>();
  for (const r of allRules()) conocidas.set(r.id, r.severity);
  for (const r of Object.values(REGLAS_COMPARATIVAS)) conocidas.set(r.id, r.severity);

  for (const id of unicas) {
    if (id.trim() === '') {
      throw new Error(
        `--permitir no admite valores vacíos. Solo se pueden permitir las prohibiciones de casa: ${permitibles.join(', ')}.`,
      );
    }
    if (Object.hasOwn(CASA, id)) continue;
    const severidad = conocidas.get(id);
    if (severidad !== undefined) {
      const razon =
        severidad === 'error'
          ? 'es una falta objetiva o no es una prohibición de casa y no se puede omitir'
          : 'no es una prohibición de casa bloqueante y no se puede omitir';
      throw new Error(
        `no se puede permitir ${id}: ${razon}. Solo se pueden permitir las prohibiciones de casa: ${permitibles.join(', ')}.`,
      );
    }
    throw new Error(
      `regla desconocida en --permitir: ${id}. Solo se pueden permitir las prohibiciones de casa: ${permitibles.join(', ')}.`,
    );
  }
  return unicas;
}

/**
 * Las capas, compuestas en el orden en que mandan.
 *
 * La base corre siempre y no cede nada. Con ella corre siempre el anti-slop
 * (D4): sus reglas son avisos casi todas y nunca relevan nada. Encima va el
 * tono, si se pidió uno. Encima van las pasadas, si se pidió alguna, y una
 * pasada puede relevar al tono en lo que declare: cuando el usuario pide
 * humanizar de forma explícita, la pasada decide el ritmo y las reglas de ritmo
 * del tono se retiran.
 *
 * Esa precedencia estaba escrita en `camus-writing` §3.1 y no en el código,
 * así que humanizar un texto académico devolvía once errores de `oracion-maxima`
 * y el arreglo propuesto deshacía la humanización. Las tres combinaciones
 * posibles quedan cubiertas: sin pasada no cambia nada, con pasada y sin tono no
 * hay a quién relevar, y con tono y pasada gana la pasada en su dominio.
 *
 * El perfil de APA, si se pidió, va al final y es la única capa que toca la base:
 * suma sus reglas y copia las de la base que levanta con las exenciones puestas.
 * La base declarada no cambia, y sin pedir el perfil llega tal cual (D14).
 */
export function rulesFor(tone?: string, pasadas: readonly string[] = []): Rule[] {
  // Se quitan las repetidas acá y no solo en el CLI. Pedir dos veces la misma
  // pasada no la aplica dos veces, y sin esto sus reglas entraban duplicadas y
  // `assertRules` abortaba con «regla duplicada», un mensaje interno sobre un
  // error del que llama. El CLI se protegía solo a sí mismo.
  const pedidas = [...new Set(pasadas)];
  for (const id of pedidas) {
    if (!Object.hasOwn(PASADAS, id) && !Object.hasOwn(PERFILES, id)) {
      throw new Error(`pasada desconocida: ${id}. Disponibles: ${CAPA_IDS.join(', ')}`);
    }
  }
  const activas = pedidas.flatMap((id) => (Object.hasOwn(PASADAS, id) ? [PASADAS[id]!] : []));
  const perfiles = pedidas.flatMap((id) => (Object.hasOwn(PERFILES, id) ? [PERFILES[id]!] : []));
  assertPerfiles();

  const relevados = new Set<Dominio>(activas.flatMap((p) => p.anula));
  const registro = tone === undefined ? undefined : TONES[tone]?.registro;
  // Una regla con `registros` solo corre si el tono pedido declara uno de ellos.
  // Sin tono, no hay registro del que opinar.
  const exenciones = new Map<string, RegExp[]>();
  for (const e of perfiles.flatMap((p) => p.levanta)) exenciones.set(e.regla, [...(exenciones.get(e.regla) ?? []), e.tramos]);
  const out: Rule[] = BASE_RULES.filter(
    (r) => r.registros === undefined || (registro !== undefined && r.registros.includes(registro)),
  ).map((r) => {
    const tramos = exenciones.get(r.id);
    // Una copia: la base declarada nunca trae exenciones, y quien no pide el
    // perfil recibe la regla tal cual está.
    return tramos !== undefined && r.kind === 'forbidden-pattern' ? { ...r, exenciones: tramos } : r;
  });

  // Siempre, sin tono y sin pasada. Va antes del tono para que el orden de los
  // hallazgos empatados siga siendo el de las capas: base, anti-slop, tono.
  out.push(...ANTI_SLOP.rules);

  if (tone !== undefined) {
    const t = TONES[tone];
    if (t === undefined) {
      throw new Error(`tono desconocido: ${tone}. Disponibles: ${Object.keys(TONES).join(', ')}`);
    }
    out.push(...t.rules.filter((r) => r.gobierna === undefined || !relevados.has(r.gobierna)));
  }

  for (const pasada of activas) out.push(...pasada.rules);
  for (const perfil of perfiles) out.push(...perfil.rules);

  return out;
}

/**
 * Qué reglas de la base levantó un perfil pedido, y por qué lo hizo.
 *
 * Existe por lo mismo que `relevadas`: un tramo que se deja de medir sin decirlo
 * se parece a un texto que pasó porque nadie lo miró.
 */
export function levantadas(pasadas: readonly string[] = []): { regla: string; por: string; motivo: string }[] {
  return [...new Set(pasadas)].flatMap((id) =>
    (Object.hasOwn(PERFILES, id) ? PERFILES[id]!.levanta : []).map((e) => ({ regla: e.regla, por: id, motivo: e.motivo })),
  );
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

// Una línea suelta no es un párrafo breve si encabeza un bloque que la sigue:
// una sola línea de menos de 10 palabras sin puntuación terminal (el mismo piso
// de prosa que usa `paragraph-length-spread`), o una línea de metadatos
// «Palabras clave: ...», aunque cierre con punto. Los títulos con «?» no se
// eximen: la fuente de la regla no los define y «?» cierra oración en prosa.
const MIN_PALABRAS_PROSA = 10;
const LINEA_PALABRAS_CLAVE = /^palabras\s+clave\s*:/iu;
const CIERRE_DE_ORACION = /[.!?…]["»')\]]*$/u;

function esEncabezado(texto: string, palabras: number): boolean {
  if (texto.includes('\n')) return false;
  if (LINEA_PALABRAS_CLAVE.test(texto)) return true;
  return palabras < MIN_PALABRAS_PROSA && !CIERRE_DE_ORACION.test(texto);
}

export function check(original: string, options: CheckOptions = {}): Finding[] {
  const permitidas = new Set(validarPermitidas(options.permitir));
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
    if (rule.kind === 'apa-check') {
      for (const h of comprobarApa(rule.comprobacion, text, protegido)) {
        findings.push({
          rule: rule.id,
          severity: rule.severity,
          ...at(h.offset),
          message: h.detalle === undefined ? rule.message : `${rule.message} ${h.detalle}`,
          fix: rule.fix,
          source: rule.source,
        });
      }
    }
    if (rule.kind === 'forbidden-pattern') {
      // La regex es compartida y lleva flag g, así que su lastIndex es estado.
      // Se clona para que dos textos seguidos no se pisen.
      const re = new RegExp(rule.pattern.source, rule.pattern.flags);
      // Los tramos que un perfil pedido levanta de esta regla.
      const exentos: [number, number][] = (rule.exenciones ?? []).flatMap((e) =>
        [...text.matchAll(new RegExp(e.source, e.flags))].map((x) => [x.index as number, (x.index as number) + x[0].length] as [number, number]),
      );
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        // Las excepciones se comparan respetando mayúsculas, que es lo único
        // que separa la sigla «TI» del pronombre «ti».
        if (
          protegido(m.index) ||
          exentos.some(([a, b]) => m!.index >= a && m!.index < b) ||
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
    const parrafos = splitParagraphs(text);
    for (let i = 0; i < parrafos.length; i++) {
      const paragraph = parrafos[i]!;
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
      const encabezado = i < parrafos.length - 1 && esEncabezado(paragraph.text, palabras);
      for (const rule of paraRules) {
        const corto = rule.min !== undefined && palabras < rule.min && !encabezado;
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
  // pidió) no suman, y tampoco las que miden el documento entero: una estadística
  // global no tiene pasaje, y contarla en el párrafo 1 completaba racimos falsos.
  const racimos = rules.filter((r) => r.kind === 'signal-cluster');
  if (racimos.length > 0) {
    const parrafos = splitParagraphs(text);
    const inicios = parrafos.map((p) => at(p.offset).line);
    // Búsqueda binaria: el último párrafo que empieza en la línea o antes.
    const parrafoDe = (linea: number) => {
      let lo = 0;
      let hi = inicios.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if ((inicios[mid] as number) <= linea) lo = mid;
        else hi = mid - 1;
      }
      return lo;
    };
    const porId = new Map(rules.map((r) => [r.id, r]));
    const n = parrafos.length;
    // Se reparten los hallazgos por párrafo una sola vez, y de ahí salen todas
    // las ventanas de todos los racimos.
    const cubetas: Finding[][] = Array.from({ length: n }, () => []);
    if (n > 0) for (const f of findings) cubetas[parrafoDe(f.line)]!.push(f);

    for (const rule of racimos) {
      const cuenta = (f: Finding) =>
        rule.senales.includes(f.rule) && !CLASES_DE_DOCUMENTO.has(porId.get(f.rule)?.kind ?? '');
      const ancho = Math.min(rule.ventana, n);
      if (ancho === 0) continue;
      // Por párrafo: la primera aparición de cada señal que cuenta.
      const porParrafo = cubetas.map((c) => {
        const m = new Map<string, Finding>();
        for (const f of c.filter(cuenta)) {
          const antes = m.get(f.rule);
          if (antes === undefined || f.line < antes.line || (f.line === antes.line && f.column < antes.column)) {
            m.set(f.rule, f);
          }
        }
        return m;
      });
      const enVentana = new Map<string, number>();
      const mover = (m: Map<string, Finding>, d: 1 | -1) => {
        for (const id of m.keys()) {
          const k = (enVentana.get(id) ?? 0) + d;
          if (k === 0) enVentana.delete(id);
          else enVentana.set(id, k);
        }
      };
      let mejor: { desde: number; distintas: string[] } | undefined;
      for (let i = 0; i < n; i++) {
        mover(porParrafo[i]!, 1);
        if (i >= ancho) mover(porParrafo[i - ancho]!, -1);
        if (i < ancho - 1) continue;
        if (enVentana.size >= rule.reforzarEn && (mejor === undefined || enVentana.size > mejor.distintas.length)) {
          mejor = { desde: i - ancho + 1, distintas: [...enVentana.keys()].sort() };
        }
      }
      if (mejor === undefined) continue;
      const dentro = porParrafo.slice(mejor.desde, mejor.desde + ancho).flatMap((m) => [...m.values()]);
      const primera = dentro.reduce((x, y) => (y.line < x.line || (y.line === x.line && y.column < x.column) ? y : x));
      const bloquea = mejor.distintas.length >= rule.bloquearEn;
      const hasta = mejor.desde + ancho;
      const rango = ancho === 1 ? `el párrafo ${mejor.desde + 1}` : `los párrafos ${mejor.desde + 1} a ${hasta}`;
      findings.push({
        rule: rule.id,
        severity: bloquea ? 'error' : 'warning',
        line: primera.line,
        column: primera.column,
        excerpt: primera.excerpt,
        message:
          `${rule.message} En ${rango} coinciden ${mejor.distintas.length} señales distintas: ${mejor.distintas.join(', ')}. ` +
          (bloquea
            ? `Bloquea desde ${rule.bloquearEn}. `
            : `Aviso reforzado desde ${rule.reforzarEn}; bloquea desde ${rule.bloquearEn}. `) +
          `Umbral y ventana de ${rule.ventana} párrafos provisionales, sin calibrar con un corpus humano: una persona debe revisarlo antes de dar el texto por malo.`,
        fix: rule.fix,
        source: rule.source,
      });
    }
  }

  if (permitidas.size > 0) {
    for (let i = 0; i < findings.length; i++) {
      const f = findings[i]!;
      if (permitidas.has(f.rule) && f.severity === 'error') {
        findings[i] = { ...f, severity: 'warning', permitida: true };
      }
    }
  }

  return findings.sort((a, b) => a.line - b.line || a.column - b.column);
}

/**
 * Las clases de regla que miden el texto entero y no un lugar de él. Su hallazgo
 * cae en la línea 1 por convención, no porque el defecto esté ahí, así que no
 * pueden contar como señal de un pasaje.
 */
const CLASES_DE_DOCUMENTO: ReadonlySet<string> = new Set([
  'sentence-length-spread',
  'sentence-length-band',
  'sentence-length-mean',
  'pattern-ratio',
  'pattern-ratio-floor',
  'must-contain',
  'paragraph-length-spread',
  'paragraph-opening-ratio',
  'document-frequency',
]);

/**
 * El valor con la menor precisión que no lo confunda con su techo. Con un
 * decimal, 25,03 se leía «25,0», el techo, y el aviso parecía un falso positivo.
 */
function cifra(valor: number, techo: number | undefined, decimales: number): string {
  let d = decimales;
  let s = valor.toFixed(d);
  while (techo !== undefined && valor > techo && Number(s) <= techo && d < 6) s = valor.toFixed(++d);
  return s.replace('.', ',');
}

/** Lo que mide una frecuencia de documento: el valor que se compara con el techo y cómo se lee. */
type Medida = { valor: number; detalle: string };

/**
 * Mide una frecuencia de documento, o `undefined` si la muestra no alcanza el piso de cordura.
 * La comparten el verificador, que la contrasta con el techo, y `conteos`, que la
 * informa sola.
 */
function medirDocumento(
  rule: DocumentFrequencyRule,
  text: string,
  protegido: (i: number) => boolean,
): Medida | undefined {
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
    return { valor, detalle: `Hay ${n} ${que} en ${palabras} palabras, ${cifra(valor, rule.max, 1)} por cada mil` };
  }

  if (rule.medida === 'parrafos-con-conector') {
    // Todos los párrafos cuentan: ninguna fila de la investigación excluye el
    // primero ni los breves.
    const todos = splitParagraphs(text);
    if (todos.length < rule.minimo) return undefined;
    const abre = new RegExp(`^(?:${(rule.inventario as RegExp).source})\\s*,`, 'iu');
    const n = todos.filter((par) => abre.test(par.text)).length;
    const valor = n / todos.length;
    const pct = cifra(valor * 100, rule.max === undefined ? undefined : rule.max * 100, 0);
    return { valor, detalle: `${n} de ${todos.length} párrafos abren con conector y coma, ${pct} %` };
  }

  // dispersion-de-oracion
  const largos = splitParagraphs(text).flatMap((par) => par.sentences.map((o) => o.words));
  if (largos.length < rule.minimo) return undefined;
  const media = largos.reduce((a, b) => a + b, 0) / largos.length;
  const de = Math.sqrt(largos.reduce((a, b) => a + (b - media) ** 2, 0) / largos.length);
  const cv = media > 0 ? de / media : 0;
  return {
    valor: de,
    detalle: `Desviación típica ${cifra(de, undefined, 1)} y coeficiente de variación ${cifra(cv, undefined, 2)} sobre ${largos.length} oraciones`,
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
  const rangosBloque = bloquesCercados(text);
  const out: [number, number][] = [...rangosBloque];
  let bIdx = 0;
  const re = /(?:https?:\/\/|www\.)\S+|`[^`\n]+`/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const i = m.index;
    while (bIdx < rangosBloque.length && (rangosBloque[bIdx] as [number, number])[1] <= i) bIdx++;
    const b = rangosBloque[bIdx];
    if (b !== undefined && i >= b[0] && i < b[1]) continue;
    out.push([i, i + m[0].length]);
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
    const marca = f.permitida ? ' (permitida por --permitir)' : '';
    const head = `${path}:${f.line}:${f.column}  ${f.severity}  ${f.rule}${marca}  [${f.source}]`;
    return `${head}\n    ${f.message}\n    ${f.fix}\n    > ${f.excerpt}`;
  });
  const errors = findings.filter((f) => f.severity === 'error').length;
  const warnings = findings.length - errors;
  lines.push(`\n${errors} error(es), ${warnings} advertencia(s)`);
  return lines.join('\n');
}
