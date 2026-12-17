// CLI del verificador.
//
//   node src/cli.ts <archivo...> [--tono <id>] [--categoria <id>] [--pasada humanizar]
//   node src/cli.ts <reescritura> --contra <original> [--pasada humanizar]
//   cat texto.txt | node src/cli.ts --tono comunicacion-formal-impersonal
//   node src/cli.ts --enrutar proposito=comunicar-formal,comunidadAfectada=si
//
// Sale con 1 si hay errores, para poder encadenarlo en un hook o en CI. Sale
// con 2 si no pudo usar la entrada: una opción mal escrita, un archivo que no
// existe o uno que no está en UTF-8, y lo mismo vale para el original de
// `--contra`. En todos esos casos no mide nada.
//
// `--enrutar` es la excepción: no mide nada y no lee ningún archivo. Responde
// qué categoría y tono corresponden a una petición y por qué (o «fuera de
// catálogo» si ninguna categoría la reclama). Está acá porque el enrutamiento
// tiene que poder consultarse desde fuera, igual que todo lo demás: si hiciera
// falta que una skill lo invocara, la respuesta no sería darle la invocación.

import { readFileSync } from 'node:fs';
import {
  CATEGORIAS,
  CATEGORIA_IDS,
  PROPOSITOS,
  type CategoriaId,
  type Proposito,
} from './categorias.ts';
import { check, conteos, format, levantadas, relevadas, validarPermitidas, type Finding } from './check.ts';
import { esDocumentoApa, verificarDocumentoApa, type FormatoDocumentoApa } from './documento.ts';
import { compararConOriginal } from './fidelidad.ts';
import {
  RASGOS,
  type RasgoId,
  type Rasgos,
  RUTAS,
  VALORES_RASGO,
  type ValorRasgo,
  formatearCon,
  rutasQueLeen,
  sugerirTono,
} from './enrutamiento.ts';
import { CAPAS_PEDIBLES, CAPA_IDS, CASA, PASADAS, REGISTROS, TONES, TONE_IDS, type Registro } from './rules.ts';
// El nombre de la skill es identidad de la skill, no una ruta: importar esta
// constante no lee ninguna skill, porque `skills.ts` no tiene efectos
// secundarios al importarse.
import { ENTRADA } from './skills.ts';

/**
 * Cada rasgo con los pasos que lo leen y el motivo que da cada uno.
 *
 * Sale entero de `RUTAS`. Quien enrutaba elegía los rasgos por el nombre, y un
 * nombre como `academico` describía el ámbito del pedido y no la forma del
 * texto. Con el motivo delante, el rasgo se elige por lo que el paso pide.
 */
const SIGNIFICADOS = RASGOS.map((rasgo) =>
  [
    `  ${rasgo}`,
    ...rutasQueLeen(rasgo).map(
      (l) =>
        `    paso ${l.paso} (${l.categoria}), ${l.skill}${l.con.length > 0 ? `, con ${formatearCon(l.con)}` : ''}: ${l.cuando}.`,
    ),
  ].join('\n'),
).join('\n');

const SIGNIFICADOS_CATEGORIAS = CATEGORIA_IDS.map((id) => {
  const c = CATEGORIAS[id];
  return `  ${c.id} (${c.nombre}): ${c.descripcion} Propósito: ${c.propositos.join(', ')}. Tonos: ${c.tonos.join(', ')}.`;
}).join('\n');

/** Una capa que se pide por su identificador o por el nombre de su skill. */
type Capa = { skill: string };

/**
 * El identificador que corresponde a un valor de `--tono` o `--pasada`, o
 * `undefined` si no corresponde a ninguno.
 *
 * Vale también el nombre de la skill: `comunicacion-formal-impersonal-writing`
 * por `comunicacion-formal-impersonal`, `humanizar-espanol` por `humanizar`.
 * Un agente que acababa de cargar la skill pasó ese nombre y recibió «tono
 * desconocido», y una persona cometió el mismo error: el nombre que se acaba de
 * leer es el que se escribe.
 * Sale del campo `skill` de cada capa, así que un tono nuevo lo trae sin tocar
 * nada acá.
 */
