// Una batería de pedidos típicos, para medir a dónde los manda el enrutador de dos pasos.
//
// Son lo que le pide a quien escribe un estudiante, un docente o un oficinista
// de América Latina: correos, cartas, ensayos, informes, guías, publicaciones.
// Los veinticuatro primeros son los de la auditoría independiente que encontró
// camus en once de ellos. Los doce siguientes amplían la mezcla con textos de
// la casa, de la oficina, del colegio y de la universidad.
//
// Los rasgos de cada pedido son los que declararía un agente razonable que lee
// la ayuda de `--enrutar`: lo que el pedido dice, no lo que conviene. No se
// eligieron para mejorar las cifras, y no se cambian para eso. Si una ruta
// cambia y el reparto empeora, se discute la ruta o el diagnóstico, con su
// motivo escrito; nunca los rasgos de un pedido para que el gate vuelva a verde.
//
// La categoría y el tono anotados (o `null` cuando queda fuera de catálogo) son
// los que el enrutador devuelve hoy con esos rasgos, así que la batería es
// además un registro: cuando una ruta cambia, `evals/sesgo.test.ts` dice qué
// pedidos cambiaron.
//
// Vive en un módulo llano, y no dentro del test, porque la leen tres: el gate
// de reparto (`evals/sesgo.test.ts`), el gate de cobertura
// (`evals/cobertura-enrutador.test.ts`) y `scripts/sesgo.ts`. Un archivo de
// test no se importa desde otro.

import { CATEGORIA_IDS, type CategoriaId, type Proposito } from '../src/categorias.ts';
import {
  RASGOS,
  RUTA_IDS,
  type RasgoId,
  type Rasgos,
  type RegistroRasgo,
  type ValorRasgo,
  sugerirTono,
} from '../src/enrutamiento.ts';

export type Rasgo = RasgoId;

export type Pedido = {
  /** Qué se pide, en una línea. */
  pedido: string;
  /** Propósito principal del pedido (obligatorio para enrutar). */
  proposito: Proposito;
  /** Registro esperado del pedido, cuando el pedido lo indica. */
  registro?: RegistroRasgo;
  /** Rasgos de forma con valor explícito (`si`, `no` o `desconocido`). */
  rasgos: Partial<Record<Rasgo, ValorRasgo>>;
  /** Categoría esperada, o `null` si queda fuera de catálogo (D18). */
  categoria: CategoriaId | null;
  /** Tono esperado dentro de esa categoría, o `null` si queda fuera de catálogo (D18). */
  tono: string | null;
};

