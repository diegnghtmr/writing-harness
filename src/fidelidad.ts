// La fidelidad de una reescritura contra su original (`--contra <original>`).
//
// Humanizar reescribe un texto de arriba abajo, y esa es la operación donde una
// cifra se corrompe sin que nadie lo vea. Las demás reglas miran un texto; esta
// mira dos. Extrae del original lo que no admite paráfrasis (cifras, fechas,
// cantidades con su unidad, nombres propios y citas) y exige que la reescritura
// lo traiga idéntico y no traiga nada de esos tipos que el original no tenga.
//
// Es extracción por patrones sobre el texto, en CPU: sin embeddings, sin modelo
// y sin GPU. Eso fija su límite y lo dice en cada categoría: un patrón no
// entiende lo que lee. Cada decisión del patrón que puede dar un falso
// positivo o uno negativo está comentada donde se toma, porque esa es la
// información que no se recupera leyendo el código.
//
// Lo que NO hace: no cuenta apariciones (un dato que estaba dos veces y ahora
// está una no se señala; el que cambia de valor sí), no juzga si el cambio
// «mejora» el texto y no ve un dato escrito con otras palabras. «1.200» y
// «mil doscientos» son dos formas y se señalan: la skill pide conservar la
// forma, y una conversión de formato es una decisión del autor, no del
// reescritor.

import type { Finding } from './check.ts';
import type { Calibracion, Severity } from './rules.ts';
import { enNfc, lineAt, positionAt, splitParagraphs } from './text.ts';

/**
 * Una regla que compara dos textos.
 *
 * No es una `Rule` de `rules.ts`: aquellas miran un texto y reclaman un ítem de
 * checklist; esta necesita el original y vive de la opción `--contra`. Su
 * severidad la vigila `evals/severidad.ts` igual que la de las demás.
 */
export type ReglaComparativa = {
  id: string;
  severity: Severity;
  calibracion?: Calibracion;
  /** Sección de la skill que enuncia lo que la regla hace cumplir. */
  source: string;
};

export const REGLAS_COMPARATIVAS: Record<string, ReglaComparativa> = {
  // C30. Un cambio, una pérdida o una invención de estos datos es pérdida de
  // datos: una de las cuatro faltas objetivas que bloquean (D2).
  'fidelidad-de-datos': {
    id: 'fidelidad-de-datos',
    severity: 'error',
    source: 'humanizar-espanol, sección 6',
  },
  // D12 conserva el número de párrafos. La propuesta no le da severidad, así que
  // avisa como provisional: fundir dos párrafos puede ser un arreglo legítimo.
  'parrafos-conservados': {
    id: 'parrafos-conservados',
    severity: 'warning',
    calibracion: 'provisional',
    source: 'humanizar-espanol, sección 6',
  },
};

/** Lo que se extrae de un texto, tal como está escrito (con los espacios colapsados). */
export type Extraccion = {
  numeros: string[];
  fechas: string[];
  unidades: string[];
  nombres: string[];
  citas: string[];
};

export type Extractor = (texto: string) => Extraccion;

const ESP = '[ \\u00a0\\u202f]';
const NO_LETRA = '(?<![\\p{L}\\p{N}])';
const NO_SIGUE = '(?![\\p{L}\\p{N}])';

/** Un marcador que rompe los nombres: lo que ya se extrajo no se vuelve a leer. */
const HUECO = '\u0001';

/**
 * Cifra: dígitos con su separador de miles o decimal (`1.200`, `35,5`, `1 200`
 * con espacio duro). El espacio común NO junta miles: «en 2024 300 personas»
 * se leería como una sola cifra. Una cifra pegada a una letra («3D», «H2O»,
 * «COVID19») es una sigla, no una cantidad, y no se extrae.
 */
const NUM = '(?:\\d{1,3}(?:[\\u00a0\\u202f]\\d{3})+|\\d+)(?:[.,]\\d+)*';

const MES = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre';

/**
 * Fecha: día y mes (con año o sin él), mes y año, ISO, numérica con barra,
 * guion o punto, y siglo en romanos. Un año suelto («en 2024») NO es fecha:
 * es una cifra. Los meses van en minúscula, como pide la Ortografía; «Marzo»
 * con mayúscula es un nombre propio o un error, y no se lee como fecha.
 */
const FECHAS = [
  `${NO_LETRA}\\d{1,2}(?:\\.º|º|°)?${ESP}+de${ESP}+(?:${MES})(?:${ESP}+(?:de|del)${ESP}+\\d{4})?${NO_SIGUE}`,
  `(?<![\\p{L}])(?:${MES})${ESP}+(?:de|del)${ESP}+\\d{4}${NO_SIGUE}`,
  `${NO_LETRA}\\d{4}-\\d{2}-\\d{2}${NO_SIGUE}`,
  `${NO_LETRA}\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}${NO_SIGUE}`,
  `${NO_LETRA}\\d{1,2}\\.\\d{1,2}\\.\\d{4}${NO_SIGUE}`,
  `(?<![\\p{L}])siglos?${ESP}+[IVXLCDM]+${NO_SIGUE}`,
].map((p) => new RegExp(p, 'gu'));