function identificador(valor: string, capas: Record<string, Capa>): string | undefined {
  if (Object.hasOwn(capas, valor)) return valor;
  return Object.entries(capas).find(([, capa]) => capa.skill === valor)?.[0];
}

/** La primera capa de la lista, para que el ejemplo salga del dato y no quede escrito a mano. */
function ejemplo(capas: Record<string, Capa>): { id: string; skill: string } {
  const [id, capa] = Object.entries(capas)[0] ?? ['', { skill: '' }];
  return { id, skill: capa.skill };
}

/** El error de un valor que no es ni un identificador ni el nombre de una skill. */
function desconocido(que: string, valor: string, capas: Record<string, Capa>): Error {
  return new Error(
    `${que}: ${valor}. Disponibles: ${Object.keys(capas).join(', ')}. ` +
      `También vale el nombre de su skill, como ${ejemplo(capas).skill}.`,
  );
}

const TONO = ejemplo(TONES);
const PASADA = ejemplo(PASADAS);

const USAGE = `uso: node src/cli.ts <archivo...> [--tono <${TONE_IDS.join('|')}>]
                              [--categoria <${CATEGORIA_IDS.join('|')}>]
                              [--pasada <${CAPA_IDS.join('|')}>] [--conteos]
                              [--contra <original>]
                              [--permitir <regla,...>]
     node src/cli.ts --enrutar proposito=<valor>[,registro=<valor>][,<rasgo>=<si|no|desconocido>,...]

Sin --tono corren la capa base, que es la normativa, y el anti-slop, que son los
patrones de escritura automática y casi todos salen como aviso. Las dos rigen
siempre y no se piden.
Con --tono añade las reglas de ese tono: longitudes, persona, ritmo. La
categoría se deduce del tono elegido.
Con --categoria valida una de las seis categorías (${CATEGORIA_IDS.join(', ')}). Si se
combina con --tono, exige que el tono pertenezca a esa categoría; sin --tono,
mide con la base y el anti-slop.
Con --pasada añade las reglas de esa pasada, que no corre sola. Igual que la
skill, humanizar se pide de forma explícita o no interviene, y solo trae ritmo.
--conteos añade, tras cada texto, los recuentos de documento que informan sin
juzgar (dos puntos, dispersión de la longitud de oración). No produce hallazgos
ni cambia el código de salida.
--contra <original> compara la reescritura (el archivo, o la entrada estándar)
contra su texto original, y suma la regla fidelidad-de-datos, que bloquea.
Del original extrae por patrones, sin modelo ni GPU, estas categorías, y exige
que la reescritura las traiga idénticas y no traiga otras:
  cifras           dígitos con separador de miles o decimal (1.200, 35,5) y
                   cardinales escritos con letra, de «dos» en adelante; se
                   compara el valor: 1.200, 1200 y 1 200 son el mismo dato
  fechas           día y mes, mes y año, ISO, numérica y siglos en romanos
  unidades         cifra con una medida o moneda de una lista cerrada (7 %,
                   15 km, 20 USD); los sustantivos contables no cuentan
  nombres propios  palabras en mayúscula, siglas e identificadores como NSR-10;
                   sin mirar la mayúscula, y con las abreviaturas (Dr., EE. UU.)
                   iguales a su expansión
  citas            lo que va entre comillas latinas, inglesas o rectas, y quién
                   las dice cuando un nombre las precede en la oración
Cualquier cambio, pérdida o invención es un error y sale con 1. Una reescritura
fiel sale con 0. Un original que falta, no es UTF-8 o está vacío sale con 2, sin
medir nada. Con --contra solo se mide un texto. Además avisa, como parrafos-
conservados (provisional), si la reescritura tiene otro número de párrafos.
Sirve sola o junto a --pasada humanizar.
--pasada apa pide el perfil de APA, y solo así corre: trae las reglas de APA
(citas, et al., bloques de cita, referencias y DOI) y levanta de la base, solo
mientras corre, lo que APA exige romper: la semirraya en rangos numéricos sin
espacios (como pp. 10–20 o 2019–2020) y, de Markdown, los encabezados de nivel
y la cursiva de títulos, «et al.» y referencias (la cursiva decorativa en prosa
avisa y la negrita fuera de encabezados sigue bloqueando). Sin él, ninguna regla
de APA ni ninguna excepción actúa. Lo que levanta se dice al principio del
informe. No es una pasada de ritmo: no releva nada al tono.
Solo con --pasada apa, el verificador también lee documentos .docx y .tex:
extrae su prosa para correr las reglas de texto y suma avisos provisionales de
maquetación, encabezados, estructura de referencias y tablas y figuras. En .docx
las posiciones indican el número de párrafo (base 1); en .tex, la línea exacta
del archivo fuente. Sin --pasada apa, un .docx se rechaza con código 2 y un
.tex se mide como texto plano UTF-8.
--tono y --pasada aceptan también el nombre de su skill:
${TONO.skill} vale por ${TONO.id}, y ${PASADA.skill} vale por ${PASADA.id}.
--permitir <regla,...> rebaja a advertencia (sin dejar de correr ni de marcar)
una o más prohibiciones de casa, cuando el usuario lo autorizó de forma
explícita y es realmente necesario. Sin --permitir, las prohibiciones de casa
bloquean siempre. Se puede repetir y acepta listas separadas por comas. Solo
admite las cinco prohibiciones de casa:
${Object.keys(CASA).join(', ')}.
Ninguna falta objetiva, norma de la RAE, señal anti-slop, regla de tono o regla
de APA se puede omitir con --permitir. Lo permitido se declara al principio del
informe y en cada hallazgo.

Pedir una pasada puede relevar al tono en lo que esa pasada gobierna. humanizar
gobierna el ritmo, así que con --pasada humanizar las reglas de longitud del
tono se retiran y mandan las de la pasada. Ninguna pasada de ritmo levanta nada
de la base; solo --pasada apa levanta las prohibiciones de casa listadas arriba.
Cuando eso ocurre, se dice cuáles se retiraron o levantaron y por qué.

--enrutar no mide ningún texto: decide en dos pasos (primero categoría, después
tono dentro de ella) según ${ENTRADA}, con puntuación, desempate determinista y
margen. Nunca cae en un tono por defecto: si falta \`proposito\`, rechaza la
entrada con código 2 y lo pide; si ninguna categoría reclama el pedido,
devuelve «fuera de catálogo» para preguntar al usuario; si una categoría reclama
el pedido pero ningún tono dentro de ella coincide, conserva la categoría,
devuelve «tono por decidir» y lista los tonos de esa categoría para preguntar.
Repetir una misma clave con valores contradictorios sale con código 2.

Ejes obligatorios y opcionales de --enrutar:
  proposito (obligatorio): ${PROPOSITOS.join(', ')}
  registro (opcional): ${REGISTROS.join(', ')}, desconocido
  rasgos de forma (opcionales, valor por defecto si se omiten: desconocido;
  escribir el nombre sin «=valor» equivale a «=si»): si, no, desconocido

Categorías disponibles:
${SIGNIFICADOS_CATEGORIAS}

Cada rasgo de forma, con los pasos que lo leen y el motivo que da cada paso:
${SIGNIFICADOS}

Lee de la entrada estándar si no se pasa ningún archivo.`;

