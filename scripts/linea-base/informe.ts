// Agregación por grupo e informes (JSON y texto legible) de la línea base en CPU.

import type { ManifiestoResuelto } from './manifiesto.ts';
import {
  DEFINICIONES_METRICAS,
  METODO_PERCENTIL,
  UMBRAL_MTLD,
  dispersionOraciones,
  medirTexto,
  resumenDistribucion,
  type CategoriasConservacion,
  type DispersionOraciones,
  type MetricasArchivo,
  type MetricasRegla,
  type ResumenDistribucion,
} from './metricas.ts';
import { estadoGitArnes, huellaDeReglas } from './procedencia.ts';

export type ArchivoEnInforme = {
  archivo: string;
  grupo: string;
  tono: string | null;
  original: string | null;
  sha256: string;
  originalSha256: string | null;
  palabras: number;
  parrafos: number;
  verificador: MetricasArchivo['verificador'];
  oraciones: DispersionOraciones;
  tamanoParrafo: ResumenDistribucion;
  rasgos: {
    conectores: number;
    conectoresPorMil: number | null;
    puntoYComa: number;
    puntoYComaPorMil: number | null;
    dosPuntos: number;
    dosPuntosPorMil: number | null;
  };
  mtld: MetricasArchivo['mtld'];
  conservacion: MetricasArchivo['conservacion'];
};

export type MetricasReglaGrupo = MetricasRegla & {
  archivosConHallazgo: number;
};

export type ConservacionGrupo = {
  archivosConOriginal: number;
  archivosAceptados: number;
  cambiosNoAutorizados: number;
  porCategoria: CategoriasConservacion;
  dudosos: number;
  parrafosCambiados: number;
  acepta: boolean;
};

export type ResumenGrupo = {
  grupo: string;
  archivos: number;
  palabrasTotal: number;
  oracionesTotal: number;
  parrafosTotal: number;
  verificador: {
    erroresTotal: number;
    advertenciasTotal: number;
    erroresPorMil: number | null;
    advertenciasPorMil: number | null;
    porRegla: Record<string, MetricasReglaGrupo>;
  };
  oraciones: DispersionOraciones;
  distribuciones: {
    conectoresPorMil: ResumenDistribucion;
    puntoYComaPorMil: ResumenDistribucion;
    dosPuntosPorMil: ResumenDistribucion;
    tamanoParrafo: ResumenDistribucion;
  };
  mtld: ResumenDistribucion;
  conservacion: ConservacionGrupo | null;
};

export type Procedencia = {
  commitArnes: string | null;
  arnesSucio: boolean | null;
  huellaReglas: string;
  versionNode: string;
  manifiesto: {
    ruta: string;
    sha256: string;
  };
  archivos: Record<string, { sha256: string; originalSha256?: string }>;
};

export type InformeLineaBase = {
  esquema: 'linea-base-cpu-v1';
  metodoPercentil: typeof METODO_PERCENTIL;
  umbralMtld: typeof UMBRAL_MTLD;
  definiciones: typeof DEFINICIONES_METRICAS;
  procedencia: Procedencia;
  grupos: Record<string, ResumenGrupo>;
  archivos: ArchivoEnInforme[];
};

type MedidoInterno = {
  info: ArchivoEnInforme;
  largosOracion: number[];
  tamanosParrafo: number[];
};

function tasaPorMil(n: number, palabras: number): number | null {
  return palabras > 0 ? (n * 1000) / palabras : null;
}