/**
 * Unidad: lista cerrada. Símbolos del SI y de uso común, monedas, y palabras de
 * medida que acompañan a una cifra. Se dejó fuera cualquier símbolo de una sola
 * letra que sea también palabra o letra de uso común (A, B, V, W): «5 A la
 * derecha» no es una corriente.
 */
const UNIDAD =
  '%|‰|°C|°F|°|km/h|m/s|km²|m²|km|cm|mm|kg|mg|ml|Hz|kHz|MHz|GHz|KB|MB|GB|TB|kW|USD|EUR|COP|MXN|€|m|g|t|l|h|s|' +
  'por ciento|euros?|dólar(?:es)?|pesos|metros?|kilómetros?|kilogramos?|gramos?|litros?|toneladas?|horas?|' +
  'minutos?|segundos?|días?|semanas?|meses|años?|siglos?|millones|millón|billones|mil|personas|habitantes|puntos|veces';

/** Cantidad con unidad: la cifra con la unidad pegada o a un espacio. */
const CANTIDADES = [
  new RegExp(`${NO_LETRA}(?:US\\$|[$€£])${ESP}?${NUM}${NO_SIGUE}`, 'gu'),
  new RegExp(`${NO_LETRA}${NUM}${ESP}?(?:${UNIDAD})${NO_SIGUE}`, 'gu'),
];

const NUMEROS = new RegExp(`${NO_LETRA}${NUM}${NO_SIGUE}`, 'gu');

/**
 * Cardinales escritos con letra, de «dos» en adelante. «un», «una» y «uno» se
 * dejan fuera: son artículo y pronombre con más frecuencia que número, y
 * señalarlos daría falsos positivos en cualquier reescritura. «cero» entra.
 */
const CARDINALES = [
  'cero|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciséis|diecisiete|dieciocho|diecinueve',
  'veinte|veintiuno|veintiuna|veintidós|veintitrés|veinticuatro|veinticinco|veintiséis|veintisiete|veintiocho|veintinueve',
  'treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento',
  'doscientos|doscientas|trescientos|trescientas|cuatrocientos|cuatrocientas|quinientos|quinientas|seiscientos|seiscientas|setecientos|setecientas|ochocientos|ochocientas|novecientos|novecientas',
  'mil|millón|millones',
].join('|');
const NUMEROS_EN_LETRA = new RegExp(`(?<![\\p{L}])(?:${CARDINALES})(?![\\p{L}])`, 'giu');

/**
 * Cita: lo que va entre comillas latinas, inglesas o rectas. Se compara el
 * contenido y no el signo: la jerarquía de comillas es decisión de la base, y
 * pasar «x» a “x” no cambia lo citado. Se ignora el punto o la coma final
 * dentro de las comillas, que la norma española deja fuera. Las comillas
 * simples no se leen: el apóstrofo las vuelve ambiguas. Una comilla recta sin
 * pareja en su línea no se extrae.
 */
const CITAS = [/«([^»]*)»/gu, /“([^”]*)”/gu, /"([^"\n]*)"/gu];

/** La primera palabra de una oración empieza en mayúscula por posición, no por ser nombre. */
const FUNCIONALES = new Set(
  (
    'el la los las un una unos unas lo al del de en con por para sin sobre entre desde hasta hacia según durante ' +
    'mediante tras ante bajo contra y e o u ni pero sino aunque mientras cuando como si que no sí también además ' +
    'así entonces luego ahora hoy ayer mañana aquí allí allá este esta estos estas ese esa esos esas aquel aquella ' +
    'nuestro nuestra su sus mi tu cada todo todos toda todas otro otra otros otras algunos algunas muchos muchas ' +
    'pocos varios tanto más menos muy ya aún todavía incluso solo sólo quizá quizás tal cual quien quienes donde ' +
    'cuyo es son fue era hay ha han se me te le les nos os pues porque cuanto cuanta cuantos cuantas sea ser'
  ).split(' '),
);

/** Abreviaturas de tratamiento: el punto que las cierra no termina la oración. */
const TRATAMIENTOS = new Set(
  ['Dr', 'Dra', 'Sr', 'Sra', 'Srta', 'Prof', 'Profa', 'Ing', 'Lic', 'Arq', 'Gral', 'Cnel', 'Cap', 'Sto', 'Sta', 'Mons', 'Fr', 'Excmo', 'Ilmo'],
);