function parsearRasgosCli(lista: string): Rasgos {
  const tokens = lista
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const rasgos: Rasgos = {};
  const desconocidos: string[] = [];

  for (const token of tokens) {
    const eq = token.indexOf('=');
    const clave = (eq === -1 ? token : token.slice(0, eq)).trim();
    const valor = eq === -1 ? undefined : token.slice(eq + 1).trim();

    if (clave === 'proposito') {
      if (valor === undefined || valor === '') {
        throw new Error(`proposito necesita un valor (proposito=<valor>). Disponibles: ${PROPOSITOS.join(', ')}`);
      }
      if (!PROPOSITOS.includes(valor as Proposito)) {
        throw new Error(`propósito desconocido: ${valor}. Disponibles: ${PROPOSITOS.join(', ')}`);
      }
      if (rasgos.proposito !== undefined && rasgos.proposito !== valor) {
        throw new Error(`proposito repetido con valores contradictorios: ${rasgos.proposito} y ${valor}`);
      }
      rasgos.proposito = valor as Proposito;
      continue;
    }

    if (clave === 'registro') {
      if (valor === undefined || valor === '') {
        throw new Error(`registro necesita un valor (registro=<valor>). Disponibles: ${REGISTROS.join(', ')}, desconocido`);
      }
      if (valor !== 'desconocido' && !REGISTROS.includes(valor as Registro)) {
        throw new Error(`registro desconocido: ${valor}. Disponibles: ${REGISTROS.join(', ')}, desconocido`);
      }
      if (rasgos.registro !== undefined && rasgos.registro !== valor) {
        throw new Error(`registro repetido con valores contradictorios: ${rasgos.registro} y ${valor}`);
      }
      rasgos.registro = valor as Registro | 'desconocido';
      continue;
    }

    if (!RASGOS.includes(clave as RasgoId)) {
      desconocidos.push(clave);
      continue;
    }

    const v = valor === undefined ? 'si' : valor;
    if (!VALORES_RASGO.includes(v as ValorRasgo)) {
      throw new Error(`valor desconocido para ${clave}: ${v}. Disponibles: ${VALORES_RASGO.join(', ')}`);
    }
    const previo = rasgos[clave as RasgoId];
    if (previo !== undefined && previo !== v) {
      throw new Error(`${clave} repetido con valores contradictorios: ${previo} y ${v}`);
    }
    rasgos[clave as RasgoId] = v as ValorRasgo;
  }

  if (desconocidos.length > 0) {
    throw new Error(
      `rasgo desconocido: ${desconocidos.join(', ')}. Disponibles: proposito, registro, ${RASGOS.join(', ')}`,
    );
  }
  return rasgos;
}

