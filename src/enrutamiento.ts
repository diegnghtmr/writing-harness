// El enrutamiento como dato, y el procedimiento que decide cuando nadie eligió.
//
// La tabla de la skill de entrada dice qué tono sirve para qué. Leerla es
// suficiente para una persona y no lo es para un procedimiento: hasta ahora, si
// el usuario no indicaba tono y el género no era académico, la base corría sola
// y el texto salía sin forma. Eso no es una decisión, es una ausencia.
//
// Acá está la misma tabla como dato, con un orden de preguntas que siempre
// termina en un tono. Es un procedimiento determinista, no una recomendación: la
// misma petición da siempre la misma respuesta, y la respuesta viene con el
// motivo, para que se pueda discutir.
//
// Lo que NO se hizo, y conviene que conste. Se intentó decidir midiendo el texto
// contra las reglas de cada tono, que sería lo propio de este repositorio.
//
// El motivo que se dio entonces fue contingente y ya caducó: ocho de los catorce
// tonos no tenían ninguna regla mecanizada, así que ganarían siempre por no
// poder incumplirse. Hoy los tiene cada uno de los doce y ese argumento no vale.
// Lo dijo su propio gate, que lo tenía escrito como condición de caducidad y
// falló el día en que dejó de ser cierto.
//
// El motivo que queda es estructural y no caduca: **el enrutamiento decide antes
// de que exista el texto**. `sugerirTono` responde qué forma le corresponde a una
// petición, y en ese momento no hay prosa que medir. Medir para enrutar exigiría
// escribir primero en algún tono, que es la decisión que se quería tomar. Por eso
// la entrada son rasgos declarados y no un texto, y por eso `Rasgos` solo admite
// booleanos: el día que alguien le meta una cadena, esto vuelve a estar en
// discusión y el gate lo va a decir.
//
// Queda además el hallazgo menor de aquel intento: comparar el perfil numérico
// que cada skill declara tampoco servía, porque la prosa no lo enuncia de forma
// uniforme y raspar cifras con expresiones regulares producía medias
// implausibles. Eso sí se resolvió, pero por el otro lado: las cifras se
// mecanizaron como reglas en vez de rasparlas al vuelo.

import {
  CATEGORIAS,
  CATEGORIA_IDS,
  PROPOSITOS,
  type CategoriaId,
  type Proposito,
} from './categorias.ts';
import { REGISTROS, TONES, type Registro } from './rules.ts';

/**
 * Lo que se sabe de una petición antes de saber el tono.
 *
 * Todos opcionales: el procedimiento tiene que dar una respuesta con lo que
 * haya, incluso con nada.
 *
 * Van en el orden de la lista, por el primer paso que lee cada uno, porque la
 * ayuda los imprime así. El primero que mostraba era `academico`, que
 * reclamaba el último paso sin aviso, y quien enrutaba empezaba por ahí.
 */
export const RASGOS = [
  'obraDeFiccion',
  'personaje',
  'contraOtraTesis',
  'adversarioConNombre',
  'epocal',
  'fundamentos',
  'metodoPersonal',
  'mueveAActuar',
  'mecanismo',
  'divulgacion',
  'evidenciaCruzada',
  'actualidad',
  'comunidadAfectada',
  'relatoPropio',
] as const;

export type Rasgos = {
  /**
   * El usuario cuenta algo que le pasó a él: una experiencia, una anécdota, un
   * testimonio, una queja. No es `metodoPersonal`, que le entrega al lector un
   * procedimiento: acá nadie recibe instrucciones, alguien cuenta lo que vivió.
   */
  relatoPropio?: boolean;
  /** El texto le explica algo a un lector que no es del oficio. */
  divulgacion?: boolean;
  /** El asunto es una obra de ficción. */
  obraDeFiccion?: boolean;
  /** El asunto es un personaje, no la obra completa. */
  personaje?: boolean;
  /** El texto sostiene una tesis contra otra que alguien defiende. */
  contraOtraTesis?: boolean;
  /** El adversario es una persona o un gremio, no una doctrina. */
  adversarioConNombre?: boolean;
  /** Diagnóstico de la época por oposición de conceptos. */
  epocal?: boolean;
  /** El asunto es un mecanismo técnico. */
  mecanismo?: boolean;
  /** Fundamentos de computación antes que la receta. */
  fundamentos?: boolean;
  /** El texto busca que alguien haga algo. */
  mueveAActuar?: boolean;
  /** El lector recibe un procedimiento para ejecutarlo sobre sí mismo. */
  metodoPersonal?: boolean;
  /**
   * El texto parte de un acontecimiento concreto y reciente, que le pone fecha
   * de caducidad, sea cual sea su materia. Un asunto atemporal, conceptual o
   * académico no lo cumple. Tampoco el texto que parte de lo que una comunidad
   * necesita saber sobre algo que la afecta: ahí el hecho es contexto y no se
   * marca, porque en el cruce con `comunidadAfectada` gana este rasgo.
   */
  actualidad?: boolean;
  /**
   * El texto le explica a una comunidad algo que la afecta, y el autor firma lo
   * que afirma. Se llamaba `juridico`, que nombraba la materia de donde se
   * midió y no lo que la forma necesita.
   */
  comunidadAfectada?: boolean;
  /** Hay evidencia de más de una clase sobre el mismo asunto, y teoría con que leerla. */
  evidenciaCruzada?: boolean;
};

/** Un rasgo que reclama una ruta, y el motivo que se da cuando la reclama. */
export type Reclamo = {
  si: (r: Rasgos) => boolean;
  /**
   * Fragmento literal de la misma celda «Cuándo se usa». Sin él, el motivo es
   * el `cuando` de la ruta. El gate lo busca en la fila igual que a ese.
   */
  cuando?: string;
};

export type Ruta = {
  tono: string;
  skill: string;
  /**
   * Fragmento literal de la celda «Cuándo se usa» de la tabla de la entrada.
   *
   * Es lo que ata este dato a la prosa. El gate comprueba que siga estando ahí,
   * así que reescribir la tabla sin tocar esto rompe, y al revés también.
   */
  cuando: string;
  /** Qué rasgo lo elige. El primero que da verdadero gana. */
  eligeSi: (r: Rasgos) => boolean;
  /**
   * Cuándo la elección viene de un rasgo y no de quedarse sin filas, y con qué
   * motivo. El primer reclamo que da verdadero da el motivo. Sin reclamos,
   * reclama `eligeSi` con el `cuando` de la ruta.
   *
   * Solo lo necesita `camus`, que cierra la lista aceptando cualquier cosa. Sin
   * esto, `reclamado` se calculaba mirando si el tono era `camus`, y un rasgo
   * declarado de frente recibía como respuesta «ningún rasgo reclamó el texto»,
   * que es falso.
   *
   * Es una lista, y no un rasgo solo, porque el último paso llegó a tenerlo
   * reclamado por dos, cada uno con su motivo. Con un motivo único, un relato
   * del propio usuario salía justificado como texto académico, y un agente
   * repitió esa justificación falsa en la línea con que anunció el tono. Hoy
   * queda uno: `academico` se retiró porque nombraba el ámbito del pedido y no
   * lo que el texto hace por su lector.
   */
  reclamos?: readonly Reclamo[];
};

