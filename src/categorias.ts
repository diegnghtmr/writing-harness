// Taxonomía de dos niveles: seis categorías y sus tonos (C33, §2.2, L19–L21).
//
// Cada categoría agrupa tonos existentes por lo que el texto hace por su lector.
// Una categoría o un tono existe solo si tiene corpus (L21): sin corpus no hay
// evaluación ni ajuste fino, y una categoría vacía sería una promesa sin respaldo.
//
// Los tonos se asignan por su id vigente, de modo que un renombre posterior
// solo cambie identificadores sin alterar la estructura de dos niveles.

/**
 * Eje cerrado de propósito principal del pedido (§4.1).
 *
 * Los siete primeros valores corresponden de manera única a una de las seis
 * categorías. «otro» declara un propósito fuera de las seis categorías con
 * corpus, para que el enrutador no caiga silenciosamente en ninguna (D18).
 */
export const PROPOSITOS = [
  'explicar',
  'informar',
  'argumentar',
  'interpretar',
  'instruir',
  'comunicar-formal',
  'investigar',
  'otro',
] as const;

export type Proposito = (typeof PROPOSITOS)[number];

/** Identificadores de las seis categorías con corpus (§2.2). */
export const CATEGORIA_IDS = [
  'divulgacion',
  'argumentacion',
  'critica-y-ensayo',
  'instruccion',
  'comunicacion-formal',
  'investigacion',
] as const;

export type CategoriaId = (typeof CATEGORIA_IDS)[number];

export type Categoria = {
  id: CategoriaId;
  nombre: string;
  /** Qué hace la categoría por el lector. */
  descripcion: string;
  /** Valores cerrados de `proposito` que reclaman esta categoría. */
  propositos: readonly Exclude<Proposito, 'otro'>[];
  /** Rasgos de forma asociados a los tonos de esta categoría. */
  rasgos: readonly string[];
  /** Registro habitual de los tonos de esta categoría. */
  registro: 'formal' | 'divulgacion';
  /**
   * Estrechez para el desempate determinista (menor = más estrecha),
   * alineada con el orden histórico de `RUTAS`.
   */
  ancho: number;
  /** Tonos de esta categoría por su identificador vigente. */
  tonos: readonly string[];
};

export const CATEGORIAS: Record<CategoriaId, Categoria> = {
  divulgacion: {
    id: 'divulgacion',
    nombre: 'Divulgación',
    descripcion: 'Explica algo a alguien ajeno al oficio.',
    propositos: ['explicar', 'informar'],
    rasgos: ['fundamentos', 'mueveAActuar', 'mecanismo', 'actualidad', 'divulgacion'],
    registro: 'divulgacion',
    ancho: 5,
    tonos: [
      'divulgacion-de-fundamentos',
      'divulgacion-para-actuar',
      'divulgacion-de-mecanismo',
      'divulgacion-de-actualidad',
      'divulgacion-por-lo-concreto',
    ],
  },
  argumentacion: {
    id: 'argumentacion',
    nombre: 'Argumentación',
    descripcion: 'Defiende una idea frente a otra.',
    propositos: ['argumentar'],
    rasgos: ['contraOtraTesis', 'adversarioConNombre'],
    registro: 'formal',
    ancho: 2,
    tonos: ['argumentacion-con-adversario', 'argumentacion-contra-doctrina'],
  },
  'critica-y-ensayo': {
    id: 'critica-y-ensayo',
    nombre: 'Crítica y ensayo',
    descripcion: 'Interpreta una obra, una época o un asunto: el ensayo sobre un tema.',
    propositos: ['interpretar'],
    rasgos: ['obraDeFiccion', 'personaje', 'epocal'],
    registro: 'formal',
    ancho: 1,
    tonos: ['critica-de-personaje', 'critica-de-epoca'],
  },
  instruccion: {
    id: 'instruccion',
    nombre: 'Instrucción',
    descripcion: 'Enseña un método paso a paso.',
    propositos: ['instruir'],
    rasgos: ['metodoPersonal'],
    registro: 'formal',
    ancho: 3,
    tonos: ['instruccion-de-metodo'],
  },
  'comunicacion-formal': {
    id: 'comunicacion-formal',
    nombre: 'Comunicación formal',
    descripcion: 'Cartas, correos, y leyes explicadas al público.',
    propositos: ['comunicar-formal'],
    rasgos: ['comunidadAfectada', 'relatoPropio'],
    registro: 'formal',
    ancho: 6,
    tonos: ['comunicacion-formal-civica', 'comunicacion-formal-impersonal'],
  },
  investigacion: {
    id: 'investigacion',
    nombre: 'Investigación',
    descripcion: 'Informes, tesis y marcos teóricos.',
    propositos: ['investigar'],
    rasgos: ['evidenciaCruzada'],
    registro: 'formal',
    ancho: 4,
    tonos: ['investigacion-con-evidencia'],
  },
};