function agregarGrupo(grupo: string, lista: readonly MedidoInterno[]): ResumenGrupo {
  let palabrasTotal = 0;
  let parrafosTotal = 0;
  let erroresTotal = 0;
  let advertenciasTotal = 0;
  const largosOracion: number[] = [];
  const tamanosParrafo: number[] = [];
  const conectoresPorArchivo: number[] = [];
  const puntoYComaPorArchivo: number[] = [];
  const dosPuntosPorArchivo: number[] = [];
  const mtldPorArchivo: number[] = [];
  const porReglaMapa = new Map<string, { errores: number; advertencias: number; archivos: number }>();

  let archivosConOriginal = 0;
  let archivosAceptados = 0;
  let cambiosNoAutorizados = 0;
  let dudosos = 0;
  let parrafosCambiados = 0;
  const porCategoria: CategoriasConservacion = {
    cifras: 0,
    fechas: 0,
    unidades: 0,
    nombres: 0,
    citas: 0,
    otros: 0,
  };

  for (const item of lista) {
    const a = item.info;
    palabrasTotal += a.palabras;
    parrafosTotal += a.parrafos;
    erroresTotal += a.verificador.errores;
    advertenciasTotal += a.verificador.advertencias;
    largosOracion.push(...item.largosOracion);
    tamanosParrafo.push(...item.tamanosParrafo);

    if (a.rasgos.conectoresPorMil !== null) conectoresPorArchivo.push(a.rasgos.conectoresPorMil);
    if (a.rasgos.puntoYComaPorMil !== null) puntoYComaPorArchivo.push(a.rasgos.puntoYComaPorMil);
    if (a.rasgos.dosPuntosPorMil !== null) dosPuntosPorArchivo.push(a.rasgos.dosPuntosPorMil);
    if (a.mtld.mtld !== null) mtldPorArchivo.push(a.mtld.mtld);

    for (const [regla, m] of Object.entries(a.verificador.porRegla)) {
      const prev = porReglaMapa.get(regla) ?? { errores: 0, advertencias: 0, archivos: 0 };
      prev.errores += m.errores;
      prev.advertencias += m.advertencias;
      prev.archivos += 1;
      porReglaMapa.set(regla, prev);
    }

    if (a.conservacion !== null) {
      archivosConOriginal++;
      if (a.conservacion.acepta) archivosAceptados++;
      cambiosNoAutorizados += a.conservacion.cambiosNoAutorizados;
      dudosos += a.conservacion.dudosos;
      parrafosCambiados += a.conservacion.parrafosCambiados;
      porCategoria.cifras += a.conservacion.porCategoria.cifras;
      porCategoria.fechas += a.conservacion.porCategoria.fechas;
      porCategoria.unidades += a.conservacion.porCategoria.unidades;
      porCategoria.nombres += a.conservacion.porCategoria.nombres;
      porCategoria.citas += a.conservacion.porCategoria.citas;
      porCategoria.otros += a.conservacion.porCategoria.otros;
    }
  }

  const porRegla: Record<string, MetricasReglaGrupo> = {};
  for (const id of [...porReglaMapa.keys()].sort()) {
    const c = porReglaMapa.get(id)!;
    const total = c.errores + c.advertencias;
    porRegla[id] = {
      errores: c.errores,
      advertencias: c.advertencias,
      total,
      erroresPorMil: tasaPorMil(c.errores, palabrasTotal),
      advertenciasPorMil: tasaPorMil(c.advertencias, palabrasTotal),
      porMil: tasaPorMil(total, palabrasTotal),
      archivosConHallazgo: c.archivos,
    };
  }

  return {
    grupo,
    archivos: lista.length,
    palabrasTotal,
    oracionesTotal: largosOracion.length,
    parrafosTotal,
    verificador: {
      erroresTotal,
      advertenciasTotal,
      erroresPorMil: tasaPorMil(erroresTotal, palabrasTotal),
      advertenciasPorMil: tasaPorMil(advertenciasTotal, palabrasTotal),
      porRegla,
    },
    oraciones: dispersionOraciones(largosOracion),
    distribuciones: {
      conectoresPorMil: resumenDistribucion(conectoresPorArchivo),
      puntoYComaPorMil: resumenDistribucion(puntoYComaPorArchivo),
      dosPuntosPorMil: resumenDistribucion(dosPuntosPorArchivo),
      tamanoParrafo: resumenDistribucion(tamanosParrafo),
    },
    mtld: resumenDistribucion(mtldPorArchivo),
    conservacion:
      archivosConOriginal === 0
        ? null
        : {
            archivosConOriginal,
            archivosAceptados,
            cambiosNoAutorizados,
            porCategoria,
            dudosos,
            parrafosCambiados,
            acepta: cambiosNoAutorizados === 0,
          },
  };
}