/**
 * El orden importa y es la mitad del procedimiento.
 *
 * Va de lo más específico a lo más general: quien pide el análisis de un
 * personaje concreto pide algo más estrecho que quien pide divulgación, y si
 * `atenas` no fuese antes que `fonda` nunca se elegiría. `camus` cierra la lista
 * porque es el que recoge lo que ninguna fila reclamó.
 *
 * Una ruta que se ensancha baja. `schiavenato`, `fonseca` y `fonda` acotaban
 * por materia y ocupaban los pasos 5, 6 y 11. Al pasar a acotar por forma
 * quedaron más amplias que el método, las rutas de dos rasgos y la evidencia
 * cruzada, y en su sitio viejo se llevaban lo que esas formas resuelven mejor.
 */
export const RUTAS: readonly Ruta[] = [
  {
    tono: 'atenas',
    skill: 'atenas-writing',
    cuando: 'Análisis de un personaje de ficción',
    eligeSi: (r) => Boolean(r.obraDeFiccion && r.personaje),
  },
  {
    tono: 'solitario',
    skill: 'solitario-writing',
    cuando: 'Texto que sostiene una tesis contra quien la niega',
    eligeSi: (r) => Boolean(r.contraOtraTesis && r.adversarioConNombre),
  },
  {
    tono: 'catedra',
    skill: 'catedra-writing',
    cuando: 'Exposición que sostiene una tesis contra otra',
    eligeSi: (r) => Boolean(r.contraOtraTesis),
  },
  {
    tono: 'han',
    skill: 'han-writing',
    cuando: 'Diagnóstico epocal y ensayo filosófico breve',
    eligeSi: (r) => Boolean(r.epocal),
  },
  {
    tono: 'bettatech',
    skill: 'bettatech-writing',
    cuando: 'Fundamentos de informática y computación antes que la receta',
    eligeSi: (r) => Boolean(r.fundamentos),
  },
  {
    // Va antes que `freddy` porque es más estrecho, y la diferencia entre los
    // dos es de forma y no de tema: `freddy` explica un mecanismo para que el
    // lector se decida, y este le entrega un procedimiento para que lo ejecute.
    // Sin este orden, un método personal que además explica algo caería en
    // `freddy` y perdería la arquitectura de pasos, que es lo que lo define.
    tono: 'adria-sola',
    skill: 'adria-sola-writing',
    cuando: 'Texto que le entrega al lector un método para que lo ejecute',
    eligeSi: (r) => Boolean(r.metodoPersonal),
  },
  {
    tono: 'freddy',
    skill: 'freddy-writing',
    cuando: 'Divulgación tecnológica y educativa que busca mover a alguien a actuar',
    eligeSi: (r) => Boolean(r.mueveAActuar && (r.mecanismo || r.divulgacion)),
  },
  {
    tono: 'dotcsv',
    skill: 'dotcsv-writing',
    cuando: 'Divulgación técnica de un mecanismo difícil para público general',
    eligeSi: (r) => Boolean(r.mecanismo && r.divulgacion),
  },
  {
    // Va antes que las tres rutas que siguen porque es más estrecha que
    // cualquiera de ellas: pide evidencia de más de una clase y teoría con que
    // leerla, y un informe así puede además partir de un hecho reciente,
    // hablarle a una comunidad afectada o dirigirse a un lector que no es del
    // oficio. En esos casos decide la evidencia. Tiene que ganarle también a
    // `camus`, que se llevaría todo informe de investigación y le pondría un
    // techo de oración de treinta palabras, que es justo lo contrario de lo que
    // esta forma necesita.
    //
    // La precondición es sobre la evidencia y no sobre el género: un texto
    // periodístico con dos series y un marco con que leerlas cumple esta forma
    // igual que una tesis.
    tono: 'triangulacion',
    skill: 'triangulacion-writing',
    cuando: 'Texto que sostiene cada afirmación con evidencia de más de una clase',
    eligeSi: (r) => Boolean(r.evidenciaCruzada),
  },
  {
    // Las tres rutas que siguen acotan por forma, con la frase de su propia
    // skill, y por eso cierran la lista antes de `camus`: son las más amplias.
    // Esta pide que el texto parta de un acontecimiento concreto y reciente, sea
    // cual sea su materia.
    // Va detrás del método y de la evidencia porque un hecho reciente puede
    // motivar una guía o un informe, y entonces decide la forma de la guía o
    // del informe, no la entrada por el hecho.
    tono: 'fonseca',
    skill: 'fonseca-writing',
    cuando: 'Texto que parte de un acontecimiento concreto y reciente, que le pone fecha de caducidad',
    eligeSi: (r) => Boolean(r.actualidad),
  },
  {
    // Pide una comunidad a la que el asunto afecta y un autor que firma. Se
    // cruza con `fonseca` sin que ninguna contenga a la otra, y el orden le da
    // el cruce al hecho: la inflación después de una subida de tasas afecta a
    // una comunidad y entra por el hecho. Por eso `actualidad` se marca solo
    // cuando el texto parte del acontecimiento. Una queja por una decisión de
    // la semana pasada que parte de lo que la comunidad necesita saber no lo
    // marca, y cae acá.
    tono: 'schiavenato',
    skill: 'schiavenato-writing',
    cuando: 'Texto que le explica a una comunidad algo que la afecta, con un autor que firma lo que afirma',
    eligeSi: (r) => Boolean(r.comunidadAfectada),
  },
  {
    // La más amplia de las rutas de un rasgo: cualquier cosa que se le explique
    // a un lector que no es del oficio. Una comunidad afectada es un caso
    // particular de ese lector, y por eso `schiavenato` va antes. Las dos rutas
    // de dos rasgos que también leen `divulgacion` son más estrechas y van
    // arriba.
    tono: 'fonda',
    skill: 'fonda-writing',
    cuando: 'Texto que le explica algo a un lector que no es del oficio, entrando por algo concreto',
    eligeSi: (r) => Boolean(r.divulgacion),
  },
  {
    tono: 'camus',
    skill: 'camus-writing',
    cuando: 'Texto de voz impersonal, o que se dirige a alguien sin tuteo ni complicidad',
    // Recoge lo que nadie reclamó, y además el relato propio, dicho de frente.
    // El reclamo es lo que distingue lo segundo de lo primero.
    eligeSi: () => true,
    reclamos: [
      // El relato del propio usuario vive acá y no en un tono nuevo. `camus`
      // no salió de medir el corpus de ningún autor, así que no hay un registro
      // medido que la primera persona contradiga, y su prosa modelo es un
      // relato en primera persona.
      {
        si: (r) => Boolean(r.relatoPropio),
        cuando: 'Relato de lo que le pasó al propio usuario, en primera persona del singular',
      },
    ],
  },
];