/** Los veinticuatro de la auditoría, en su orden original. */
const AUDITORIA: readonly Pedido[] = [
  {
    pedido: 'Correo a un profesor para pedirle una prórroga en la entrega de un trabajo',
    proposito: 'comunicar-formal',
    registro: 'formal',
    rasgos: {},
    categoria: 'comunicacion-formal',
    tono: 'comunicacion-formal-impersonal',
  },
  {
    pedido: 'Carta de queja al banco por un cobro duplicado en la tarjeta',
    proposito: 'comunicar-formal',
    registro: 'formal',
    rasgos: { relatoPropio: 'si' },
    categoria: 'comunicacion-formal',
    tono: 'comunicacion-formal-impersonal',
  },
  {
    pedido: 'Carta de presentación para una práctica profesional',
    proposito: 'comunicar-formal',
    registro: 'formal',
    rasgos: {},
    categoria: 'comunicacion-formal',
    tono: 'comunicacion-formal-impersonal',
  },
  {
    pedido: 'Reseña de unos audífonos para un blog',
    proposito: 'explicar',
    registro: 'divulgacion',
    rasgos: { divulgacion: 'si' },
    categoria: 'divulgacion',
    tono: 'divulgacion-por-lo-concreto',
  },
  {
    // Cambio anotado (U10a): camus -> fuera-de-catalogo. Es un relato personal
    // en registro no formal; §4.1 solo incluye en comunicacion-formal el relato
    // propio en registro formal (D18, L21).
    pedido: 'Anécdota del día en que el usuario se perdió en una ciudad que no conocía',
    proposito: 'otro',
    registro: 'divulgacion',
    rasgos: { relatoPropio: 'si' },
    categoria: null,
    tono: null,
  },
  {
    pedido: 'Columna de opinión sobre la inteligencia artificial en los exámenes',
    proposito: 'argumentar',
    rasgos: { contraOtraTesis: 'si' },
    categoria: 'argumentacion',
    tono: 'argumentacion-contra-doctrina',
  },
  {
    // Cambio anotado (U10a): camus -> fonda (divulgacion). Antes caía por
    // descarte en camus con rasgos vacíos; su propósito es explicar material de
    // clase.
    pedido: 'Resumen de una clase de estadística',
    proposito: 'explicar',
    rasgos: {},
    categoria: 'divulgacion',
    // PORQUE (T40 a): por-lo-concreto exige divulgacion=si; sin ese rasgo la categoría queda en tono por decidir.
    tono: null,
  },
  {
    pedido: 'Instrucciones para instalar Python',
    proposito: 'instruir',
    rasgos: { metodoPersonal: 'si' },
    categoria: 'instruccion',
    tono: 'instruccion-de-metodo',
  },
  {
    pedido: 'Explicación de cómo funcionan las vacunas, para público general',
    proposito: 'explicar',
    registro: 'divulgacion',
    rasgos: { mecanismo: 'si', divulgacion: 'si' },
    categoria: 'divulgacion',
    tono: 'divulgacion-de-mecanismo',
  },
  {
    // Cambio anotado (U10a): camus -> fuera-de-catalogo. Antes caía por descarte
    // en camus con rasgos vacíos; la oratoria ceremonial no corresponde a ninguna
    // de las seis categorías con corpus (D18, L21).
    pedido: 'Discurso para la ceremonia de grado',
    proposito: 'otro',
    registro: 'formal',
    rasgos: {},
    categoria: null,
    tono: null,
  },
  {
    // Cambio anotado (U10a): camus -> fonda (divulgacion). Con la regla
    // corregida de freddy, `mueveAActuar` sin `mecanismo` ni `divulgacion` no
    // abre freddy; por propósito `informar`, dentro de divulgacion corresponde
    // fonda.
    pedido: 'Publicación en redes para convocar a una jornada de donación de sangre',
    proposito: 'informar',
    registro: 'divulgacion',
    rasgos: { mueveAActuar: 'si' },
    categoria: 'divulgacion',
    // PORQUE (T40 a): por-lo-concreto exige divulgacion=si; sin ese rasgo la categoría queda en tono por decidir.
    tono: null,
  },
  {
    pedido: 'Entrada de blog sobre hábitos de estudio',
    proposito: 'instruir',
    rasgos: { metodoPersonal: 'si' },
    categoria: 'instruccion',
    tono: 'instruccion-de-metodo',
  },
  {
    pedido: 'Resumen de una noticia reciente',
    proposito: 'informar',
    registro: 'divulgacion',
    rasgos: { actualidad: 'si' },
    categoria: 'divulgacion',
    tono: 'divulgacion-de-actualidad',
  },
  {
    pedido: 'Ensayo sobre un personaje de una novela',
    proposito: 'interpretar',
    rasgos: { obraDeFiccion: 'si', personaje: 'si' },
    categoria: 'critica-y-ensayo',
    tono: 'critica-de-personaje',
  },
  {
    pedido: 'Ensayo que refuta a un autor con nombre propio',
    proposito: 'argumentar',
    rasgos: { contraOtraTesis: 'si', adversarioConNombre: 'si' },
    categoria: 'argumentacion',
    tono: 'argumentacion-con-adversario',
  },
  {
    pedido: 'Crítica de la asistencia obligatoria a clase',
    proposito: 'argumentar',
    rasgos: { contraOtraTesis: 'si' },
    categoria: 'argumentacion',
    tono: 'argumentacion-contra-doctrina',
  },
  {
    pedido: 'Informe de investigación que cruza encuestas y entrevistas',
    proposito: 'investigar',
    rasgos: { evidenciaCruzada: 'si' },
    categoria: 'investigacion',
    tono: 'investigacion-con-evidencia',
  },
  {
    pedido: 'Tutorial de recursión',
    proposito: 'explicar',
    rasgos: { fundamentos: 'si' },
    categoria: 'divulgacion',
    tono: 'divulgacion-de-fundamentos',
  },
  {
    pedido: 'Explicación de los derechos de los inquilinos para los vecinos',
    proposito: 'comunicar-formal',
    rasgos: { comunidadAfectada: 'si' },
    categoria: 'comunicacion-formal',
    tono: 'comunicacion-formal-civica',
  },
  {
    pedido: 'Ensayo sobre la cultura del agotamiento',
    proposito: 'interpretar',
    rasgos: { epocal: 'si' },
    categoria: 'critica-y-ensayo',
    tono: 'critica-de-epoca',
  },
  {
    pedido: 'Acta de una reunión del consejo estudiantil',
    proposito: 'comunicar-formal',
    registro: 'formal',
    rasgos: {},
    categoria: 'comunicacion-formal',
    tono: 'comunicacion-formal-impersonal',
  },
  {
    pedido: 'Texto para convencer a los compañeros de curso de ir a votar',
    proposito: 'comunicar-formal',
    rasgos: { mueveAActuar: 'si', comunidadAfectada: 'si' },
    categoria: 'comunicacion-formal',
    tono: 'comunicacion-formal-civica',
  },
  {
    pedido: 'La inflación después de la subida de las tasas de interés de esta semana',
    proposito: 'informar',
    rasgos: { actualidad: 'si' },
    categoria: 'divulgacion',
    tono: 'divulgacion-de-actualidad',
  },
  {
    // Cambio anotado (U10a): camus -> critica-y-ensayo (tono-por-decidir). Antes
    // caía por descarte en camus con rasgos vacíos; con propósito `interpretar`
    // y `personaje: 'no'`, `epocal: 'no'`, conserva su categoría y queda con tono
    // por decidir para preguntar al usuario (D18).
    pedido: 'Reflexión sobre una lectura de filosofía',
    proposito: 'interpretar',
    rasgos: { obraDeFiccion: 'no', personaje: 'no', epocal: 'no' },
    categoria: 'critica-y-ensayo',
    tono: null,
  },
];