function enrutar(lista: string): void {
  const rasgos = parsearRasgosCli(lista);
  const s = sugerirTono(rasgos);
  if (s.destino === 'fuera-de-catalogo') {
    console.log('fuera de catálogo');
    console.log(`  ${s.porque}`);
    console.log(
      `  Acción: pregunta al usuario qué categoría o tono quiere usar. Categorías disponibles: ${CATEGORIA_IDS.join(', ')}.`,
    );
    return;
  }

  if (s.destino === 'tono-por-decidir') {
    const cat = CATEGORIAS[s.categoria];
    const seg1 = s.paso1.segundo ? `${s.paso1.segundo.id} (${s.paso1.segundo.puntuacion})` : 'ninguna (0)';
    const tonos = s.tonosDeCategoria.map((t) => `${t} (${TONES[t]?.skill ?? `${t}-writing`})`).join(', ');
    console.log(`tono por decidir (categoría ${s.categoria})`);
    console.log(`  ${s.porque}`);
    console.log(
      `  Categoría: ${s.categoria} (${cat.nombre}), puntuación ${s.paso1.puntuacion}, segundo: ${seg1}, margen ${s.paso1.margen}.`,
    );
    console.log(`  Reclamado por: paso 1 (${s.paso1.reclamadoPor.join(', ')}).`);
    console.log(`  Tonos disponibles en ${s.categoria}: ${tonos}.`);
    console.log(`  Acción: pregunta al usuario qué tono de ${s.categoria} quiere usar.`);
    return;
  }

  const cat = CATEGORIAS[s.categoria];
  const seg1 = s.paso1.segundo ? `${s.paso1.segundo.id} (${s.paso1.segundo.puntuacion})` : 'ninguna (0)';
  const seg2 = s.paso2.segundo ? `${s.paso2.segundo.id} (${s.paso2.segundo.puntuacion})` : 'ninguno (0)';
  const posicion = RUTAS.findIndex((r) => r.tono === s.tono) + 1;

  console.log(s.skill);
  console.log(`  ${s.porque}`);
  console.log(
    `  Categoría: ${s.categoria} (${cat.nombre}), puntuación ${s.paso1.puntuacion}, segundo: ${seg1}, margen ${s.paso1.margen}.`,
  );
  console.log(
    `  Tono: ${s.tono} (${s.skill}), puntuación ${s.paso2.puntuacion}, segundo: ${seg2}, margen ${s.paso2.margen}.`,
  );
  console.log(
    `  Reclamado por: paso 1 (${s.paso1.reclamadoPor.join(', ')}); paso 2 (${s.paso2.reclamadoPor.join(', ')}).`,
  );
  console.log(`  Paso ${posicion} de ${RUTAS.length} de la lista de ${ENTRADA} (categoría ${s.categoria}).`);
}

