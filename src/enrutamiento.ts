// El enrutamiento en dos pasos (categoría -> tono) como dato y procedimiento (U10a, §4.1–§4.2, D18).
//
// La taxonomía tiene dos niveles: seis categorías funcionales (`src/categorias.ts`)
// que agrupan los trece tonos vigentes (`src/rules.ts`). El enrutamiento decide
// primero la categoría y después el tono dentro de ella, puntuando cada opción
// con rasgos de tres valores (`si`, `no`, `desconocido`) y desempate determinista.
//
// Por D18, no existe ruta por defecto ni siquiera silenciosa:
// - Si falta el rasgo obligatorio `proposito`, el procedimiento rechaza la entrada
//   (código 2 en el CLI) y pide ese dato.
// - Si ninguna categoría reclama el pedido con al menos un rasgo explícito,
//   devuelve `destino: 'fuera-de-catalogo'` (`categoria: null`, `tono: null`)
//   para que el agente pregunte al usuario en lugar de enrutar en silencio.
// - Si una categoría reclama el pedido en el paso 1 pero ningún tono dentro de
//   ella coincide en el paso 2, conserva la categoría y devuelve
//   `destino: 'tono-por-decidir'` con la lista de tonos de esa categoría para
//   preguntar al usuario cuál aplicar.
//
// El motivo estructural de usar rasgos declarados y no texto sigue vigente:
// **el enrutamiento decide antes de que exista el texto**. `sugerirTono` responde
// qué forma corresponde a una petición cuando todavía no hay prosa que medir.
// Por eso `Rasgos` solo admite valores cerrados (propósito, registro y rasgos de
// tres valores), nunca cadenas libres.

import {
  CATEGORIAS,
  CATEGORIA_IDS,
  PROPOSITOS,
  type CategoriaId,
  type Proposito,
} from './categorias.ts';
import { REGISTROS, TONES, type Registro } from './rules.ts';

/** Los tres valores que admite cada rasgo de forma (K26): ausencia no es falso. */
export const VALORES_RASGO = ['si', 'no', 'desconocido'] as const;
export type ValorRasgo = (typeof VALORES_RASGO)[number];

/** El eje `registro` en el pedido: formal, divulgación o desconocido. */
export type RegistroRasgo = Registro | 'desconocido';

/**
 * Rasgos de forma que distinguen los tonos, ordenados de la ruta más estrecha
 * a la más amplia según `RUTAS`.
 */