/** La ampliación: tres de la oficina, tres de la casa, tres del colegio y tres de la universidad. */
const AMPLIACION: readonly Pedido[] = [
  {
    pedido: 'Memorando a la gerencia para pedir dos computadores nuevos para el área de contabilidad',
    proposito: 'comunicar-formal',
    registro: 'formal',
    rasgos: {},
    categoria: 'comunicacion-formal',
    tono: 'comunicacion-formal-impersonal',
  },
  {
    pedido: 'Instructivo para que los empleados nuevos pidan vacaciones en la plataforma de recursos humanos',
    proposito: 'instruir',
    rasgos: { metodoPersonal: 'si' },
    categoria: 'instruccion',
    tono: 'instruccion-de-metodo',
  },
  {
    pedido: 'Hilo para redes sobre la reforma pensional aprobada ayer y lo que cambia para los trabajadores',
    proposito: 'informar',
    rasgos: { actualidad: 'si', comunidadAfectada: 'si' },
    categoria: 'divulgacion',
    tono: 'divulgacion-de-actualidad',
  },
  {
    pedido: 'Reclamación a una aseguradora que se niega a cubrir el choque del carro del usuario',
    proposito: 'comunicar-formal',
    registro: 'formal',
    rasgos: { relatoPropio: 'si' },
    categoria: 'comunicacion-formal',
    tono: 'comunicacion-formal-impersonal',
  },
  {
    pedido: 'Explicación para los vecinos del edificio de por qué subió la cuota de administración y en qué se gasta',
    proposito: 'comunicar-formal',
    rasgos: { comunidadAfectada: 'si' },
    categoria: 'comunicacion-formal',
    tono: 'comunicacion-formal-civica',
  },
  {
    pedido: 'Entrada del blog del colegio que les explica a los padres qué es la dislexia, a partir de un caso de clase',
    proposito: 'explicar',
    registro: 'divulgacion',
    rasgos: { divulgacion: 'si' },
    categoria: 'divulgacion',
    tono: 'divulgacion-por-lo-concreto',
  },
  {
    // Cambio anotado (U10a): camus -> critica-y-ensayo (tono-por-decidir). Antes
    // `obraDeFiccion` sin `personaje` caía por descarte en camus; con propósito
    // `interpretar` y `personaje: 'no'`, `epocal: 'no'`, conserva su categoría y
    // queda con tono por decidir para preguntar al usuario (D18).
    pedido: 'Reseña de una película para la clase de cine, sobre la película entera y no sobre un personaje',
    proposito: 'interpretar',
    rasgos: { obraDeFiccion: 'si', personaje: 'no', epocal: 'no' },
    categoria: 'critica-y-ensayo',
    tono: null,
  },
  {
    pedido: 'Texto para la cartelera del colegio que explica qué pasa con el plástico en el relleno sanitario y pide reciclar',
    proposito: 'explicar',
    registro: 'divulgacion',
    rasgos: { mueveAActuar: 'si', divulgacion: 'si' },
    categoria: 'divulgacion',
    tono: 'divulgacion-para-actuar',
  },
  {
    pedido: 'Guion de un video para explicarles a estudiantes de colegio cómo funciona el GPS',
    proposito: 'explicar',
    registro: 'divulgacion',
    rasgos: { mecanismo: 'si', divulgacion: 'si' },
    categoria: 'divulgacion',
    tono: 'divulgacion-de-mecanismo',
  },
  {
    // Cambio anotado (U10a): camus -> triangulacion (investigacion). Antes caía
    // por descarte en camus con rasgos vacíos; §2.2 asigna tesis y marcos
    // teóricos a la categoría investigacion, cuyo tono es investigacion-con-evidencia.
    pedido: 'Introducción del primer capítulo de una tesis de derecho sobre la prescripción de las deudas',
    proposito: 'investigar',
    registro: 'formal',
    rasgos: {},
    categoria: 'investigacion',
    tono: 'investigacion-con-evidencia',
  },
  {
    pedido: 'Explicación para la clase de programación de cómo funciona por dentro una tabla hash',
    proposito: 'explicar',
    rasgos: { fundamentos: 'si', mecanismo: 'si' },
    categoria: 'divulgacion',
    tono: 'divulgacion-de-fundamentos',
  },
  {
    pedido: 'Informe de un proyecto de aula que cruza una encuesta a los estudiantes con sus notas para explicar la deserción',
    proposito: 'investigar',
    rasgos: { evidenciaCruzada: 'si' },
    categoria: 'investigacion',
    tono: 'investigacion-con-evidencia',
  },
];