/** Genera el informe completo (procedencia, grupos y archivos) para un manifiesto ya validado. */
export function generarInforme(
  manifiesto: ManifiestoResuelto,
  opciones: { repoRoot?: string } = {},
): InformeLineaBase {
  const git = estadoGitArnes(opciones.repoRoot);
  const huellaReglas = huellaDeReglas();

  const medidos: MedidoInterno[] = [];
  const huellasArchivos: Record<string, { sha256: string; originalSha256?: string }> = {};

  for (const e of manifiesto.entradas) {
    const m = medirTexto(e.texto, {
      ...(e.tono !== undefined ? { tone: e.tono } : {}),
      ...(e.originalTexto !== undefined ? { originalText: e.originalTexto } : {}),
    });

    huellasArchivos[e.archivo] = {
      sha256: e.sha256,
      ...(e.originalSha256 !== undefined ? { originalSha256: e.originalSha256 } : {}),
    };

    medidos.push({
      info: {
        archivo: e.archivo,
        grupo: e.grupo,
        tono: e.tono ?? null,
        original: e.original ?? null,
        sha256: e.sha256,
        originalSha256: e.originalSha256 ?? null,
        palabras: m.palabras,
        parrafos: m.parrafos,
        verificador: m.verificador,
        oraciones: m.oraciones,
        tamanoParrafo: m.tamanoParrafo,
        rasgos: {
          conectores: m.rasgos.conectores,
          conectoresPorMil: m.rasgos.conectoresPorMil,
          puntoYComa: m.rasgos.puntoYComa,
          puntoYComaPorMil: m.rasgos.puntoYComaPorMil,
          dosPuntos: m.rasgos.dosPuntos,
          dosPuntosPorMil: m.rasgos.dosPuntosPorMil,
        },
        mtld: m.mtld,
        conservacion: m.conservacion,
      },
      largosOracion: m.largosOracion,
      tamanosParrafo: m.tamanosParrafo,
    });
  }

  const huellasOrdenadas: Record<string, { sha256: string; originalSha256?: string }> = {};
  for (const clave of Object.keys(huellasArchivos).sort()) {
    huellasOrdenadas[clave] = huellasArchivos[clave]!;
  }

  const porGrupo = new Map<string, MedidoInterno[]>();
  for (const item of medidos) {
    const lista = porGrupo.get(item.info.grupo) ?? [];
    lista.push(item);
    porGrupo.set(item.info.grupo, lista);
  }

  const grupos: Record<string, ResumenGrupo> = {};
  for (const nombre of [...porGrupo.keys()].sort()) {
    grupos[nombre] = agregarGrupo(nombre, porGrupo.get(nombre)!);
  }

  return {
    esquema: 'linea-base-cpu-v1',
    metodoPercentil: METODO_PERCENTIL,
    umbralMtld: UMBRAL_MTLD,
    definiciones: DEFINICIONES_METRICAS,
    procedencia: {
      commitArnes: git.commit,
      arnesSucio: git.sucio,
      huellaReglas,
      versionNode: process.version,
      manifiesto: {
        ruta: manifiesto.ruta,
        sha256: manifiesto.sha256,
      },
      archivos: huellasOrdenadas,
    },
    grupos,
    archivos: medidos.map((m) => m.info),
  };
}

function fmt(valor: number | null, dec = 2): string {
  return valor === null ? 'n/a' : valor.toFixed(dec);
}