function parse(argv: string[]): {
  files: string[];
  tone?: string;
  categoria?: CategoriaId;
  pasadas: string[];
  permitir: string[];
  contar: boolean;
  contra?: string;
} {
  // --enrutar no mide ningún texto, así que unirlo a opciones de medición no tiene sentido.
  // Se rechaza antes de recorrer nada, para que el error no dependa del orden.
  if (argv.includes('--enrutar') && argv.includes('--conteos')) {
    throw new Error('--conteos mide un texto y --enrutar no mide ninguno: no se combinan');
  }
  if (argv.includes('--enrutar') && argv.includes('--contra')) {
    throw new Error('--contra compara un texto con su original y --enrutar no mide ninguno: no se combinan');
  }
  if (argv.includes('--enrutar') && argv.includes('--permitir')) {
    throw new Error('--permitir solo aplica al medir un texto y --enrutar no mide ninguno: no se combinan');
  }
  if (argv.includes('--enrutar') && argv.includes('--categoria')) {
    throw new Error('--categoria solo aplica al medir un texto y --enrutar no mide ninguno: no se combinan');
  }
  const files: string[] = [];
  const pasadas: string[] = [];
  const permitirRaw: string[] = [];
  let tone: string | undefined;
  let categoria: CategoriaId | undefined;
  let contar = false;
  let contra: string | undefined;
  let enrutarCon: string | undefined;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string;
    if (arg === '--enrutar') {
      const valor = argv[++i];
      if (valor === undefined) {
        throw new Error(`--enrutar necesita al menos \`proposito=<valor>\`. Disponibles: ${PROPOSITOS.join(', ')}`);
      }
      // El valor se valida acá, al leerlo: un `--help` posterior no puede borrar
      // su error. Lo que se imprime espera al final, después de validar el resto
      // de los argumentos: un `--tono` contradictorio detrás tampoco pasa.
      sugerirTono(parsearRasgosCli(valor));
      if (enrutarCon !== undefined && enrutarCon !== valor) {
        throw new Error(`--enrutar repetido con valores contradictorios: ${enrutarCon} y ${valor}`);
      }
      enrutarCon = valor;
    } else if (arg === '--tono' || arg === '-t') {
      const valor = argv[++i];
      if (valor === undefined) throw new Error('--tono necesita un valor');
      // Desde acá corre el identificador: el aviso de lo relevado y la medición
      // dicen `comunicacion-formal-impersonal` aunque se haya pedido `comunicacion-formal-impersonal-writing`.
      const resuelto = identificador(valor, TONES);
      if (resuelto === undefined) throw desconocido('tono desconocido', valor, TONES);
      if (tone !== undefined && tone !== resuelto) {
        throw new Error(`--tono repetido con valores contradictorios: ${tone} y ${resuelto}`);
      }
      tone = resuelto;
    } else if (arg === '--categoria') {
      const valor = argv[++i];
      if (valor === undefined || valor.trim() === '' || valor.startsWith('-')) {
        throw new Error(`--categoria necesita un valor. Disponibles: ${CATEGORIA_IDS.join(', ')}`);
      }
      if (!CATEGORIA_IDS.includes(valor as CategoriaId)) {
        throw new Error(`categoría desconocida: ${valor}. Disponibles: ${CATEGORIA_IDS.join(', ')}`);
      }
      if (categoria !== undefined && categoria !== valor) {
        throw new Error(`--categoria repetida con valores contradictorios: ${categoria} y ${valor}`);
      }
      categoria = valor as CategoriaId;
    } else if (arg === '--pasada' || arg === '-p') {
      const valor = argv[++i];
      if (valor === undefined) throw new Error('--pasada necesita un valor');
      const id = identificador(valor, CAPAS_PEDIBLES);
      if (id === undefined) throw desconocido('pasada desconocida', valor, CAPAS_PEDIBLES);
      // Repetirla no la aplica dos veces, tampoco pedida una vez por cada
      // nombre. Sin esto, sus reglas entraban dos veces en la lista y
      // `assertRules` abortaba con «regla duplicada», que es un mensaje interno
      // sobre un error del usuario.
      if (!pasadas.includes(id)) pasadas.push(id);
    } else if (arg === '--permitir') {
      const valor = argv[++i];
      if (valor === undefined || valor.startsWith('-')) {
        throw new Error(
          `--permitir necesita al menos una regla de casa. Solo se pueden permitir las prohibiciones de casa: ${Object.keys(CASA).join(', ')}.`,
        );
      }
      const partes = valor.split(',').map((s) => s.trim());
      if (partes.length === 0 || partes.some((p) => p === '')) {
        throw new Error(
          `--permitir no admite valores vacíos. Solo se pueden permitir las prohibiciones de casa: ${Object.keys(CASA).join(', ')}.`,
        );
      }
      permitirRaw.push(...partes);
    } else if (arg === '--conteos') {
      contar = true;
    } else if (arg === '--contra') {
      const valor = argv[++i];
      if (valor === undefined || valor.startsWith('--')) throw new Error('--contra necesita la ruta del texto original');
      if (contra !== undefined) throw new Error('--contra se da una sola vez: compara con un solo original');
      contra = valor;
    } else if (arg === '--help' || arg === '-h') {
      console.log(USAGE);
      throw new Salida(0);
    } else if (arg.startsWith('-')) {
      throw new Error(`opción desconocida: ${arg}`);
    } else {
      files.push(arg);
    }
  }
  // `--enrutar` no mide ningún texto: enruta y sale, pero solo después de que
  // el bucle validó cada argumento (tonos contradictorios, opciones
  // desconocidas, pasadas inexistentes).
  if (enrutarCon !== undefined) {
    enrutar(enrutarCon);
    throw new Salida(0);
  }
  const permitir = validarPermitidas(permitirRaw);
  if (categoria !== undefined && tone !== undefined && TONES[tone]?.categoria !== categoria) {
    throw new Error(
      `el tono ${tone} pertenece a la categoría ${TONES[tone]?.categoria}, no a ${categoria} (con --tono la categoría se deduce)`,
    );
  }
  // Una comparación tiene una reescritura y un original. Con varios archivos no
  // se sabría contra cuál de ellos medir cada uno, y se rechaza en vez de elegir.
  if (contra !== undefined && files.length > 1) {
    throw new Error('--contra compara una sola reescritura con su original, y se pasaron varios archivos');
  }
  return { files, tone, categoria, pasadas, permitir, contar, contra };
}