export type Sugerencia = {
  tono: string;
  skill: string;
  /** Por qué salió ese, en una línea que se pueda discutir. */
  porque: string;
  /** `false` cuando ningún rasgo reclamó el texto y lo recogió el último paso. */
  reclamado: boolean;
};

/**
 * Elige exactamente un tono. Siempre devuelve uno.
 *
 * Antes, una petición que no encajaba en ninguna fila se quedaba sin tono y el
 * texto salía solo con la base. La base dice qué es correcto en español; no dice
 * cómo suena nada. Un texto sin tono no es un texto neutro, es un texto cuya
 * forma no decidió nadie.
 */
export function sugerirTono(rasgos: Rasgos = {}): Sugerencia {
  for (const ruta of RUTAS) {
    if (!ruta.eligeSi(rasgos)) continue;
    // Reclamar es que un rasgo la haya elegido. Quedarse con el texto por ser
    // la última de la lista no es lo mismo, y el mensaje tiene que distinguirlo.
    const reclamo = (ruta.reclamos ?? [{ si: ruta.eligeSi }]).find((c) => c.si(rasgos));
    return {
      tono: ruta.tono,
      skill: ruta.skill,
      porque: reclamo
        ? `${reclamo.cuando ?? ruta.cuando}.`
        : 'Ningún rasgo reclamó el texto; se aplica el último paso de la lista.',
      reclamado: reclamo !== undefined,
    };
  }
  // Inalcanzable: la última ruta acepta cualquier cosa. Queda por si alguien
  // reordena la lista y se lleva por delante el cierre.
  throw new Error('el enrutamiento se quedó sin rutas: la última tiene que aceptar todo');
}

/** Los tonos que este enrutamiento conoce, en el orden en que decide. */
export const RUTA_IDS = RUTAS.map((r) => r.tono);

/** Un rasgo que, sumado a los dados, haría elegir una ruta concreta. */
export type Complemento = {
  rasgo: (typeof RASGOS)[number];
  tono: string;
  /** La posición de esa ruta en la lista, contando desde 1 como la entrada. */
  paso: number;
};

/**
 * Los rasgos sueltos que completarían una ruta gracias a los que ya se dieron.
 *
 * Existe porque varias rutas piden dos rasgos, y quien pasaba uno solo recibía
 * el último paso sin ningún aviso, como si fuese una decisión. Cuando se
 * escribió, ocho de los quince rasgos, pasados solos, caían ahí.
 *
 * Un rasgo cuenta solo si la ruta que elige no la elegía él solo: sugerir
 * `actualidad` a quien dio `mecanismo` sería sugerir lo que ya se sabía, no lo
 * que le falta a la petición.
 */
export function rasgosQueCompletan(rasgos: Rasgos = {}): Complemento[] {
  // Solo hay algo que avisar si la petición cayó en el último paso sin que nadie
  // lo reclamara. Si eligió una ruta concreta, esa es la decisión: sumarle un
  // rasgo que no la cambia no es algo que le falte. Un último paso reclamado
  // también es una decisión: con `relatoPropio` y `obraDeFiccion`, el aviso
  // sugería `personaje` justo debajo de un relato que ya había decidido.
  const s = sugerirTono(rasgos);
  if (s.reclamado || RUTA_IDS.indexOf(s.tono) + 1 !== RUTAS.length) return [];
  const completan: Complemento[] = [];
  for (const rasgo of RASGOS) {
    if (rasgos[rasgo]) continue;
    const tono = sugerirTono({ ...rasgos, [rasgo]: true }).tono;
    const paso = RUTA_IDS.indexOf(tono) + 1;
    if (paso === RUTAS.length) continue;
    if ((RUTAS[paso - 1] as Ruta).eligeSi({ [rasgo]: true })) continue;
    completan.push({ rasgo, tono, paso });
  }
  return completan.sort((a, b) => a.paso - b.paso);
}

/**
 * Los rasgos que, sumados a los dados, abren por sí solos una ruta concreta.
 *
 * Existe porque el aviso del último paso solo nombraba los rasgos que
 * completan una ruta de dos. Sin ningún rasgo, o con uno que no completa nada,
 * no nombraba ninguno, y quien consultaba recibía el último paso sin enterarse
 * de que un hecho reciente o una comunidad afectada abren un paso por sí solos.
 *
 * Solo responde cuando el último paso no fue reclamado: un relato propio ya es
 * una decisión, y sugerirle otra ruta sería contradecirla. Un rasgo que con los
 * dados completa una ruta de dos no se repite acá: ya lo nombra
 * `rasgosQueCompletan`, con el tono que de verdad saldría.
 */
export function rasgosQueAbren(rasgos: Rasgos = {}): Complemento[] {
  const s = sugerirTono(rasgos);
  if (s.reclamado || RUTA_IDS.indexOf(s.tono) + 1 !== RUTAS.length) return [];
  const abren: Complemento[] = [];
  for (const rasgo of RASGOS) {
    if (rasgos[rasgo]) continue;
    const tono = sugerirTono({ ...rasgos, [rasgo]: true }).tono;
    const paso = RUTA_IDS.indexOf(tono) + 1;
    if (paso === RUTAS.length) continue;
    if (!(RUTAS[paso - 1] as Ruta).eligeSi({ [rasgo]: true })) continue;
    abren.push({ rasgo, tono, paso });
  }
  return abren.sort((a, b) => a.paso - b.paso);
}

/**
 * Rasgos que la lista acepta y que ninguna ruta consulta.
 *
 * `academico`, que después se retiró, estuvo así desde el principio: el CLI lo
 * validaba, el usuario lo escribía y ninguna condición lo leía. El resultado
 * salía bien de casualidad, porque `camus` cierra la lista, y el motivo salía
 * mal siempre.
 *
 * Se lee el código de las condiciones, que es la única fuente que no se puede
 * desincronizar con el código. Tiene un límite y conviene que conste: si alguien
 * leyera un rasgo con notación de corchetes, `r['personaje']`, esto no lo vería.
 * Ninguna condición se escribe así, y el gate lo comprueba también.
 */
export function rasgosSinRuta(): string[] {
  const todas = condiciones();
  return RASGOS.filter((rasgo) => !todas.some((c) => lee(c.si, rasgo)));
}

/**
 * Cada condición de la lista, con su paso y el motivo que da.
 *
 * Una ruta tiene su `eligeSi` y, si los tiene, sus reclamos: cada uno es una
 * condición que lee rasgos, y cada uno da su propio motivo. Lanza si alguna usa
 * notación de corchetes, porque `lee` busca el rasgo escrito con punto y esa
 * notación no la vería.
 */