/** Formatea el informe como texto legible en español neutro y sin raya. */
export function formatearInformeTexto(informe: InformeLineaBase): string {
  const lineas: string[] = [];
  const p = informe.procedencia;

  lineas.push('Línea base en CPU (writing-harness)');
  lineas.push('');
  lineas.push('Procedencia:');
  lineas.push(`  Commit del arnés: ${p.commitArnes ?? 'desconocido'}${p.arnesSucio ? ' (con cambios sin commit)' : ''}`);
  lineas.push(`  Huella de reglas (sha256): ${p.huellaReglas}`);
  lineas.push(`  Versión de Node: ${p.versionNode}`);
  lineas.push(`  Manifiesto: ${p.manifiesto.ruta} (sha256 ${p.manifiesto.sha256.slice(0, 12)})`);
  lineas.push(`  Archivos medidos: ${informe.archivos.length}`);
  lineas.push('');
  lineas.push('Definiciones:');
  lineas.push(`  Percentiles: ${informe.metodoPercentil} (Hyndman y Fan, 1996).`);
  lineas.push('  MTLD: bidireccional estándar, umbral TTR = 0,72 (McCarthy y Jarvis, 2010).');
  lineas.push('  Conservación (C30): 0 cambios no autorizados en cifras, fechas, unidades, nombres y citas.');
  lineas.push('');
  lineas.push('Resumen por grupo:');

  const listaGrupos = Object.values(informe.grupos);
  for (const g of listaGrupos) {
    lineas.push(`  [${g.grupo}] archivos=${g.archivos}, palabras=${g.palabrasTotal}, oraciones=${g.oracionesTotal}, párrafos=${g.parrafosTotal}`);
    lineas.push(
      `    Verificador (/1.000 pal.): errores=${fmt(g.verificador.erroresPorMil)} (${g.verificador.erroresTotal}), advertencias=${fmt(g.verificador.advertenciasPorMil)} (${g.verificador.advertenciasTotal})`,
    );
    lineas.push(
      `    Oraciones (pal.): media=${fmt(g.oraciones.media)}, DE=${fmt(g.oraciones.de)}, CV=${fmt(g.oraciones.cv)}, P10=${fmt(g.oraciones.p10)}, mediana=${fmt(g.oraciones.mediana)}, P90=${fmt(g.oraciones.p90)}`,
    );
    lineas.push(
      `    Distribuciones P5..P95: conectores/1k=${fmt(g.distribuciones.conectoresPorMil.p5)}..${fmt(g.distribuciones.conectoresPorMil.p95)}, punto y coma/1k=${fmt(g.distribuciones.puntoYComaPorMil.p5)}..${fmt(g.distribuciones.puntoYComaPorMil.p95)}, dos puntos/1k=${fmt(g.distribuciones.dosPuntosPorMil.p5)}..${fmt(g.distribuciones.dosPuntosPorMil.p95)}, tamaño párrafo=${fmt(g.distribuciones.tamanoParrafo.p5, 1)}..${fmt(g.distribuciones.tamanoParrafo.p95, 1)}`,
    );
    lineas.push(
      `    MTLD: media=${fmt(g.mtld.media)}, P5=${fmt(g.mtld.p5)}, mediana=${fmt(g.mtld.mediana)}, P95=${fmt(g.mtld.p95)}`,
    );
    if (g.conservacion !== null) {
      const c = g.conservacion;
      lineas.push(
        `    Conservación (C30): cambios=${c.cambiosNoAutorizados} (acepta=${c.acepta ? 'sí' : 'no'}, ${c.archivosAceptados}/${c.archivosConOriginal} archivos), dudosos=${c.dudosos}, párrafos=${c.parrafosCambiados}`,
      );
    }
    const reglas = Object.entries(g.verificador.porRegla).sort(
      (a, b) => b[1].total - a[1].total || a[0].localeCompare(b[0]),
    );
    if (reglas.length > 0) {
      lineas.push('    Reglas observadas (/1.000 pal.):');
      for (const [id, r] of reglas) {
        lineas.push(
          `      ${id}: total=${r.total} (${fmt(r.porMil)}/1k; err=${r.errores}, adv=${r.advertencias}, archivos=${r.archivosConHallazgo})`,
        );
      }
    }
  }

  lineas.push('');
  lineas.push('Detalle por archivo:');
  for (const a of informe.archivos) {
    const cons =
      a.conservacion === null
        ? 'sin original'
        : `cambios=${a.conservacion.cambiosNoAutorizados} (${a.conservacion.acepta ? 'ok' : 'falla'})`;
    lineas.push(
      `  ${a.archivo} [grupo=${a.grupo}, tono=${a.tono ?? 'ninguno'}] pal=${a.palabras}, err/1k=${fmt(a.verificador.erroresPorMil)}, adv/1k=${fmt(a.verificador.advertenciasPorMil)}, orac=${fmt(a.oraciones.media)}±${fmt(a.oraciones.de)} (CV=${fmt(a.oraciones.cv)}), con/1k=${fmt(a.rasgos.conectoresPorMil)}, pyc/1k=${fmt(a.rasgos.puntoYComaPorMil)}, dp/1k=${fmt(a.rasgos.dosPuntosPorMil)}, mtld=${fmt(a.mtld.mtld)}, ${cons}`,
    );
  }

  return lineas.join('\n');
}
