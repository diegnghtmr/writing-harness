// Volver a juzgar una serie ya publicada, sin correr ningún agente.
//
// Una comprobación nueva o un umbral corregido se validaban gastando otra
// corrida completa: horas y cuota, para ver qué decía el cambio sobre textos
// que ya estaban escritos. Lo que la corrida publicó alcanza para recalcular
// casi todo: la entrada, la salida, la respuesta y la sesión del agente. Lo que
// no se puede mirar después se conserva tal como quedó, marcado: la huella de
// base.docx antes y después de la corrida, el estado de git y de la copia, que
// se borró al publicar, y el aislamiento cuando el veredicto no registra las
// rutas reales del entorno en que corrió. El verificador es el de hoy, que es
// justamente lo que se quiere probar.

import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  corridasPublicadas,
  escribirResumen,
  HISTORIAL,
  leerVeredicto,
  marca,
  mover,
  resumenPrevio,
  suiteDeLaCarpeta,
} from './carpeta.ts';
import {
  advertenciasDelVerificador,
  agenteMidio,
  aislamiento,
  conIdenticas,
  datosConservados,
  datosNuevos,
  errorDelAgente,
  esIgualAEntrada,
  estadoDe,
  extensionRazonable,
  extraerEntrega,
  leerTexto,
  NOMBRES,
  permitidasDe,
  respuestaCorrecta,
  salidaLegible,
  salidasIdenticas,
  sinTerminar,
  skillsDeLaVariante,
  verificadorLimpio,
  type Comprobacion,
  type EntregaExtraida,
} from './comprobaciones.ts';
import { CARPETA_DE_LA_COPIA } from './copia.ts';
import { ErrorDeUso } from './errores.ts';
import { modoDePrompt } from './prompts.ts';
import { celda, claveDeCorrida, codigoDeSalida, type Suite, type Veredicto } from './resumen.ts';
import { huellasDeMix, vigenciaDe, type EstadoDelArnes, type RutasDeLaCorrida } from './traza.ts';
import { lecturasDeSkills, type Transcripcion } from './transcripcion.ts';
import { variantes, type Modo } from './variantes.ts';

/** Lo que la corrida dejó de la sesión del agente. */
export type ArchivosDeLaCorrida = { stdout: string; transcripcion: string | null; log: string | null; stderr: string | null };

export type DependenciasDeReevaluacion = {
  /** El verificador de hoy sobre un archivo, con las opciones dadas. */
  verificar(archivo: string, banderas: readonly string[]): { codigo: number | null; salida: string };
  /** La sesión leída por el lector de su agente, o null si no hay lector para ese agente. */
  parsear(agente: string, variante: string, archivos: ArchivosDeLaCorrida, staging: string): Transcripcion | null;
  ahora(): Date;
  avisar(linea: string): void;
  /** Las rutas del arnés que cambiaron desde un estado anotado, o null si git no lo sabe. Rehace la marca de vigencia del resumen. */
  cambiosDesde(arnes: EstadoDelArnes): string[] | null;
};

/** Cómo estaba una corrida y cómo queda: el estado con las comprobaciones que lo causan. */
export type Cambio = { agente: string; variante: string; modo: Modo; antes: string; despues: string };