/** La categoría a la que pertenece un tono por su id vigente, o `undefined` si no existe. */
export function categoriaDeTono(tonoId: string): CategoriaId | undefined {
  for (const id of CATEGORIA_IDS) {
    if (CATEGORIAS[id].tonos.includes(tonoId)) return id;
  }
  return undefined;
}

/** La categoría que reclama un valor de `proposito`, o `undefined` para «otro». */
export function categoriaDeProposito(proposito: Proposito): CategoriaId | undefined {
  if (proposito === 'otro') return undefined;
  for (const id of CATEGORIA_IDS) {
    if (CATEGORIAS[id].propositos.includes(proposito)) return id;
  }
  return undefined;
}

/**
 * Comprueba que categorías y tonos formen una partición exacta y sin huecos.
 *
 * Falla en las dos direcciones: una categoría sin tonos (viola L21), un tono
 * listado en una categoría que no existe o que declara otra, un tono duplicado
 * o huérfano, un tono cuyo `id` difiere de su clave, una categoría sin
 * propósitos o con propósitos inválidos/incompletos, o dos categorías con el
 * mismo propósito o el mismo `ancho`.
 */
export function validarCategorias(
  tones: Record<string, { id: string; categoria: CategoriaId }>,
  categorias: Record<CategoriaId, Categoria> = CATEGORIAS,
): void {
  const vistos = new Map<string, CategoriaId>();
  const propositosVistos = new Map<string, CategoriaId>();
  const anchosVistos = new Map<number, CategoriaId>();
  const propositosValidos = new Set<string>(PROPOSITOS.filter((p) => p !== 'otro'));

  for (const clave of Object.keys(categorias)) {
    if (!CATEGORIA_IDS.includes(clave as CategoriaId)) {
      throw new Error(`la categoría ${clave} no pertenece a CATEGORIA_IDS`);
    }
  }

  for (const id of CATEGORIA_IDS) {
    const cat = categorias[id];
    if (!cat) throw new Error(`falta la categoría ${id}`);
    if (cat.id !== id) throw new Error(`la categoría ${id} declara un id distinto: ${cat.id}`);
    if (cat.tonos.length === 0) {
      throw new Error(`la categoría ${id} no tiene tonos: una categoría existe solo si tiene corpus`);
    }
    if (cat.propositos.length === 0) {
      throw new Error(`la categoría ${id} no declara ningún propósito`);
    }
    if (anchosVistos.has(cat.ancho)) {
      throw new Error(`las categorías ${anchosVistos.get(cat.ancho)} y ${id} comparten ancho ${cat.ancho}`);
    }
    anchosVistos.set(cat.ancho, id);

    for (const prop of cat.propositos) {
      if (!propositosValidos.has(prop)) {
        throw new Error(`la categoría ${id} declara un propósito inválido: ${String(prop)}`);
      }
      if (propositosVistos.has(prop)) {
        throw new Error(`el propósito ${prop} está asignado a ${propositosVistos.get(prop)} y a ${id}`);
      }
      propositosVistos.set(prop, id);
    }

    for (const tonoId of cat.tonos) {
      if (vistos.has(tonoId)) {
        throw new Error(`el tono ${tonoId} aparece en dos categorías: ${vistos.get(tonoId)} y ${id}`);
      }
      const tono = tones[tonoId];
      if (!tono) throw new Error(`la categoría ${id} nombra un tono inexistente: ${tonoId}`);
      if (tono.id !== tonoId) {
        throw new Error(`la clave ${tonoId} declara un id distinto: ${tono.id}`);
      }
      if (tono.categoria !== id) {
        throw new Error(`el tono ${tonoId} declara categoría ${tono.categoria}, pero está listado en ${id}`);
      }
      vistos.set(tonoId, id);
    }
  }

  for (const prop of propositosValidos) {
    if (!propositosVistos.has(prop)) {
      throw new Error(`el propósito ${prop} no está asignado a ninguna categoría`);
    }
  }

  for (const [clave, tono] of Object.entries(tones)) {
    if (tono.id !== clave) {
      throw new Error(`la clave ${clave} declara un id distinto: ${tono.id}`);
    }
    if (!CATEGORIA_IDS.includes(tono.categoria)) {
      throw new Error(
        `el tono ${tono.id} declara la categoría ${String(tono.categoria)}, que no existe. Disponibles: ${CATEGORIA_IDS.join(', ')}`,
      );
    }
    if (!vistos.has(tono.id)) {
      throw new Error(`el tono ${tono.id} no aparece en la lista de tonos de su categoría ${tono.categoria}`);
    }
  }
}