function condiciones(): { ruta: Ruta; paso: number; si: (r: Rasgos) => boolean; cuando: string }[] {
  const todas = RUTAS.flatMap((ruta, i) => [
    { ruta, paso: i + 1, si: ruta.eligeSi, cuando: ruta.cuando },
    ...(ruta.reclamos ?? []).map((c) => ({ ruta, paso: i + 1, si: c.si, cuando: c.cuando ?? ruta.cuando })),
  ]);
  if (todas.some((c) => String(c.si).includes('['))) {
    throw new Error('una condición usa notación de corchetes y este análisis no la ve');
  }
  return todas;
}

/** Si el código de una condición lee ese rasgo. */
const lee = (si: (r: Rasgos) => boolean, rasgo: string): boolean =>
  new RegExp(`\\.${rasgo}(?![A-Za-z])`, 'u').test(String(si));

/** Un paso que lee un rasgo, con el motivo que ese paso da. */
export type Lectura = {
  tono: string;
  skill: string;
  paso: number;
  /** El `cuando` de la ruta, o el de su reclamo cuando es el reclamo el que lee el rasgo. */
  cuando: string;
  /** Los rasgos que, sumados a este, abren el paso. Vacío si lo abre solo. */
  con: string[];
};

/**
 * Los pasos que leen un rasgo, en el orden de la lista.
 *
 * Existe para la ayuda del comando, que listaba los rasgos por su nombre y
 * nada más. Quien enrutaba adivinaba por el nombre qué quería decir cada uno, y
 * así un pedido para la universidad declaraba `academico`. Todo lo que devuelve
 * sale de `RUTAS`: el paso, la skill, el `cuando` y los rasgos que faltan, así
 * que la ayuda no tiene prosa propia que pueda desincronizarse de la lista.
 */
export function rutasQueLeen(rasgo: string): Lectura[] {
  return condiciones()
    .filter((c) => lee(c.si, rasgo))
    .map((c) => ({
      tono: c.ruta.tono,
      skill: c.ruta.skill,
      paso: c.paso,
      cuando: c.cuando,
      con: c.si({ [rasgo]: true } as Rasgos)
        ? []
        : RASGOS.filter((otro) => otro !== rasgo && c.si({ [rasgo]: true, [otro]: true } as Rasgos)),
    }));
}

/** Toda ruta tiene que apuntar a un tono que exista de verdad. */
export function assertRutas(): void {
  const huerfanas = RUTAS.filter((r) => !TONES[r.tono]).map((r) => r.tono);
  if (huerfanas.length) throw new Error(`rutas sin tono: ${huerfanas.join(', ')}`);
  const faltan = Object.keys(TONES).filter((t) => !RUTA_IDS.includes(t));
  if (faltan.length) throw new Error(`tonos sin ruta: ${faltan.join(', ')}`);
  if (RUTAS[RUTAS.length - 1]?.tono !== 'camus') {
    throw new Error(
      'la última ruta tiene que ser camus: es el último paso de la lista y recoge lo que ningún paso anterior reclamó',
    );
  }
}

// --- Enrutador de dos pasos (transición strangler) ---

/** Los tres valores que admite cada rasgo de forma (K26): ausencia no es falso. */
export const VALORES_RASGO = ['si', 'no', 'desconocido'] as const;
export type ValorRasgo = (typeof VALORES_RASGO)[number];

/** El eje `registro` en el pedido: formal, divulgación o desconocido. */
export type RegistroRasgo = Registro | 'desconocido';

/**
 * Rasgos de forma que distinguen los tonos, ordenados de la ruta más estrecha
 * a la más amplia según `RUTAS`.
 */
export const RASGOS_DOS_PASOS = [
  'obraDeFiccion',
  'personaje',
  'contraOtraTesis',
  'adversarioConNombre',
  'epocal',
  'fundamentos',
  'mecanismo',
  'metodoPersonal',
  'mueveAActuar',
  'divulgacion',
  'evidenciaCruzada',
  'actualidad',
  'comunidadAfectada',
  'relatoPropio',
] as const;

export type RasgoId = (typeof RASGOS_DOS_PASOS)[number];

/**
 * Lo que se sabe de una petición antes de elegir categoría y tono.
 *
 * `proposito` es obligatorio para enrutar (§4.1 punto 6). El resto es opcional:
 * omitirlo equivale a `'desconocido'`, nunca a `'no'`.
 */
export type RasgosDosPasos = {
  /** Propósito principal del texto. Obligatorio para enrutar. */
  proposito?: Proposito;
  /** Registro esperado del texto. */
  registro?: RegistroRasgo;
  /** El asunto es una obra de ficción. */
  obraDeFiccion?: ValorRasgo;
  /** El asunto es un personaje, no la obra completa. */
  personaje?: ValorRasgo;
  /** El texto sostiene una tesis contra otra que alguien defiende. */
  contraOtraTesis?: ValorRasgo;
  /** El adversario es una persona o un gremio, no una doctrina. */
  adversarioConNombre?: ValorRasgo;
  /** Diagnóstico de la época por oposición de conceptos. */
  epocal?: ValorRasgo;
  /** Fundamentos de computación antes que la receta. */
  fundamentos?: ValorRasgo;
  /** El lector recibe un procedimiento para ejecutarlo sobre sí mismo. */
  metodoPersonal?: ValorRasgo;
  /** El texto busca que alguien haga algo. */
  mueveAActuar?: ValorRasgo;
  /** El asunto es un mecanismo técnico. */
  mecanismo?: ValorRasgo;
  /** El texto le explica algo a un lector que no es del oficio. */
  divulgacion?: ValorRasgo;
  /** Hay evidencia de más de una clase sobre el mismo asunto, y teoría con que leerla. */
  evidenciaCruzada?: ValorRasgo;
  /** El texto parte de un acontecimiento concreto y reciente, que le pone fecha de caducidad. */
  actualidad?: ValorRasgo;
  /** El texto le explica a una comunidad algo que la afecta, y el autor firma lo que afirma. */
  comunidadAfectada?: ValorRasgo;
  /** El usuario cuenta algo que le pasó a él: una experiencia, una anécdota, un testimonio, una queja. */
  relatoPropio?: ValorRasgo;
};

/**
 * Una cláusula declarativa de exigencia o suma.
 *
 * - `{ rasgo }`: exige `rasgo === 'si'`. Con `oPropositos`, también la cumple el
 *   propósito indicado siempre que `rasgo !== 'no'` (o siempre si `noDescartaConNo`
 *   está activo, como en `camus`, que cubre tanto comunicación formal impersonal
 *   sin relato propio como relato propio formal).
 * - `{ alguno }`: exige que al menos un rasgo de la lista sea `'si'`; con
 *   `oPropositos`, también la cumple el propósito indicado salvo si todos los
 *   rasgos de la lista valen `'no'`.
 * - `{ propositos }`: suma si `proposito` está en la lista.
 * - `{ registro }`: suma si `registro` coincide.
 */
export type Clausula =
  | {
      rasgo: RasgoId;
      oPropositos?: readonly Exclude<Proposito, 'otro'>[];
      noDescartaConNo?: boolean;
    }
  | {
      alguno: readonly RasgoId[];
      oPropositos?: readonly Exclude<Proposito, 'otro'>[];
    }
  | { propositos: readonly Exclude<Proposito, 'otro'>[] }
  | { registro: Registro };