export const PEDIDOS: readonly Pedido[] = [...AUDITORIA, ...AMPLIACION];

/** Los rasgos de un pedido con la forma que recibe el enrutador. */
export function rasgosDe(p: Pedido): Rasgos {
  return {
    proposito: p.proposito,
    ...(p.registro !== undefined ? { registro: p.registro } : {}),
    ...p.rasgos,
  };
}

/** Etiqueta usada en el reparto para los pedidos fuera de catálogo. */
export const FUERA_DE_CATALOGO = 'fuera-de-catalogo';

/** Etiqueta usada en el reparto por tono para los pedidos con categoría reclamada y tono por decidir. */
export const TONO_POR_DECIDIR = 'tono-por-decidir';

/** Cuántos pedidos le tocan a un tono (o a tono-por-decidir / fuera-de-catalogo), qué parte de la batería son y cuáles. */
export type Fila = { tono: string; cuenta: number; porcentaje: number; pedidos: string[] };

/** Cuántos pedidos le tocan a una categoría (o a fuera-de-catalogo). */
export type FilaCategoria = { categoria: string; cuenta: number; porcentaje: number; pedidos: string[] };

/**
 * El reparto de una batería entre los tonos, según lo que responde el enrutador.
 *
 * Cuenta lo que devuelve `sugerirTono` y no el tono anotado: si contara lo
 * anotado, los diagnósticos vigilarían la batería y no el enrutador. Trae todos
 * los tonos de `RUTA_IDS`, más `tono-por-decidir` y `fuera-de-catalogo`,
 * ordenados de más a menos y, en los empates, en el orden de `RUTA_IDS` (con
 * `tono-por-decidir` y `fuera-de-catalogo` al final).
 */
export function reparto(pedidos: readonly Pedido[] = PEDIDOS): Fila[] {
  const porTono = new Map<string, string[]>([
    ...RUTA_IDS.map((tono) => [tono, []] as [string, string[]]),
    [TONO_POR_DECIDIR, []],
    [FUERA_DE_CATALOGO, []],
  ]);
  for (const p of pedidos) {
    const s = sugerirTono(rasgosDe(p));
    const clave =
      s.destino === 'enrutado'
        ? s.tono
        : s.destino === 'tono-por-decidir'
          ? TONO_POR_DECIDIR
          : FUERA_DE_CATALOGO;
    porTono.get(clave)?.push(p.pedido);
  }
  const total = pedidos.length;
  return [...porTono]
    .map(([tono, lista]) => ({
      tono,
      cuenta: lista.length,
      porcentaje: total === 0 ? 0 : Math.round((lista.length / total) * 100),
      pedidos: lista,
    }))
    .sort((a, b) => b.cuenta - a.cuenta);
}

/** El reparto de una batería por categoría (incluye `tono-por-decidir` en su categoría, más `fuera-de-catalogo`). */
export function repartoPorCategoria(pedidos: readonly Pedido[] = PEDIDOS): FilaCategoria[] {
  const porCat = new Map<string, string[]>([
    ...CATEGORIA_IDS.map((cat) => [cat, []] as [string, string[]]),
    [FUERA_DE_CATALOGO, []],
  ]);
  for (const p of pedidos) {
    const s = sugerirTono(rasgosDe(p));
    const clave = s.categoria !== null ? s.categoria : FUERA_DE_CATALOGO;
    porCat.get(clave)?.push(p.pedido);
  }
  const total = pedidos.length;
  return [...porCat]
    .map(([categoria, lista]) => ({
      categoria,
      cuenta: lista.length,
      porcentaje: total === 0 ? 0 : Math.round((lista.length / total) * 100),
      pedidos: lista,
    }))
    .sort((a, b) => b.cuenta - a.cuenta);
}

/** Comprueba que los nombres de rasgos usados en un pedido existan en `RASGOS`. */
export function rasgosDesconocidosDe(p: Pedido): string[] {
  return Object.keys(p.rasgos).filter((r) => !(RASGOS as readonly string[]).includes(r));
}