const PALABRA = "\\p{Lu}[\\p{L}'’-]*(?<![-'’])";
/**
 * Nombre propio: una racha de palabras en mayúscula seguidas, con solo espacio
 * entre ellas. Un conector en minúscula («de», «de la») CORTA la racha: «Banco
 * de la República» son dos nombres, «Banco» y «República». Se probó unirlos y
 * dio falsos positivos en cuanto el reescritor movía una coma («la empresa
 * Acme de Bogotá» contra «Acme, la empresa de Bogotá»), porque la racha
 * dependía de qué palabra caía al lado. Se pierde el orden de las piezas y se
 * gana no marcar una reescritura fiel.
 */
const NOMBRES = new RegExp(`${NO_LETRA}${PALABRA}(?:[ \\t\\u00a0]+${PALABRA})*`, 'gu');

const colapsa = (s: string) => s.replace(/[\s  ]+/gu, ' ').trim();

/** Sustituye cada coincidencia por huecos, para que no se lea otra vez ni una un nombre con otro. */
function recoge(t: string, re: RegExp): { texto: string; hallazgos: { i: number; m: RegExpExecArray }[] } {
  const hallazgos: { i: number; m: RegExpExecArray }[] = [];
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    if (m[0] === '') {
      re.lastIndex++;
      continue;
    }
    hallazgos.push({ i: m.index, m });
  }
  let texto = t;
  for (const { i, m: x } of hallazgos) texto = texto.slice(0, i) + HUECO.repeat(x[0].length) + texto.slice(i + x[0].length);
  return { texto, hallazgos };
}