/**
 * Terminar con un código después de haber impreso lo que había que imprimir.
 *
 * No se termina el proceso en seco: en una tubería la escritura grande es
 * asíncrona, y salir en seco corta lo impreso sin que quien lee se entere. Se
 * lanza esto, el `catch` de abajo fija `exitCode`, y el proceso termina solo
 * cuando stdout y stderr se vaciaron. `evals/salida.test.ts` impide que vuelva
 * la salida en seco.
 */
class Salida extends Error {
  readonly codigo: number;
  constructor(codigo: number) {
    super(`salida con código ${codigo}`);
    this.codigo = codigo;
  }
}

function readStdin(): Uint8Array {
  try {
    return readFileSync(0);
  } catch {
    return new Uint8Array(0);
  }
}

// Qué hacer con una entrada rechazada. Es lo mismo para todas las causas, así
// que se dice una vez aunque se rechacen varias.
const REMEDIO =
  'El verificador solo lee UTF-8, y medir otra codificación puede dar por limpio un texto roto. ' +
  'Hay que guardar el texto como archivo UTF-8 y volver a pasarlo.';

// `TextDecoder` se salta la marca de orden de bytes de UTF-8 si el texto abre
// con ella, y `readFileSync(path, 'utf8')` no: la dejaba como primer carácter,
// la regla de caracteres invisibles la marcaba en 1:1 y cada hallazgo de la
// primera línea caía una columna más allá. `fatal` hace que un byte que no es
// UTF-8 lance, en vez de volverse U+FFFD en silencio.
const UTF8 = new TextDecoder('utf-8', { fatal: true });