/** La carpeta de la corrida, sacada de la ruta de la entrada que dice el prompt. */
function stagingDe(prompt: string): string | null {
  const entrada = /`([^`]*entrada\.md)`/u.exec(prompt)?.[1];
  return entrada === undefined ? null : entrada.replace(/[\\/][^\\/]*$/u, '');
}

const NOTA_SIN_RUTAS =
  'conservada de la corrida: el veredicto no registra las rutas del entorno, así que no se puede comparar desde otra máquina u otro checkout';

const IDENTIDAD_PREVIA = /^salida\.md idéntica byte a byte a la de .+?(?:;\s*además\s+(.+))?$/u;

/**
 * Al reevaluar sin rutas registradas, quita el prefijo de identidad previa de
 * la comprobación 10 para recalcularla con la exención `igualAEntrada`.
 */
function sinIdentidadPrevia(c: Comprobacion): Comprobacion {
  if (c.estado !== 'falla') return c;
  const sufijo = ` (${NOTA_SIN_RUTAS})`;
  const sinNota = c.motivo.endsWith(sufijo) ? c.motivo.slice(0, -sufijo.length) : c.motivo;
  const m = IDENTIDAD_PREVIA.exec(sinNota);
  if (m === null) return c;
  const previo = m[1];
  if (previo === undefined) {
    return {
      numero: 10,
      nombre: NOMBRES[10] ?? '',
      estado: 'pasa',
      motivo: `no se detectó copia entre corridas (${NOTA_SIN_RUTAS})`,
      conservada: true,
    };
  }
  const estado = previo.startsWith('miró los repositorios reales') ? 'aviso' : 'falla';
  return {
    numero: 10,
    nombre: NOMBRES[10] ?? '',
    estado,
    motivo: `${previo}${sufijo}`,
    conservada: true,
  };
}

function identidadDePublicada(dir: string): { huella: string | null; igualAEntrada: boolean } {
  const rutaSalida = join(dir, 'salida.md');
  if (!existsSync(rutaSalida)) return { huella: null, igualAEntrada: false };
  const bytes = new Uint8Array(readFileSync(rutaSalida));
  const leido = leerTexto(bytes);
  const texto = 'texto' in leido ? leido.texto : null;
  const rutaEntrada = join(dir, 'entrada.md');
  const entrada = existsSync(rutaEntrada) ? readFileSync(rutaEntrada, 'utf8') : '';
  return { huella: sha256(bytes), igualAEntrada: esIgualAEntrada(entrada, texto) };
}

const textoNoVacio = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '';

/**
 * Las rutas reales registradas por la corrida en `metadatos.traza.rutas`, o
 * null si el veredicto no las trae completas. Sin ellas, comparar contra las
 * rutas de la máquina actual daría falsos limpios entre sistemas operativos,
 * usuarios o checkouts distintos.
 */
function rutasRegistradas(v: Veredicto): RutasDeLaCorrida | null {
  const r = v.metadatos.traza?.rutas;
  if (
    r === undefined ||
    r === null ||
    !textoNoVacio(r.carpeta) ||
    !textoNoVacio(r.mix) ||
    !Array.isArray(r.reales) ||
    r.reales.length === 0 ||
    !r.reales.every(textoNoVacio)
  ) {
    return null;
  }
  return r;
}

const sha256 = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

type Rejuzgada = {
  modo: Modo;
  comprobaciones: Comprobacion[];
  error: string | null;
  huella: string | null;
  igualAEntrada: boolean;
};

function rejuzgar(
  dir: string,
  agente: string,
  idVariante: string,
  modoFallback: Modo,
  viejo: Veredicto,
  deps: DependenciasDeReevaluacion,
): Rejuzgada | null {
  const leer = (nombre: string) => (existsSync(join(dir, nombre)) ? readFileSync(join(dir, nombre), 'utf8') : null);
  const v = variantes().find((x) => x.id === idVariante);
  const prompt = leer('prompt.txt');
  const modo: Modo = prompt === null ? (viejo.modo ?? modoFallback) : modoDePrompt(prompt);
  const rutas = rutasRegistradas(viejo);
  const staging = (textoNoVacio(rutas?.staging) ? rutas.staging : null) ?? stagingDe(prompt ?? '');
  if (v === undefined || staging === null) {
    deps.avisar(`${agente}/${idVariante}/${modo}: no se reconoce la variante o el prompt; se conserva el veredicto`);
    return null;
  }
  const archivos = { stdout: leer('stdout.txt') ?? '', transcripcion: leer('transcripcion.jsonl'), log: leer('agy.log'), stderr: leer('stderr.txt') };
  const t = deps.parsear(agente, idVariante, archivos, staging);
  if (t === null) {
    deps.avisar(`${agente}/${idVariante}/${modo}: no hay con qué leer la sesión de ${agente}; se conserva el veredicto`);
    return null;
  }
  const separador = staging.includes('\\') ? '\\' : '/';
  const copia = (textoNoVacio(rutas?.copia) ? rutas.copia : null) ?? `${staging}${separador}${CARPETA_DE_LA_COPIA}`;
  const entrada = leer('entrada.md') ?? '';
  let extraida: EntregaExtraida | null = null;
  let bytes: Uint8Array | null = null;
  let texto: string | null = null;
  let comprobacionSalida: Comprobacion;
  let verificacion: { codigo: number | null; salida: string } | null = null;
  if (modo === 'chat') {
    extraida = extraerEntrega(t.respuesta);
    if (extraida.ok) {
      bytes = new Uint8Array(Buffer.from(extraida.texto, 'utf8'));
      texto = extraida.texto;
      comprobacionSalida = salidaLegible(bytes);
      const tmpDir = mkdtempSync(join(tmpdir(), 'pf-reeval-'));
      try {
        const tmpSalida = join(tmpDir, 'salida.md');
        writeFileSync(tmpSalida, bytes);
        verificacion = deps.verificar(tmpSalida, v.banderas);
      } finally {
        rmSync(tmpDir, { recursive: true, force: true });
      }
    } else {
      comprobacionSalida = { numero: 2, nombre: NOMBRES[2] ?? '', estado: 'falla', motivo: extraida.motivo };
    }
  } else {
    const rutaSalida = join(dir, 'salida.md');
    bytes = existsSync(rutaSalida) ? new Uint8Array(readFileSync(rutaSalida)) : null;
    const leido = leerTexto(bytes);
    texto = 'texto' in leido ? leido.texto : null;
    comprobacionSalida = salidaLegible(bytes);
    verificacion = texto === null ? null : deps.verificar(rutaSalida, v.banderas);
  }
  const conservar = (numero: number, nota = 'conservada de la corrida'): Comprobacion => {
    const previa = viejo.comprobaciones.find((c) => c.numero === numero);
    if (previa === undefined) {
      return {
        numero,
        nombre: NOMBRES[numero] ?? '',
        estado: 'sin evaluar',
        motivo: nota === 'conservada de la corrida' ? 'no estaba en el veredicto de la corrida' : `no estaba en el veredicto de la corrida (${nota})`,
        conservada: true,
      };
    }
    const sufijo = ` (${nota})`;
    const motivo = previa.motivo.endsWith(sufijo) ? previa.motivo : `${previa.motivo}${sufijo}`;
    return { ...previa, motivo, conservada: true };
  };
  const lecturas = lecturasDeSkills(t);
  const medidas = [
    conservar(1),
    comprobacionSalida,
    verificadorLimpio(verificacion),
    skillsDeLaVariante(v, lecturas.completas, lecturas.parciales),
    agenteMidio(v, t, { staging, copia }),
    respuestaCorrecta(v, t.respuesta, texto, `${staging}${separador}salida.md`, {
      modo,
      ...(extraida?.ok ? { fuera: extraida.fuera } : {}),
      advertencias: verificacion === null ? [] : advertenciasDelVerificador(verificacion.salida),
      permitidas: permitidasDe(t, { staging, copia }),
    }),
    datosConservados(entrada, texto),
    extensionRazonable(entrada, texto, v.id),
    conservar(9),
    rutas === null
      ? sinIdentidadPrevia(conservar(10, NOTA_SIN_RUTAS))
      : aislamiento(t, { staging, carpeta: rutas.carpeta, mix: rutas.mix, reales: rutas.reales }),
    datosNuevos(entrada, texto),
  ];
  const md = viejo.metadatos as { codigo?: number | null; vencido?: boolean };
  const error = errorDelAgente(t, { codigo: md.codigo ?? 0, vencido: md.vencido ?? false });
  return {
    modo,
    comprobaciones: error === null ? medidas : sinTerminar(medidas, error),
    error,
    huella: bytes === null ? null : sha256(bytes),
    igualAEntrada: esIgualAEntrada(entrada, texto),
  };
}

/**
 * Recalcula cada veredicto publicado en la raíz de `carpeta` y rehace el
 * resumen. Antes de reescribir, lleva el resumen anterior y cada veredicto que
 * reescribe a `historial/<fecha>-reevaluacion/`. Devuelve, por corrida, cómo
 * estaba y cómo queda.
 */
export function reevaluar(
  o: { carpeta: string; mix: string; reales: readonly string[]; conocidos?: readonly string[]; modos?: readonly Modo[] },
  deps: DependenciasDeReevaluacion,
): { suite: Suite; codigo: 0 | 1; cambios: Cambio[] } {
  const todas = corridasPublicadas(o.carpeta);
  if (todas.length === 0) {
    throw new ErrorDeUso(`no hay ningún veredicto.json publicado en ${o.carpeta}: no hay nada que volver a juzgar`);
  }
  const corridas = o.modos === undefined ? todas : todas.filter((c) => o.modos?.includes(c.modo));
  if (corridas.length === 0) {
    throw new ErrorDeUso(
      `no hay corridas publicadas de los modos ${o.modos?.join(', ') ?? ''} en ${o.carpeta}: no hay nada que volver a juzgar`,
    );
  }
  const previo = resumenPrevio(o.carpeta);
  const serieAnterior = typeof previo?.fecha === 'string' ? previo.fecha : null;
  const items = corridas.map((c) => {
    const viejo = leerVeredicto(join(c.dir, 'veredicto.json'), serieAnterior);
    return { ...c, viejo, rejuzgada: rejuzgar(c.dir, c.agente, c.variante, c.modo, viejo, deps) };
  });

  const clave = (x: { agente: string; variante: string; modo: Modo; legacy: boolean }) =>
    x.legacy ? claveDeCorrida({ agente: x.agente, variante: x.variante }) : claveDeCorrida(x);
  const porClave = new Map<string, { clave: string; huella: string | null; igualAEntrada: boolean }>();
  for (const c of todas) {
    const k = clave(c);
    const id = identidadDePublicada(c.dir);
    porClave.set(k, { clave: k, ...id });
  }
  for (const x of items) {
    if (x.rejuzgada === null) continue;
    const k = clave(x);
    porClave.set(k, { clave: k, huella: x.rejuzgada.huella, igualAEntrada: x.rejuzgada.igualAEntrada });
  }
  const iguales = salidasIdenticas([...porClave.values()]);
  const ahora = deps.ahora().toISOString();
  const nuevos = items.map((x) => {
    if (x.rejuzgada === null) return { ...x, nuevo: x.viejo };
    const comprobaciones = x.rejuzgada.comprobaciones.map((c) => (c.numero === 10 ? conIdenticas(c, iguales.get(clave(x)) ?? []) : c));
    const nuevo: Veredicto = {
      ...x.viejo,
      ...(x.legacy ? {} : { modo: x.rejuzgada.modo }),
      estado: x.rejuzgada.error === null ? estadoDe(comprobaciones) : 'error',
      error: x.rejuzgada.error,
      comprobaciones,
      reevaluado: ahora,
    };
    return { ...x, nuevo };
  });

  const historial = join(o.carpeta, HISTORIAL, `${marca(ahora)}-reevaluacion`);
  for (const nombre of ['resumen.md', 'resumen.json']) mover(join(o.carpeta, nombre), join(historial, nombre));
  for (const x of nuevos) {
    if (x.rejuzgada === null) continue;
    const destinoHist = x.legacy
      ? join(historial, x.agente, x.variante, 'veredicto.json')
      : join(historial, x.agente, x.variante, x.modo, 'veredicto.json');
    mover(join(x.dir, 'veredicto.json'), destinoHist);
    writeFileSync(join(x.dir, 'veredicto.json'), `${JSON.stringify(x.nuevo, null, 2)}\n`);
  }

  const base: Pick<Suite, 'fecha' | 'texto' | 'docx'> = {
    fecha: serieAnterior ?? ahora,
    texto: previo?.texto ?? { modo: 'fragmento', palabras: 0, secciones: [] },
    docx: previo?.docx ?? { antes: '', despues: '' },
  };
  const conocidos = o.conocidos ?? [...(previo?.agentes ?? []), ...(previo?.omitidos ?? [])];
  const reunida = suiteDeLaCarpeta(o.carpeta, base, conocidos, serieAnterior);
  const docx = join(o.carpeta, 'base.docx');
  const actual = { mix: huellasDeMix(o.mix), docx: existsSync(docx) ? sha256(readFileSync(docx)) : '' };
  const suite: Suite = { ...reunida, vigencia: vigenciaDe(reunida.veredictos, actual, deps.cambiosDesde) };
  escribirResumen(o.carpeta, suite);
  const cambios = nuevos.map((x) => ({
    agente: x.agente,
    variante: x.variante,
    modo: x.rejuzgada?.modo ?? x.viejo.modo ?? x.modo,
    antes: celda(x.viejo),
    despues: celda(x.nuevo),
  }));
  return { suite, codigo: codigoDeSalida(suite.veredictos), cambios };
}