/** ¿La palabra en `i` abre una oración? */
function abreOracion(t: string, i: number): boolean {
  let j = i - 1;
  let salto = false;
  // Se retrocede sobre espacios y signos de apertura juntos: en una lista o un
  // titular («- El Gobierno», «# La ley») el salto de línea queda detrás del
  // marcador, y mirarlo antes dejaba cada viñeta como si fuera mitad de oración.
  while (j >= 0 && /[ \t\u00a0\u202f\r\n¿¡([{\-–*#>•·|]/u.test(t[j] as string)) {
    if (t[j] === '\n') salto = true;
    j--;
  }
  if (salto || j < 0) return true;
  const c = t[j] as string;
  if (c === '.') {
    // «Dr. Pérez»: el punto de una abreviatura no cierra la oración.
    const antes = /(\p{L}+)$/u.exec(t.slice(Math.max(0, j - 8), j))?.[1] ?? '';
    return !TRATAMIENTOS.has(antes);
  }
  return /[!?…]/u.test(c);
}

export const extraer: Extractor = (original) => {
  const { text } = enNfc(original);
  const todo: Extraccion = { numeros: [], fechas: [], unidades: [], nombres: [], citas: [] };
  let t = text;

  // Cada categoría se lee sobre lo que las anteriores dejaron: lo citado no
  // cuenta como cifra ni como nombre, una fecha no se cuenta otra vez como cifra
  // y una cantidad no deja su número suelto.
  const citas: { i: number; v: string }[] = [];
  for (const re of CITAS) {
    const r = recoge(t, re);
    t = r.texto;
    for (const { i, m } of r.hallazgos) {
      const v = colapsa((m[1] as string).replace(/[«»“”"‘’]/gu, '')).replace(/[.,;]+$/u, '');
      if (v !== '') citas.push({ i, v });
    }
  }
  todo.citas = citas.sort((a, b) => a.i - b.i).map((c) => c.v);

  const paso = (res: RegExp[]): string[] => {
    const hallados: { i: number; v: string }[] = [];
    for (const re of res) {
      const r = recoge(t, re);
      t = r.texto;
      for (const { i, m } of r.hallazgos) hallados.push({ i, v: colapsa(m[0]) });
    }
    return hallados.sort((a, b) => a.i - b.i).map((h) => h.v);
  };

  todo.fechas = paso(FECHAS);
  todo.unidades = paso(CANTIDADES);
  todo.numeros = paso([NUMEROS, NUMEROS_EN_LETRA]);

  for (const { m, i } of recoge(t, NOMBRES).hallazgos) {
    let tokens = m[0].split(/[ \t ]+/u);
    if (abreOracion(t, i)) {
      const primera = tokens[0] as string;
      const sigla = /^\p{Lu}{2,}$/u.test(primera);
      if (!sigla) {
        const minuscula = primera.toLowerCase();
        // La primera palabra se descarta si es una palabra común: de la lista, o
        // si el mismo texto la trae también en minúscula. Un nombre solo, al
        // abrir oración, no se distingue de una palabra común y no se extrae:
        // se busca igual en el otro texto cuando aparece en otro sitio.
        const comun =
          FUNCIONALES.has(minuscula) || new RegExp(`(?<![\\p{L}])${minuscula}(?![\\p{L}])`, 'u').test(t);
        if (tokens.length === 1) continue;
        if (comun) tokens = tokens.slice(1);
      }
    }
    if (tokens.length > 0) todo.nombres.push(tokens.join(' '));
  }
  return todo;
};

/** La clave con la que se comparan dos datos de la misma categoría. */
const CLAVES: Record<keyof Extraccion, (s: string) => string> = {
  numeros: (s) => s.toLowerCase(),
  // «7 %» y «7%», «15 km» y «15km»: el espacio entre la cifra y la unidad no es un dato.
  fechas: (s) => s.replace(/\s+/gu, '').toLowerCase(),
  unidades: (s) => s.replace(/\s+/gu, ''),
  // Se comparan buscando el nombre en el otro texto, no con la lista del otro:
  // ver `buscaNombre`.
  nombres: (s) => s,
  citas: (s) => s,
};

const ETIQUETA: Record<keyof Extraccion, string> = {
  numeros: 'la cifra',
  fechas: 'la fecha',
  unidades: 'la cantidad con unidad',
  nombres: 'el nombre propio',
  citas: 'la cita',
};

const escapa = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

/** El patrón que encuentra `item` en un texto, con cualquier espacio entre sus palabras. */
const patronDe = (item: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${escapa(item).replace(/ /gu, '\\s+')}(?![\\p{L}\\p{N}])`, 'u');

const parrafos = (n: number) => `${n} ${n === 1 ? 'párrafo' : 'párrafos'}`;

/**
 * Compara la reescritura con el original y devuelve lo que no se conservó.
 *
 * `extractor` se puede cambiar para probar que cada categoría importa: el
 * canario de `evals/fidelidad.test.ts` lo relaja y comprueba que la
 * comparación deja de ver el cambio que debía ver.
 */
export function compararConOriginal(original: string, reescritura: string, extractor: Extractor = extraer): Finding[] {
  const o = enNfc(original).text;
  const r = enNfc(reescritura);
  const xo = extractor(o);
  const xr = extractor(r.text);
  const findings: Finding[] = [];
  const regla = REGLAS_COMPARATIVAS['fidelidad-de-datos'] as ReglaComparativa;
  const primera = r.fuente.split('\n').find((l) => l.trim() !== '')?.trim() ?? '';

  const donde = (item: string) => {
    const m = patronDe(item).exec(r.text);
    if (m === null) return { line: 1, column: 1, excerpt: primera };
    const enElOriginal = r.aOriginal(m.index);
    const { line, column } = positionAt(r.fuente, enElOriginal);
    return { line, column, excerpt: lineAt(r.fuente, enElOriginal).trim() };
  };

  for (const cat of Object.keys(CLAVES) as (keyof Extraccion)[]) {
    const clave = CLAVES[cat];
    const esta = (item: string, otros: string[], otroTexto: string) =>
      cat === 'nombres' ? patronDe(item).test(otroTexto) : otros.map(clave).includes(clave(item));
    const vistos = new Set<string>();
    for (const item of xo[cat]) {
      if (vistos.has(clave(item)) || esta(item, xr[cat], r.text)) continue;
      vistos.add(clave(item));
      findings.push({
        rule: regla.id,
        severity: regla.severity,
        line: 1,
        column: 1,
        excerpt: primera,
        message: `Falta en la reescritura ${ETIQUETA[cat]} «${item}» del original, o cambió.`,
        fix: `Devuelve ${ETIQUETA[cat]} «${item}» tal como está en el original.`,
        source: regla.source,
      });
    }
    const nuevos = new Set<string>();
    for (const item of xr[cat]) {
      if (nuevos.has(clave(item)) || esta(item, xo[cat], o)) continue;
      nuevos.add(clave(item));
      findings.push({
        rule: regla.id,
        severity: regla.severity,
        ...donde(item),
        message: `La reescritura trae ${ETIQUETA[cat]} «${item}» que el original no tiene.`,
        fix: `Quita ${ETIQUETA[cat]} «${item}» o devuelve el dato del original en su lugar.`,
        source: regla.source,
      });
    }
  }

  const pO = splitParagraphs(o).length;
  const pR = splitParagraphs(r.text).length;
  if (pO !== pR) {
    const p = REGLAS_COMPARATIVAS['parrafos-conservados'] as ReglaComparativa;
    findings.push({
      rule: p.id,
      severity: p.severity,
      line: 1,
      column: 1,
      excerpt: primera,
      message: `El original tiene ${parrafos(pO)} y la reescritura ${parrafos(pR)}. Cifra provisional (D12): fundir o partir un párrafo puede ser legítimo.`,
      fix: `Conserva los ${pO} párrafos del original, o confirma que el cambio es intencional.`,
      source: p.source,
    });
  }

  return findings.sort((a, b) => a.line - b.line || a.column - b.column);
}