/** Motivo alternativo cuando un rasgo concreto reclama la ruta (p. ej., `relatoPropio` en `camus`). */
export type MotivoEspecifico = {
  rasgo: RasgoId;
  /** Fragmento literal de la misma celda «Cuándo se usa» en la tabla de la entrada. */
  cuando: string;
};

export type RutaDosPasos = {
  tono: string;
  skill: string;
  categoria: CategoriaId;
  /**
   * Fragmento literal de la celda «Cuándo se usa» de la tabla de la entrada.
   * El gate comprueba que siga estando ahí, en las dos direcciones.
   */
  cuando: string;
  /**
   * Estrechez de la ruta (menor = más estrecha), reaprovechando el orden
   * histórico de `RUTAS` para el desempate determinista (§4.1 punto 5).
   */
  ancho: number;
  /** Cláusulas que la ruta exige cumplir para ser elegible en el paso 2. */
  exige: readonly Clausula[];
  /** Cláusulas adicionales que suman puntos cuando ya es elegible. */
  suma: readonly Clausula[];
  /** Motivos más concretos según el rasgo que reclamó la ruta. */
  motivos?: readonly MotivoEspecifico[];
};

/**
 * Las trece rutas de tono, ordenadas de lo más estrecho a lo más amplio (`ancho` 1 a 13).
 *
 * El orden ya no decide por «primer paso que coincide»: el enrutador puntúa en
 * dos pasos (categoría -> tono) y usa `ancho` como desempate determinista cuando
 * dos opciones empatan en puntuación y en exigencias cumplidas.
 */
export const RUTAS_DOS_PASOS: readonly RutaDosPasos[] = [
  {
    tono: 'atenas',
    skill: 'atenas-writing',
    categoria: 'critica-y-ensayo',
    cuando: 'Análisis de un personaje de ficción',
    ancho: 1,
    exige: [{ rasgo: 'obraDeFiccion' }, { rasgo: 'personaje' }],
    suma: [{ propositos: ['interpretar'] }],
  },
  {
    tono: 'solitario',
    skill: 'solitario-writing',
    categoria: 'argumentacion',
    cuando: 'Texto que sostiene una tesis contra quien la niega',
    ancho: 2,
    exige: [{ rasgo: 'contraOtraTesis' }, { rasgo: 'adversarioConNombre' }],
    suma: [{ propositos: ['argumentar'] }],
  },
  {
    tono: 'catedra',
    skill: 'catedra-writing',
    categoria: 'argumentacion',
    cuando: 'Exposición que sostiene una tesis contra otra',
    ancho: 3,
    exige: [{ rasgo: 'contraOtraTesis', oPropositos: ['argumentar'] }],
    suma: [{ propositos: ['argumentar'] }],
  },
  {
    tono: 'han',
    skill: 'han-writing',
    categoria: 'critica-y-ensayo',
    cuando: 'Diagnóstico epocal y ensayo filosófico breve',
    ancho: 4,
    exige: [{ rasgo: 'epocal' }],
    suma: [{ propositos: ['interpretar'] }],
  },
  {
    tono: 'bettatech',
    skill: 'bettatech-writing',
    categoria: 'divulgacion',
    cuando: 'Fundamentos de informática y computación antes que la receta',
    ancho: 5,
    exige: [{ rasgo: 'fundamentos' }],
    suma: [{ rasgo: 'mecanismo' }, { propositos: ['explicar'] }],
  },
  {
    tono: 'adria-sola',
    skill: 'adria-sola-writing',
    categoria: 'instruccion',
    cuando: 'Texto que le entrega al lector un método para que lo ejecute',
    ancho: 6,
    exige: [{ rasgo: 'metodoPersonal', oPropositos: ['instruir'] }],
    suma: [{ propositos: ['instruir'] }],
  },
  {
    tono: 'freddy',
    skill: 'freddy-writing',
    categoria: 'divulgacion',
    cuando: 'Divulgación tecnológica y educativa que busca mover a alguien a actuar',
    ancho: 7,
    exige: [{ rasgo: 'mueveAActuar' }, { alguno: ['mecanismo', 'divulgacion'] }],
    suma: [{ propositos: ['explicar', 'informar'] }],
  },
  {
    tono: 'dotcsv',
    skill: 'dotcsv-writing',
    categoria: 'divulgacion',
    cuando: 'Divulgación técnica de un mecanismo difícil para público general',
    ancho: 8,
    exige: [{ rasgo: 'mecanismo' }, { rasgo: 'divulgacion' }],
    suma: [{ propositos: ['explicar', 'informar'] }],
  },
  {
    tono: 'triangulacion',
    skill: 'triangulacion-writing',
    categoria: 'investigacion',
    cuando: 'Texto que sostiene cada afirmación con evidencia de más de una clase',
    ancho: 9,
    exige: [{ rasgo: 'evidenciaCruzada', oPropositos: ['investigar'] }],
    suma: [{ propositos: ['investigar'] }],
  },
  {
    tono: 'fonseca',
    skill: 'fonseca-writing',
    categoria: 'divulgacion',
    cuando: 'Texto que parte de un acontecimiento concreto y reciente, que le pone fecha de caducidad',
    ancho: 10,
    exige: [{ rasgo: 'actualidad' }],
    suma: [{ propositos: ['informar', 'explicar'] }],
  },
  {
    tono: 'schiavenato',
    skill: 'schiavenato-writing',
    categoria: 'comunicacion-formal',
    cuando: 'Texto que le explica a una comunidad algo que la afecta, con un autor que firma lo que afirma',
    ancho: 11,
    exige: [{ rasgo: 'comunidadAfectada' }],
    suma: [{ propositos: ['comunicar-formal'] }, { registro: 'formal' }],
  },
  {
    tono: 'fonda',
    skill: 'fonda-writing',
    categoria: 'divulgacion',
    cuando: 'Texto que le explica algo a un lector que no es del oficio, entrando por algo concreto',
    ancho: 12,
    exige: [{ rasgo: 'divulgacion', oPropositos: ['explicar', 'informar'] }],
    suma: [{ propositos: ['explicar', 'informar'] }],
  },
  {
    tono: 'camus',
    skill: 'camus-writing',
    categoria: 'comunicacion-formal',
    cuando: 'Texto de voz impersonal, o que se dirige a alguien sin tuteo ni complicidad',
    ancho: 13,
    exige: [{ rasgo: 'relatoPropio', oPropositos: ['comunicar-formal'], noDescartaConNo: true }],
    suma: [{ propositos: ['comunicar-formal'] }, { registro: 'formal' }],
    motivos: [
      {
        rasgo: 'relatoPropio',
        cuando: 'Relato de lo que le pasó al propio usuario, en primera persona del singular',
      },
    ],
  },
];

