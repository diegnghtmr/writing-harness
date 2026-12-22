// Herramienta de medición de línea base en CPU (T10, propuesta §7).
//
//   node scripts/linea-base.ts --dir <carpeta> --manifiesto <archivo.json|csv> [--grupos <g1,g2>] [--json]
//   npm run linea-base -- --dir <carpeta> --manifiesto <archivo.json|csv> [--json]
//
// Sale con 0 al completar la medición. Sale con 2 ante cualquier error de
// entrada (opciones inválidas, manifiesto ausente o mal formado, grupo o tono
// desconocido, archivo ilegible o fuera de UTF-8), imprimiendo `error: ...` en
// la primera línea de stderr.

import { formatearInformeTexto, generarInforme } from './linea-base/informe.ts';
import { leerManifiesto } from './linea-base/manifiesto.ts';

const USAGE = `uso: node scripts/linea-base.ts --dir <carpeta> --manifiesto <archivo.json|csv> [--grupos <g1,g2,...>] [--json]
     node scripts/linea-base.ts <carpeta> --manifiesto <archivo.json|csv> [--grupos <g1,g2,...>] [--json]

Mide en CPU un directorio de textos (.txt/.md) clasificados por un manifiesto
JSON o CSV y genera un informe por archivo y agregado por grupo:
  - errores y advertencias del verificador por 1.000 palabras, por regla;
  - dispersión de longitud de oración (media, DE, CV, P10, mediana, P90);
  - distribuciones P5 y P95 de conectores, punto y coma, dos puntos (/1.000 pal.)
    y tamaño de párrafo en palabras (interpolación lineal R-7);
  - conservación contra original (C30: 0 cambios no autorizados) si el manifiesto
    indica «original»;
  - diversidad léxica MTLD bidireccional (umbral TTR 0,72; McCarthy y Jarvis, 2010);
  - procedencia (commit del arnés, huella sha256 de reglas, versión de Node y
    sha256 de cada archivo de entrada).

Opciones:
  --dir <carpeta>           Directorio con los archivos .txt y .md.
  --manifiesto <archivo>    Manifiesto JSON o CSV con «archivo» y «grupo» (y
                            opcionalmente «tono» y «original»).
  --grupos <g1,g2,...>      Etiquetas de género adicionales permitidas en «grupo».
                            Siempre se admiten los tonos, las categorías y «base».
  --json                    Imprime el informe estructurado en JSON.
  --help, -h                Muestra esta ayuda y sale con 0.`;

type Args = {
  dir?: string;
  manifiesto?: string;
  grupos: string[];
  json: boolean;
  ayuda: boolean;
};

function parsearArgs(argv: readonly string[]): Args {
  let dir: string | undefined;
  let manifiesto: string | undefined;
  const grupos: string[] = [];
  let json = false;
  let ayuda = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string;
    if (arg === '--help' || arg === '-h') {
      ayuda = true;
    } else if (arg === '--json') {
      json = true;
    } else if (arg === '--dir' || arg === '-d') {
      const val = argv[++i];
      if (val === undefined || val.startsWith('-')) {
        throw new Error('--dir necesita una ruta de directorio');
      }
      if (dir !== undefined && dir !== val) {
        throw new Error(`--dir repetido con valores contradictorios: ${dir} y ${val}`);
      }
      dir = val;
    } else if (arg === '--manifiesto' || arg === '-m') {
      const val = argv[++i];
      if (val === undefined || val.startsWith('-')) {
        throw new Error('--manifiesto necesita una ruta de archivo');
      }
      if (manifiesto !== undefined && manifiesto !== val) {
        throw new Error(`--manifiesto repetido con valores contradictorios: ${manifiesto} y ${val}`);
      }
      manifiesto = val;
    } else if (arg === '--grupos') {
      const val = argv[++i];
      if (val === undefined || val.trim() === '' || val.startsWith('-')) {
        throw new Error('--grupos necesita al menos una etiqueta separada por comas');
      }
      for (const g of val.split(',')) {
        const limpio = g.trim();
        if (limpio === '') throw new Error('--grupos no admite etiquetas vacías');
        grupos.push(limpio);
      }
    } else if (arg.startsWith('-')) {
      throw new Error(`opción desconocida: ${arg}`);
    } else {
      if (dir !== undefined && dir !== arg) {
        throw new Error(`directorio repetido con valores contradictorios: ${dir} y ${arg}`);
      }
      dir = arg;
    }
  }

  return { dir, manifiesto, grupos: [...new Set(grupos)], json, ayuda };
}

function main(): void {
  const args = parsearArgs(process.argv.slice(2));
  if (args.ayuda) {
    console.log(USAGE);
    process.exitCode = 0;
    return;
  }
  if (args.dir === undefined) {
    throw new Error('falta el directorio de textos (--dir <carpeta>)');
  }
  if (args.manifiesto === undefined) {
    throw new Error('falta el manifiesto (--manifiesto <archivo>)');
  }

  const manifiesto = leerManifiesto(args.manifiesto, args.dir, args.grupos);
  const informe = generarInforme(manifiesto);

  if (args.json) {
    console.log(JSON.stringify(informe, null, 2));
  } else {
    console.log(formatearInformeTexto(informe));
  }
  process.exitCode = 0;
}

try {
  main();
} catch (err) {
  console.error(`error: ${(err as Error).message}`);
  process.exitCode = 2;
}