/**
 * El texto, o por qué no se puede medir.
 *
 * Existe porque el verificador medía cualquier cosa. El UTF-16 que escribe `>`
 * en Windows PowerShell 5.1, leído como UTF-8, salía «sin hallazgos» con
 * salida 0, y un archivo en Windows-1252 también, con cada acento vuelto
 * U+FFFD. Un veredicto sobre lo que no se pudo leer se ve desde fuera igual que
 * uno sobre un texto que pasó.
 *
 * Lo que no ve: la tubería de PowerShell 5.1 cambia cada acento por `?` antes
 * de que node reciba nada, y eso es UTF-8 válido. Por eso AGENTS.md pide el
 * texto como archivo.
 */
function decodificar(bytes: Uint8Array): { texto: string } | { motivo: string } {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return { motivo: 'parece UTF-16: empieza con los bytes FF FE, la marca de orden de bytes de esa codificación' };
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return { motivo: 'parece UTF-16: empieza con los bytes FE FF, la marca de orden de bytes de esa codificación' };
  }
  if (bytes.includes(0)) {
    return { motivo: 'parece UTF-16 sin marca de orden de bytes: tiene bytes nulos, que un texto en UTF-8 no lleva' };
  }
  try {
    return { texto: UTF8.decode(bytes) };
  } catch {
    return { motivo: 'tiene bytes que no son UTF-8, como los de un archivo guardado en Windows-1252' };
  }
}