/** Los tonos que este enrutamiento conoce, en el orden de estrechez (`ancho`). */
export const RUTA_IDS_DOS_PASOS = RUTAS_DOS_PASOS.map((r) => r.tono);

export type CandidatoEvaluado = {
  id: string;
  puntuacion: number;
  exigenciasCumplidas: number;
  ancho: number;
  reclamadoPor: string[];
};

export type ResultadoPaso1 = {
  categoria: CategoriaId | null;
  puntuacion: number;
  exigenciasCumplidas: number;
  reclamadoPor: string[];
  segundo: { id: CategoriaId; puntuacion: number } | null;
  margen: number;
  candidatos: CandidatoEvaluado[];
};

export type ResultadoPaso2 = {
  tono: string;
  puntuacion: number;
  exigenciasCumplidas: number;
  reclamadoPor: string[];
  segundo: { id: string; puntuacion: number } | null;
  margen: number;
  candidatos: CandidatoEvaluado[];
};

export type SugerenciaEnrutada = {
  destino: 'enrutado';
  categoria: CategoriaId;
  tono: string;
  skill: string;
  porque: string;
  paso1: ResultadoPaso1 & { categoria: CategoriaId };
  paso2: ResultadoPaso2;
};

export type SugerenciaTonoPorDecidir = {
  destino: 'tono-por-decidir';
  categoria: CategoriaId;
  tono: null;
  skill: null;
  tonosDeCategoria: readonly string[];
  porque: string;
  paso1: ResultadoPaso1 & { categoria: CategoriaId };
  paso2: null;
};

export type SugerenciaFueraDeCatalogo = {
  destino: 'fuera-de-catalogo';
  categoria: null;
  tono: null;
  skill: null;
  porque: string;
  paso1: ResultadoPaso1 & { categoria: null };
  paso2: null;
};

export type SugerenciaDosPasos = SugerenciaEnrutada | SugerenciaTonoPorDecidir | SugerenciaFueraDeCatalogo;

/** Lee un rasgo de tres valores: si se omitió, vale `'desconocido'`, nunca `'no'`. */
function valorDe(rasgos: RasgosDosPasos, id: RasgoId): ValorRasgo {
  return rasgos[id] ?? 'desconocido';
}

/** Valida que `rasgos` traiga `proposito` y que todos los valores pertenezcan a su conjunto cerrado. */
function validarEntrada(rasgos: RasgosDosPasos): Proposito {
  if (rasgos.proposito === undefined) {
    throw new Error(
      `falta el rasgo obligatorio \`proposito\`. Indica el propósito del texto (${PROPOSITOS.join(', ')}).`,
    );
  }
  if (!PROPOSITOS.includes(rasgos.proposito)) {
    throw new Error(
      `propósito desconocido: ${String(rasgos.proposito)}. Disponibles: ${PROPOSITOS.join(', ')}.`,
    );
  }
  if (
    rasgos.registro !== undefined &&
    rasgos.registro !== 'desconocido' &&
    !REGISTROS.includes(rasgos.registro)
  ) {
    throw new Error(
      `registro desconocido: ${String(rasgos.registro)}. Disponibles: ${REGISTROS.join(', ')}, desconocido.`,
    );
  }
  for (const id of RASGOS_DOS_PASOS) {
    const v = rasgos[id];
    if (v !== undefined && !VALORES_RASGO.includes(v)) {
      throw new Error(
        `valor desconocido para ${id}: ${String(v)}. Disponibles: ${VALORES_RASGO.join(', ')}.`,
      );
    }
  }
  return rasgos.proposito;
}

/**
 * Orden determinista igual en los dos pasos (§4.1 punto 5):
 * 1. Mayor puntuación.
 * 2. Desempate (a): más exigencias cumplidas.
 * 3. Desempate (b): opción más estrecha según su campo `ancho`.
 * 4. Desempate (c): orden alfabético del id.
 */
function compararCandidatos(a: CandidatoEvaluado, b: CandidatoEvaluado): number {
  if (a.puntuacion !== b.puntuacion) return b.puntuacion - a.puntuacion;
  if (a.exigenciasCumplidas !== b.exigenciasCumplidas) return b.exigenciasCumplidas - a.exigenciasCumplidas;
  if (a.ancho !== b.ancho) return a.ancho - b.ancho;
  return a.id.localeCompare(b.id, 'es');
}

/**
 * Puntúa una categoría en el paso 1.
 *
 * - Coincidencia de `proposito`: +4 puntos y +1 exigencia cumplida.
 * - Rasgo explícito (`'si'`) propio de la categoría: +2 puntos y +1 exigencia
 *   cumplida, con dos reglas de precisión:
 *   * `relatoPropio` en `comunicacion-formal`: con `proposito === 'otro'` solo
 *     puntúa si `registro === 'formal'` (§4.1 punto 3); nunca si `registro === 'divulgacion'`.
 *   * `mueveAActuar` en `divulgacion`: solo puntúa cuando acompaña a `mecanismo`
 *     o `divulgacion`, para no secuestrar convocatorias sin base divulgativa.
 *   * `obraDeFiccion` en `critica-y-ensayo`: solo puntúa si `personaje !== 'no'`.
 * - Coincidencia de `registro`: +1 de desempate únicamente si algún rasgo o
 *   propósito ya reclamó la categoría (nunca crea un reclamo por sí solo).
 */
function puntuarCategoria(catId: CategoriaId, rasgos: RasgosDosPasos, proposito: Proposito): CandidatoEvaluado {
  const cat = CATEGORIAS[catId];
  let puntuacion = 0;
  let exigenciasCumplidas = 0;
  const reclamadoPor: string[] = [];

  const coincideProposito = proposito !== 'otro' && cat.propositos.includes(proposito);
  if (coincideProposito) {
    puntuacion += 4;
    exigenciasCumplidas += 1;
    reclamadoPor.push(`proposito:${proposito}`);
  }

  for (const r of cat.rasgos as readonly RasgoId[]) {
    if (valorDe(rasgos, r) !== 'si') continue;

    if (catId === 'comunicacion-formal' && r === 'relatoPropio') {
      if (rasgos.registro === 'divulgacion') continue;
      if (!coincideProposito && rasgos.registro !== 'formal') continue;
      puntuacion += coincideProposito ? 2 : 3;
      exigenciasCumplidas += 1;
      reclamadoPor.push('relatoPropio');
      if (!coincideProposito && rasgos.registro === 'formal') {
        reclamadoPor.push('registro:formal');
      }
      continue;
    }

    if (catId === 'divulgacion' && r === 'mueveAActuar') {
      const conBaseDivulgacion = valorDe(rasgos, 'mecanismo') === 'si' || valorDe(rasgos, 'divulgacion') === 'si';
      if (!conBaseDivulgacion) continue;
    }

    if (catId === 'critica-y-ensayo' && r === 'obraDeFiccion' && valorDe(rasgos, 'personaje') === 'no') {
      continue;
    }

    puntuacion += 2;
    exigenciasCumplidas += 1;
    reclamadoPor.push(r);
  }

  if (reclamadoPor.length > 0 && rasgos.registro === cat.registro && !reclamadoPor.includes(`registro:${cat.registro}`)) {
    puntuacion += 1;
    reclamadoPor.push(`registro:${cat.registro}`);
  }

  return { id: catId, puntuacion, exigenciasCumplidas, ancho: cat.ancho, reclamadoPor };
}