export const RASGOS = [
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

export type RasgoId = (typeof RASGOS)[number];

/**
 * Lo que se sabe de una petición antes de elegir categoría y tono.
 *
 * `proposito` es obligatorio para enrutar (§4.1 punto 6). El resto es opcional:
 * omitirlo equivale a `'desconocido'`, nunca a `'no'`.
 */
export type Rasgos = {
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
 *   está activo, como en `comunicacion-formal-impersonal`, que cubre tanto comunicación formal impersonal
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

/** Motivo alternativo cuando un rasgo concreto reclama la ruta (p. ej., `relatoPropio` en `comunicacion-formal-impersonal`). */
export type MotivoEspecifico = {
  rasgo: RasgoId;
  /** Fragmento literal de la misma celda «Cuándo se usa» en la tabla de la entrada. */
  cuando: string;
};

export type Ruta = {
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
export const RUTAS: readonly Ruta[] = [
  {
    tono: 'critica-de-personaje',
    skill: 'critica-de-personaje-writing',
    categoria: 'critica-y-ensayo',
    cuando: 'Análisis de un personaje de ficción',
    ancho: 1,
    exige: [{ rasgo: 'obraDeFiccion' }, { rasgo: 'personaje' }],
    suma: [{ propositos: ['interpretar'] }],
  },
  {
    tono: 'argumentacion-con-adversario',
    skill: 'argumentacion-con-adversario-writing',
    categoria: 'argumentacion',
    cuando: 'Texto que sostiene una tesis contra quien la niega',
    ancho: 2,
    exige: [{ rasgo: 'contraOtraTesis' }, { rasgo: 'adversarioConNombre' }],
    suma: [{ propositos: ['argumentar'] }],
  },
  {
    tono: 'argumentacion-contra-doctrina',
    skill: 'argumentacion-contra-doctrina-writing',
    categoria: 'argumentacion',
    cuando: 'Exposición que sostiene una tesis contra otra',
    ancho: 3,
    exige: [{ rasgo: 'contraOtraTesis', oPropositos: ['argumentar'] }],
    suma: [{ propositos: ['argumentar'] }],
  },
  {
    tono: 'critica-de-epoca',
    skill: 'critica-de-epoca-writing',
    categoria: 'critica-y-ensayo',
    cuando: 'Diagnóstico epocal y ensayo filosófico breve',
    ancho: 4,
    exige: [{ rasgo: 'epocal' }],
    suma: [{ propositos: ['interpretar'] }],
  },
  {
    tono: 'divulgacion-de-fundamentos',
    skill: 'divulgacion-de-fundamentos-writing',
    categoria: 'divulgacion',
    cuando: 'Fundamentos de informática y computación antes que la receta',
    ancho: 5,
    exige: [{ rasgo: 'fundamentos' }],
    suma: [{ rasgo: 'mecanismo' }, { propositos: ['explicar'] }],
  },
  {
    tono: 'instruccion-de-metodo',
    skill: 'instruccion-de-metodo-writing',
    categoria: 'instruccion',
    cuando: 'Texto que le entrega al lector un método para que lo ejecute',
    ancho: 6,
    exige: [{ rasgo: 'metodoPersonal', oPropositos: ['instruir'] }],
    suma: [{ propositos: ['instruir'] }],
  },
  {
    tono: 'divulgacion-para-actuar',
    skill: 'divulgacion-para-actuar-writing',
    categoria: 'divulgacion',
    cuando: 'Divulgación tecnológica y educativa que busca mover a alguien a actuar',
    ancho: 7,
    exige: [{ rasgo: 'mueveAActuar' }, { alguno: ['mecanismo', 'divulgacion'] }],
    suma: [{ propositos: ['explicar', 'informar'] }],
  },
  {
    tono: 'divulgacion-de-mecanismo',
    skill: 'divulgacion-de-mecanismo-writing',
    categoria: 'divulgacion',
    cuando: 'Divulgación técnica de un mecanismo difícil para público general',
    ancho: 8,
    exige: [{ rasgo: 'mecanismo' }, { rasgo: 'divulgacion' }],
    suma: [{ propositos: ['explicar', 'informar'] }],
  },
  {
    tono: 'investigacion-con-evidencia',
    skill: 'investigacion-con-evidencia-writing',
    categoria: 'investigacion',
    cuando: 'Texto que sostiene cada afirmación con evidencia de más de una clase',
    ancho: 9,
    exige: [{ rasgo: 'evidenciaCruzada', oPropositos: ['investigar'] }],
    suma: [{ propositos: ['investigar'] }],
  },
  {
    tono: 'divulgacion-de-actualidad',
    skill: 'divulgacion-de-actualidad-writing',
    categoria: 'divulgacion',
    cuando: 'Texto que parte de un acontecimiento concreto y reciente, que le pone fecha de caducidad',
    ancho: 10,
    exige: [{ rasgo: 'actualidad' }],
    suma: [{ propositos: ['informar', 'explicar'] }],
  },
  {
    tono: 'comunicacion-formal-civica',
    skill: 'comunicacion-formal-civica-writing',
    categoria: 'comunicacion-formal',
    cuando: 'Texto que le explica a una comunidad algo que la afecta, con un autor que firma lo que afirma',
    ancho: 11,
    exige: [{ rasgo: 'comunidadAfectada' }],
    suma: [{ propositos: ['comunicar-formal'] }, { registro: 'formal' }],
  },
  {
    tono: 'divulgacion-por-lo-concreto',
    skill: 'divulgacion-por-lo-concreto-writing',
    categoria: 'divulgacion',
    cuando: 'Texto que le explica algo a un lector que no es del oficio, entrando por algo concreto',
    ancho: 12,
    exige: [{ rasgo: 'divulgacion', oPropositos: ['explicar', 'informar'] }],
    suma: [{ propositos: ['explicar', 'informar'] }],
  },
  {
    tono: 'comunicacion-formal-impersonal',
    skill: 'comunicacion-formal-impersonal-writing',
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
export const RUTA_IDS = RUTAS.map((r) => r.tono);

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

export type Sugerencia = SugerenciaEnrutada | SugerenciaTonoPorDecidir | SugerenciaFueraDeCatalogo;

/** Lee un rasgo de tres valores: si se omitió, vale `'desconocido'`, nunca `'no'`. */
function valorDe(rasgos: Rasgos, id: RasgoId): ValorRasgo {
  return rasgos[id] ?? 'desconocido';
}

/** Valida que `rasgos` traiga `proposito` y que todos los valores pertenezcan a su conjunto cerrado. */
function validarEntrada(rasgos: Rasgos): Proposito {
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
  for (const id of RASGOS) {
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
export function compararCandidatos(a: CandidatoEvaluado, b: CandidatoEvaluado): number {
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
function puntuarCategoria(catId: CategoriaId, rasgos: Rasgos, proposito: Proposito): CandidatoEvaluado {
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
function puntuarRuta(ruta: Ruta, rasgos: Rasgos, proposito: Proposito): CandidatoEvaluado {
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
export function sugerirTono(rasgos: Rasgos): Sugerencia {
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
  const rutasDeCat = RUTAS.filter((r) => r.categoria === catId);
  const candidatosTono = rutasDeCat.map((r) => puntuarRuta(r, rasgos, proposito)).sort(compararCandidatos);
  const elegiblesTono = candidatosTono.filter((c) => c.puntuacion > 0 && c.reclamadoPor.length > 0);
  const ganadorTono = elegiblesTono[0];

  if (!ganadorTono) {
    const cat = CATEGORIAS[catId];
    const tonosDeCategoria = [...cat.tonos];
    const listaTonos = tonosDeCategoria.map((t) => TONES[t]?.skill ?? `${t}-writing`).join(', ');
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

  const ruta = RUTAS.find((r) => r.tono === ganadorTono.id) as Ruta;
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
function rasgosDeRuta(ruta: Ruta): RasgoId[] {
  const todos = [
    ...ruta.exige.flatMap(rasgosDeClausula),
    ...ruta.suma.flatMap(rasgosDeClausula),
    ...(ruta.motivos ?? []).map((m) => m.rasgo),
  ];
  return [...new Set(todos)];
}

/** Rasgos declarados en `RASGOS` que ninguna ruta consulta. */
export function rasgosSinRuta(): string[] {
  const leidos = new Set(RUTAS.flatMap(rasgosDeRuta));
  return RASGOS.filter((r) => !leidos.has(r));
}

/** Un paso que lee un rasgo, con su categoría y el motivo que da. */
export type Lectura = {
  tono: string;
  skill: string;
  categoria: CategoriaId;
  paso: number;
  cuando: string;
  /**
   * Otros rasgos que la misma ruta exige junto a este, agrupados por cláusula:
   * cada grupo interno es una alternativa («a o b»), y los grupos entre sí se
   * exigen juntos («a y (b o c)»).
   */
  con: RasgoId[][];
};

/** Formatea los grupos de rasgos coexigidos para la ayuda del CLI. */
export function formatearCon(con: readonly (readonly RasgoId[])[]): string {
  if (con.length === 0) return '';
  return con
    .map((grupo) => {
      const texto = grupo.join(' o ');
      return con.length > 1 && grupo.length > 1 ? `(${texto})` : texto;
    })
    .join(' y ');
}

/**
 * Las rutas que leen un rasgo de forma, en el orden de `RUTAS`.
 *
 * Sirve para generar la ayuda de `--enrutar` directamente desde el dato, sin
 * prosa duplicada que pueda desincronizarse. Es unaria a propósito: se usa como
 * callback de `map`, que pasa el índice como segundo argumento.
 */
export function rutasQueLeen(rasgo: string): Lectura[] {
  return rutasQueLeenEn(rasgo, RUTAS);
}

/** `rutasQueLeen` sobre unas rutas dadas, para probarla con datos sintéticos. */
export function rutasQueLeenEn(rasgo: string, rutas: readonly Ruta[]): Lectura[] {
  const out: Lectura[] = [];
  for (let i = 0; i < rutas.length; i++) {
    const ruta = rutas[i] as Ruta;
    if (!rasgosDeRuta(ruta).includes(rasgo as RasgoId)) continue;
    const motivo = ruta.motivos?.find((m) => m.rasgo === rasgo);
    const vistos = new Set<string>();
    const con: RasgoId[][] = [];
    for (const c of ruta.exige) {
      let grupo: RasgoId[] = [];
      if ('rasgo' in c && c.rasgo !== rasgo) {
        grupo = [c.rasgo];
      } else if ('alguno' in c && !c.alguno.includes(rasgo as RasgoId)) {
        grupo = [...new Set(c.alguno)];
      }
      if (grupo.length === 0) continue;
      const clave = grupo.join('|');
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      con.push(grupo);
    }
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
export function assertRutas(): void {
  const huerfanas = RUTAS.filter((r) => !TONES[r.tono]).map((r) => r.tono);
  if (huerfanas.length) throw new Error(`rutas sin tono: ${huerfanas.join(', ')}`);

  const faltan = Object.keys(TONES).filter((t) => !RUTA_IDS.includes(t));
  if (faltan.length) throw new Error(`tonos sin ruta: ${faltan.join(', ')}`);

  for (let i = 0; i < RUTAS.length; i++) {
    const ruta = RUTAS[i] as Ruta;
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
    if (i > 0 && ruta.ancho <= (RUTAS[i - 1] as Ruta).ancho) {
      throw new Error(`el campo ancho de ${ruta.tono} (${ruta.ancho}) no crece de estrecho a amplio`);
    }
  }
}