function main(): void {
  const { files, tone, pasadas, permitir, contar, contra } = parse(process.argv.slice(2));
  const crudas: { path: string; bytes: Uint8Array }[] =
    files.length > 0
      ? files.map((path) => ({ path, bytes: readFileSync(path) }))
      : [{ path: '(entrada estándar)', bytes: readStdin() }];

  const conApa = pasadas.includes('apa');

  // Se revisan todas antes de medir ninguna, igual que un archivo que no existe
  // corta la corrida entera. Medir las legibles dejaría un «sin hallazgos» al
  // lado de un texto que nadie leyó.
  type EntradaLista =
    | { path: string; modo: 'texto'; text: string }
    | { path: string; modo: FormatoDocumentoApa; datos: Uint8Array | string };

  const inputs: EntradaLista[] = [];
  const rechazos: string[] = [];
  let huboRechazoCodificacion = false;
  for (const { path, bytes } of crudas) {
    const formatoDoc = path === '(entrada estándar)' ? null : esDocumentoApa(path);
    if (formatoDoc === 'docx' && !conApa) {
      rechazos.push(
        `error: ${path} es un documento .docx; sin --pasada apa el verificador solo lee texto en UTF-8. ` +
          'Pasa --pasada apa para medirlo, o extrae el texto a un archivo UTF-8. No se mide.',
      );
      continue;
    }
    if (formatoDoc === 'docx' && conApa) {
      inputs.push({ path, modo: 'docx', datos: bytes });
      continue;
    }
    const r = decodificar(bytes);
    if ('motivo' in r) {
      rechazos.push(`error: ${path} ${r.motivo}. No se mide.`);
      huboRechazoCodificacion = true;
    } else if (formatoDoc === 'tex' && conApa) {
      inputs.push({ path, modo: 'tex', datos: r.texto });
    } else {
      inputs.push({ path, modo: 'texto', text: r.texto });
    }
  }
  // Con 2 y no con 1: el 1 dice que el texto tiene errores, y este no llegó a
  // leerse. Sin el uso, porque no es una opción mal escrita.
  if (rechazos.length > 0) {
    console.error((huboRechazoCodificacion ? [...rechazos, REMEDIO] : rechazos).join('\n'));
    throw new Salida(2);
  }

  // En `.docx`, se valida que el zip y su XML se puedan abrir antes de imprimir
  // encabezados o medir otros archivos.
  const resueltas: { path: string; modo: 'texto' | FormatoDocumentoApa; text: string; findings?: Finding[] }[] = [];
  for (const entrada of inputs) {
    if (entrada.modo === 'texto') {
      resueltas.push({ path: entrada.path, modo: 'texto', text: entrada.text });
      continue;
    }
    try {
      const { findings, prose } = verificarDocumentoApa(entrada.modo, entrada.datos, { tone, pasadas, permitir });
      resueltas.push({ path: entrada.path, modo: entrada.modo, text: prose, findings });
    } catch (e) {
      rechazos.push(`error: no se pudo leer ${entrada.path}: ${(e as Error).message}. No se mide.`);
    }
  }
  if (rechazos.length > 0) {
    console.error(rechazos.join('\n'));
    throw new Salida(2);
  }

  // El original se valida antes de medir nada, con la misma regla que la
  // reescritura: comparar contra un texto que no se pudo leer daría «sin
  // hallazgos» sobre lo que no se miró. Un original vacío no tiene nada que
  // conservar, y aceptarlo marcaría como inventado todo dato de la reescritura.
  let original: string | undefined;
  if (contra !== undefined) {
    let bytes: Uint8Array;
    try {
      bytes = readFileSync(contra);
    } catch (e) {
      throw new Error(`no se pudo leer el original ${contra}: ${(e as NodeJS.ErrnoException).code ?? (e as Error).message}`);
    }
    const r = decodificar(bytes);
    if ('motivo' in r) {
      console.error(`error: el original ${contra} ${r.motivo}. No se mide.\n${REMEDIO}`);
      throw new Salida(2);
    }
    if (r.texto.trim() === '') {
      console.error(`error: el original ${contra} está vacío: no hay nada que conservar. No se mide.`);
      throw new Salida(2);
    }
    original = r.texto;
  }

  // Una regla que se retira sin avisar deja un texto que pasó por permiso y no
  // por mérito, y desde fuera las dos cosas se ven igual.
  const cedidas = relevadas(tone, pasadas);
  if (cedidas.length > 0) {
    const por = [...new Set(cedidas.map((c) => c.por))].join(', ');
    console.log(`La pasada ${por} releva al tono ${tone} en el ritmo. Se retiran:`);
    for (const c of cedidas) console.log(`  ${c.regla}`);
    console.log('');
  }

  // Lo mismo para un perfil: lo que se levanta de la base se dice, no se calla.
  const alzadas = levantadas(pasadas);
  if (alzadas.length > 0) {
    console.log(`El perfil ${[...new Set(alzadas.map((a) => a.por))].join(', ')} levanta de la base, solo mientras corre:`);
    for (const a of alzadas) console.log(`  ${a.regla}: ${a.motivo}`);
    console.log('');
  }

  // Lo mismo para --permitir: una prohibición de casa permitida sigue corriendo
  // como advertencia, y se declara al principio para que conste en la entrega.
  if (permitir.length > 0) {
    console.log('Reglas de casa permitidas por --permitir (siguen corriendo como advertencia, sin bloquear):');
    for (const id of permitir) console.log(`  ${id}: ${CASA[id]}`);
    console.log('');
  }

  let errors = 0;
  const reports: string[] = [];

  for (const { path, modo, text, findings: precalculados } of resueltas) {
    // Una reescritura vacía contra un original con datos los perdió todos, así que
    // con --contra se compara aunque no haya nada que medir.
    if (modo === 'texto' && text.trim() === '' && original === undefined) {
      reports.push(`${path}: vacío`);
      continue;
    }
    const findings: Finding[] =
      precalculados !== undefined ? [...precalculados] : text.trim() === '' ? [] : check(text, { tone, pasadas, permitir });
    if (original !== undefined) findings.push(...compararConOriginal(original, text));
    errors += findings.filter((f) => f.severity === 'error').length;
    const informe = format(findings, path);
    reports.push(
      contar
        ? [informe, 'Conteos (informativos, sin umbral):', ...conteos(text).map((c) => `  ${c.regla}: ${c.texto}`)].join('\n')
        : informe,
    );
  }

  console.log(reports.join('\n\n'));
  // `exitCode` y no `exit()`: en una tubería la escritura grande es asíncrona, y
  // salir acá cortaría el informe. El proceso termina solo cuando se vacía.
  process.exitCode = errors > 0 ? 1 : 0;
}

try {
  main();
} catch (err) {
  if (err instanceof Salida) {
    process.exitCode = err.codigo;
  } else {
    console.error(`error: ${(err as Error).message}\n`);
    console.error(USAGE);
    process.exitCode = 2;
  }
}