/** Puntúa una ruta de tono dentro de su categoría en el paso 2. */
function puntuarRuta(ruta: RutaDosPasos, rasgos: RasgosDosPasos, proposito: Proposito): CandidatoEvaluado {
  let puntuacion = 0;
  let exigenciasCumplidas = 0;
  const reclamadoPor: string[] = [];

  const agrega = (clave: string) => {
    if (!reclamadoPor.includes(clave)) reclamadoPor.push(clave);
  };

  for (const c of ruta.exige) {
    if ('rasgo' in c) {
      const v = valorDe(rasgos, c.rasgo);
      if (v === 'si') {
        puntuacion += 3;
        exigenciasCumplidas += 1;
        agrega(c.rasgo);
      } else if (v === 'no' && !c.noDescartaConNo) {
        return { id: ruta.tono, puntuacion: 0, exigenciasCumplidas: 0, ancho: ruta.ancho, reclamadoPor: [] };
      } else if (c.oPropositos !== undefined && proposito !== 'otro' && c.oPropositos.includes(proposito)) {
        puntuacion += 2;
        exigenciasCumplidas += 1;
        agrega(`proposito:${proposito}`);
      } else {
        return { id: ruta.tono, puntuacion: 0, exigenciasCumplidas: 0, ancho: ruta.ancho, reclamadoPor: [] };
      }
    } else if ('alguno' in c) {
      const positivos = c.alguno.filter((r) => valorDe(rasgos, r) === 'si');
      const todosNo = c.alguno.every((r) => valorDe(rasgos, r) === 'no');
      if (positivos.length > 0) {
        puntuacion += 3;
        exigenciasCumplidas += 1;
        for (const r of positivos) agrega(r);
      } else if (todosNo) {
        return { id: ruta.tono, puntuacion: 0, exigenciasCumplidas: 0, ancho: ruta.ancho, reclamadoPor: [] };
      } else if (c.oPropositos !== undefined && proposito !== 'otro' && c.oPropositos.includes(proposito)) {
        puntuacion += 2;
        exigenciasCumplidas += 1;
        agrega(`proposito:${proposito}`);
      } else {
        return { id: ruta.tono, puntuacion: 0, exigenciasCumplidas: 0, ancho: ruta.ancho, reclamadoPor: [] };
      }
    } else if ('propositos' in c) {
      if (proposito !== 'otro' && c.propositos.includes(proposito)) {
        puntuacion += 2;
        exigenciasCumplidas += 1;
        agrega(`proposito:${proposito}`);
      } else {
        return { id: ruta.tono, puntuacion: 0, exigenciasCumplidas: 0, ancho: ruta.ancho, reclamadoPor: [] };
      }
    } else if ('registro' in c) {
      if (rasgos.registro === c.registro) {
        puntuacion += 2;
        exigenciasCumplidas += 1;
        agrega(`registro:${c.registro}`);
      } else {
        return { id: ruta.tono, puntuacion: 0, exigenciasCumplidas: 0, ancho: ruta.ancho, reclamadoPor: [] };
      }
    }
  }

  // Solo si cumplió todas sus exigencias y tiene al menos un reclamo, suma los bonos.
  if (reclamadoPor.length === 0) {
    return { id: ruta.tono, puntuacion: 0, exigenciasCumplidas: 0, ancho: ruta.ancho, reclamadoPor: [] };
  }

  for (const c of ruta.suma) {
    if ('rasgo' in c) {
      if (valorDe(rasgos, c.rasgo) === 'si' && !reclamadoPor.includes(c.rasgo)) {
        puntuacion += 1;
        agrega(c.rasgo);
      }
    } else if ('alguno' in c) {
      const nuevo = c.alguno.find((r) => valorDe(rasgos, r) === 'si' && !reclamadoPor.includes(r));
      if (nuevo !== undefined) {
        puntuacion += 1;
        agrega(nuevo);
      }
    } else if ('propositos' in c) {
      const clave = `proposito:${proposito}`;
      if (proposito !== 'otro' && c.propositos.includes(proposito) && !reclamadoPor.includes(clave)) {
        puntuacion += 1;
        agrega(clave);
      }
    } else if ('registro' in c) {
      const clave = `registro:${c.registro}`;
      if (rasgos.registro === c.registro && !reclamadoPor.includes(clave)) {
        puntuacion += 1;
        agrega(clave);
      }
    }
  }

  return { id: ruta.tono, puntuacion, exigenciasCumplidas, ancho: ruta.ancho, reclamadoPor };
}

/**
 * Enruta en dos pasos (categoría -> tono dentro de esa categoría).
 *
 * Rechaza cualquier entrada sin `proposito` (lanza error; el CLI sale con 2).
 * Si ninguna categoría con tono aplicable reclama el pedido con al menos un
 * rasgo explícito, devuelve `destino: 'fuera-de-catalogo'` sin respaldo silencioso.
 */
export function sugerirTonoDosPasos(rasgos: RasgosDosPasos): SugerenciaDosPasos {
  const proposito = validarEntrada(rasgos);

  // Paso 1: puntuar las seis categorías.
  const candidatosCat = CATEGORIA_IDS.map((id) => puntuarCategoria(id, rasgos, proposito)).sort(compararCandidatos);
  const elegiblesCat = candidatosCat.filter((c) => c.puntuacion > 0 && c.reclamadoPor.length > 0);
  const ganadoraCat = elegiblesCat[0];

  if (!ganadoraCat) {
    return {
      destino: 'fuera-de-catalogo',
      categoria: null,
      tono: null,
      skill: null,
      porque:
        'Ninguna categoría del catálogo reclama este pedido con los rasgos dados; pregunta al usuario qué categoría o tono desea usar.',
      paso1: {
        categoria: null,
        puntuacion: 0,
        exigenciasCumplidas: 0,
        reclamadoPor: [],
        segundo: null,
        margen: 0,
        candidatos: candidatosCat,
      },
      paso2: null,
    };
  }

  const catId = ganadoraCat.id as CategoriaId;
  const segundaCat = elegiblesCat[1]
    ? { id: elegiblesCat[1].id as CategoriaId, puntuacion: elegiblesCat[1].puntuacion }
    : null;
  const margenCat = ganadoraCat.puntuacion - (segundaCat?.puntuacion ?? 0);

  // Paso 2: puntuar únicamente los tonos de la categoría ganadora.
  const rutasDeCat = RUTAS_DOS_PASOS.filter((r) => r.categoria === catId);
  const candidatosTono = rutasDeCat.map((r) => puntuarRuta(r, rasgos, proposito)).sort(compararCandidatos);
  const elegiblesTono = candidatosTono.filter((c) => c.puntuacion > 0 && c.reclamadoPor.length > 0);
  const ganadorTono = elegiblesTono[0];

  if (!ganadorTono) {
    const cat = CATEGORIAS[catId];
    const tonosDeCategoria = [...cat.tonos];
    const listaTonos = tonosDeCategoria.map((t) => `${t}-writing`).join(', ');
    return {
      destino: 'tono-por-decidir',
      categoria: catId,
      tono: null,
      skill: null,
      tonosDeCategoria,
      porque:
        `La categoría ${catId} (${cat.nombre}) reclama este pedido, pero ningún tono de esa categoría coincide con los rasgos dados; pregunta al usuario qué tono de ${catId} quiere usar (${listaTonos}).`,
      paso1: {
        categoria: catId,
        puntuacion: ganadoraCat.puntuacion,
        exigenciasCumplidas: ganadoraCat.exigenciasCumplidas,
        reclamadoPor: ganadoraCat.reclamadoPor,
        segundo: segundaCat,
        margen: margenCat,
        candidatos: candidatosCat,
      },
      paso2: null,
    };
  }

  const ruta = RUTAS_DOS_PASOS.find((r) => r.tono === ganadorTono.id) as RutaDosPasos;
  const segundoTono = elegiblesTono[1]
    ? { id: elegiblesTono[1].id, puntuacion: elegiblesTono[1].puntuacion }
    : null;
  const margenTono = ganadorTono.puntuacion - (segundoTono?.puntuacion ?? 0);

  const motivoEspecifico = ruta.motivos?.find((m) => valorDe(rasgos, m.rasgo) === 'si');
  const porque = `${motivoEspecifico?.cuando ?? ruta.cuando}.`;

  return {
    destino: 'enrutado',
    categoria: catId,
    tono: ruta.tono,
    skill: ruta.skill,
    porque,
    paso1: {
      categoria: catId,
      puntuacion: ganadoraCat.puntuacion,
      exigenciasCumplidas: ganadoraCat.exigenciasCumplidas,
      reclamadoPor: ganadoraCat.reclamadoPor,
      segundo: segundaCat,
      margen: margenCat,
      candidatos: candidatosCat,
    },
    paso2: {
      tono: ruta.tono,
      puntuacion: ganadorTono.puntuacion,
      exigenciasCumplidas: ganadorTono.exigenciasCumplidas,
      reclamadoPor: ganadorTono.reclamadoPor,
      segundo: segundoTono,
      margen: margenTono,
      candidatos: candidatosTono,
    },
  };
}

/** Los rasgos de forma que declara una cláusula. */
function rasgosDeClausula(c: Clausula): RasgoId[] {
  if ('rasgo' in c) return [c.rasgo];
  if ('alguno' in c) return [...c.alguno];
  return [];
}

/** Todos los rasgos de forma leídos por una ruta. */
function rasgosDeRuta(ruta: RutaDosPasos): RasgoId[] {
  const todos = [
    ...ruta.exige.flatMap(rasgosDeClausula),
    ...ruta.suma.flatMap(rasgosDeClausula),
    ...(ruta.motivos ?? []).map((m) => m.rasgo),
  ];
  return [...new Set(todos)];
}

/** Rasgos declarados en `RASGOS` que ninguna ruta consulta. */
export function rasgosSinRutaDosPasos(): string[] {
  const leidos = new Set(RUTAS_DOS_PASOS.flatMap(rasgosDeRuta));
  return RASGOS_DOS_PASOS.filter((r) => !leidos.has(r));
}

/** Un paso que lee un rasgo, con su categoría y el motivo que da. */
export type LecturaDosPasos = {
  tono: string;
  skill: string;
  categoria: CategoriaId;
  paso: number;
  cuando: string;
  /** Otros rasgos que la misma ruta exige junto a este, si los hay. */
  con: RasgoId[];
};

/**
 * Las rutas que leen un rasgo de forma, en el orden de `RUTAS`.
 *
 * Sirve para generar la ayuda de `--enrutar` directamente desde el dato, sin
 * prosa duplicada que pueda desincronizarse.
 */
export function rutasQueLeenDosPasos(rasgo: string): LecturaDosPasos[] {
  const out: LecturaDosPasos[] = [];
  for (let i = 0; i < RUTAS_DOS_PASOS.length; i++) {
    const ruta = RUTAS_DOS_PASOS[i] as RutaDosPasos;
    if (!rasgosDeRuta(ruta).includes(rasgo as RasgoId)) continue;
    const motivo = ruta.motivos?.find((m) => m.rasgo === rasgo);
    const con = ruta.exige
      .flatMap((c) => {
        if ('rasgo' in c && c.rasgo !== rasgo) return [c.rasgo];
        if ('alguno' in c && !c.alguno.includes(rasgo as RasgoId)) return [...c.alguno];
        return [];
      })
      .filter((r, idx, arr) => arr.indexOf(r) === idx);
    out.push({
      tono: ruta.tono,
      skill: ruta.skill,
      categoria: ruta.categoria,
      paso: i + 1,
      cuando: motivo?.cuando ?? ruta.cuando,
      con,
    });
  }
  return out;
}

/** Comprueba que `RUTAS` esté alineada con `TONES` y con `CATEGORIAS`, sin huecos ni respaldos silenciosos. */
export function assertRutasDosPasos(): void {
  const huerfanas = RUTAS_DOS_PASOS.filter((r) => !TONES[r.tono]).map((r) => r.tono);
  if (huerfanas.length) throw new Error(`rutas sin tono: ${huerfanas.join(', ')}`);

  const faltan = Object.keys(TONES).filter((t) => !RUTA_IDS_DOS_PASOS.includes(t));
  if (faltan.length) throw new Error(`tonos sin ruta: ${faltan.join(', ')}`);

  for (let i = 0; i < RUTAS_DOS_PASOS.length; i++) {
    const ruta = RUTAS_DOS_PASOS[i] as RutaDosPasos;
    const tono = TONES[ruta.tono]!;
    if (ruta.categoria !== tono.categoria) {
      throw new Error(`la ruta ${ruta.tono} declara categoría ${ruta.categoria}, pero TONES declara ${tono.categoria}`);
    }
    if (!CATEGORIAS[ruta.categoria].tonos.includes(ruta.tono)) {
      throw new Error(`la ruta ${ruta.tono} no figura en los tonos de la categoría ${ruta.categoria}`);
    }
    if (ruta.exige.length === 0) {
      throw new Error(`la ruta ${ruta.tono} no declara exigencias: sería un respaldo silencioso`);
    }
    if (i > 0 && ruta.ancho <= (RUTAS_DOS_PASOS[i - 1] as RutaDosPasos).ancho) {
      throw new Error(`el campo ancho de ${ruta.tono} (${ruta.ancho}) no crece de estrecho a amplio`);
    }
  }
}
