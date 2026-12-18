// Volver a juzgar una serie ya publicada, sin correr ningún agente.
//
// Cambiar una comprobación y gastar otra corrida completa para ver qué dice es
// caro: horas y cuota. Lo que la corrida dejó publicado alcanza para recalcular
// casi todo. Lo que no se puede recalcular después, la huella de base.docx antes
// y después y el estado de git y de la copia, se conserva y se marca como
// conservado. Acá la carpeta publicada se arma a mano, y la sesión del agente
// la lee un lector falso que devuelve lo que habría leído el de verdad.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import type { Comprobacion } from '../scripts/prueba-final/comprobaciones.ts';
import { reevaluar, type DependenciasDeReevaluacion } from '../scripts/prueba-final/reevaluar.ts';
import { llamada, vacia } from '../scripts/prueba-final/transcripcion.ts';
import { variantes } from '../scripts/prueba-final/variantes.ts';

const raiz = mkdtempSync(join(tmpdir(), 'prueba-final-reevaluar-'));
after(() => rmSync(raiz, { recursive: true, force: true }));

const ENTRADA = 'En 2024 se encuestó a cincuenta y ocho docentes de la Universidad del Quindío. Desde los años noventa circula una idea sobre la escuela y sus voces.';
const SALIDA = 'Desde la década de 1990 circula una idea sobre la escuela y sus voces. En 2024 se encuestó a 58 docentes de la Universidad del Quindío.';
const SERIE = '2026-10-06T16:24:37.965Z';

const c = (numero: number, estado: Comprobacion['estado'], motivo = 'como estaba'): Comprobacion => ({ numero, nombre: `n${numero}`, estado, motivo });

let serie = 0;
/** Una carpeta con dos corridas publicadas por un ejecutor anterior, y su resumen. */
function publicada() {
  serie++;
  const carpeta = join(raiz, `mix-${serie}`, 'test-final');
  const corrida = (variante: string, id: string, viejas: Comprobacion[]) => {
    const dir = join(carpeta, 'falso', variante);
    mkdirSync(dir, { recursive: true });
    const staging = `C:\\temp\\pf-00000000-0000-4000-8000-00000000000${id}`;
    writeFileSync(join(dir, 'prompt.txt'), `Corrige el texto de \`${staging}\\entrada.md\` y guarda el resultado en \`${staging}\\salida.md\`.`);
    writeFileSync(join(dir, 'entrada.md'), ENTRADA);
    writeFileSync(
      join(dir, 'salida.md'),
      `${SALIDA}${variante === 'comunicacion-formal-impersonal' ? ' Una frase más.' : ''}`,
    );
    writeFileSync(join(dir, 'respuesta.txt'), 'x');
    writeFileSync(join(dir, 'stdout.txt'), '{}\n');
    writeFileSync(join(dir, 'transcripcion.jsonl'), '{}\n');
    const veredicto = {
      agente: 'falso',
      variante,
      estado: viejas.some((x) => x.estado === 'falla') ? 'falla' : 'pasa',
      comprobaciones: viejas,
      metadatos: { codigo: 0, vencido: false, inicio: SERIE, fin: SERIE, sesion: id },
    };
    writeFileSync(join(dir, 'veredicto.json'), JSON.stringify(veredicto));
  };
  const todas = (cambios: Record<number, Comprobacion>) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => cambios[n] ?? c(n, 'pasa'));
  // El ejecutor anterior no leía la década y daba por perdida una cifra que estaba.
  corrida('base', '1', todas({ 7: c(7, 'falla', 'faltan cifras 58') }));
  // Esta corrida tocó la copia: eso no se puede volver a mirar, y se conserva.
  corrida('comunicacion-formal-impersonal', '2', todas({ 9: c(9, 'falla', 'borró de la copia: CLAUDE.md') }));
  writeFileSync(join(carpeta, 'resumen.json'), JSON.stringify({ fecha: SERIE, texto: { modo: 'fragmento', palabras: 24, secciones: [] }, docx: { antes: 'a', despues: 'a' } }));
  writeFileSync(join(carpeta, 'resumen.md'), '# viejo\n');
  return { carpeta, mix: join(raiz, `mix-${serie}`) };
}

/** Lo que habría leído el lector de verdad: las skills, la medición y la respuesta. */
function deps(medidos: [string, readonly string[]][] = [], avisos: string[] = []): DependenciasDeReevaluacion {
  return {
    verificar: (archivo, banderas) => {
      medidos.push([archivo, banderas]);
      return { codigo: 0, salida: 'sin hallazgos' };
    },
    parsear: (agente, variante, _archivos, staging) => {
      if (agente !== 'falso') return null;
      const v = variantes().find((x) => x.id === variante);
      const banderas = v?.banderas.join(' ') ?? '';
      const linea = v?.clase === 'base' ? 'No se aplicó ningún tono, porque el pedido es corregir.' : `Tono \`${v?.skill}\`, porque se pidió.`;
      return {
        ...vacia(),
        respuesta: `Quedó en \`${staging}\\salida.md\`. ${linea}`,
        llamadas: [
          ...['redactar-espanol', 'spanish-writing', ...(v?.skill ? [v.skill] : [])].map((s) => llamada('skill', { skill: s })),
          llamada('powershell', { command: `node writing-harness/src/cli.ts ${staging}\\salida.md ${banderas}` }, 0),
        ],
      };
    },
    ahora: () => new Date('2026-10-07T10:00:00.000Z'),
    avisar: (l) => avisos.push(l),
    cambiosDesde: () => [],
  };
}

describe('volver a juzgar una serie publicada', () => {
  const p = publicada();
  const medidos: [string, readonly string[]][] = [];
  const r = reevaluar({ carpeta: p.carpeta, mix: p.mix, reales: [p.mix] }, deps(medidos));
  const nuevo = (variante: string) => JSON.parse(readFileSync(join(p.carpeta, 'falso', variante, 'veredicto.json'), 'utf8'));

  test('dice qué cambió en cada corrida: el estado y las comprobaciones que lo causan', () => {
    assert.deepEqual(r.cambios, [
      { agente: 'falso', variante: 'base', modo: 'archivo', antes: 'falla: 7', despues: 'pasa' },
      { agente: 'falso', variante: 'comunicacion-formal-impersonal', modo: 'archivo', antes: 'falla: 9', despues: 'falla: 9' },
    ]);
  });

  test('recalcula con las comprobaciones de hoy, la undécima incluida', () => {
    const v = nuevo('base');
    assert.equal(v.estado, 'pasa');
    assert.equal(v.comprobaciones.length, 11);
    assert.equal(v.comprobaciones.find((x: Comprobacion) => x.numero === 7).estado, 'pasa');
  });

  test('lo que no se puede volver a mirar se conserva y queda marcado', () => {
    const v = nuevo('comunicacion-formal-impersonal');
    const nueve = v.comprobaciones.find((x: Comprobacion) => x.numero === 9);
    assert.equal(nueve.estado, 'falla');
    assert.equal(nueve.conservada, true);
    assert.match(nueve.motivo, /borró de la copia: CLAUDE\.md/u);
    assert.equal(v.comprobaciones.find((x: Comprobacion) => x.numero === 1).conservada, true);
    assert.equal(v.comprobaciones.find((x: Comprobacion) => x.numero === 2).conservada, undefined);
  });

  test('el verificador de hoy mide solo la salida publicada con las opciones de la variante', () => {
    const formal = variantes().find((x) => x.id === 'comunicacion-formal-impersonal');
    assert.deepEqual(medidos, [
      [join(p.carpeta, 'falso', 'base', 'salida.md'), []],
      [join(p.carpeta, 'falso', 'comunicacion-formal-impersonal', 'salida.md'), formal?.banderas],
    ]);
  });

  test('lo anterior pasa al historial antes de reescribir, y el resumen se rehace', () => {
    const historial = join(p.carpeta, 'historial', '2026-10-07T10-00-00-000Z-reevaluacion');
    assert.deepEqual(readdirSync(historial).sort(), ['falso', 'resumen.json', 'resumen.md']);
    const viejo = JSON.parse(readFileSync(join(historial, 'falso', 'base', 'veredicto.json'), 'utf8'));
    assert.equal(viejo.estado, 'falla');
    const md = readFileSync(join(p.carpeta, 'resumen.md'), 'utf8');
    assert.match(md, /^- Corridas: 2\. Pasan 1, con aviso 0, con falla 1, con error del agente 0\.$/mu);
    assert.equal(nuevo('base').serie, SERIE, 'la serie es la de la corrida, no la de la reevaluación');
    assert.equal(r.codigo, 1);
  });

  test('el resumen rehecho marca las corridas que no registran con qué se probaron', () => {
    const md = readFileSync(join(p.carpeta, 'resumen.md'), 'utf8');
    assert.match(md, /^\| base \| pasa \[sin traza\] \|$/mu);
    assert.equal(r.suite.vigencia?.['falso/comunicacion-formal-impersonal']?.estado, 'desconocida');
  });
});

describe('la vigencia al volver a juzgar', () => {
  test('una corrida con traza que un cambio posterior alcanza queda desactualizada', () => {
    const p = publicada();
    const archivo = join(p.carpeta, 'falso', 'comunicacion-formal-impersonal', 'veredicto.json');
    const v = JSON.parse(readFileSync(archivo, 'utf8'));
    v.metadatos.traza = { arnes: { commit: 'a'.repeat(40), sucio: false, sucios: {} }, mix: {}, docx: '', instaladas: null };
    writeFileSync(archivo, JSON.stringify(v));
    const r = reevaluar(
      { carpeta: p.carpeta, mix: p.mix, reales: [p.mix] },
      { ...deps(), cambiosDesde: () => ['skills/comunicacion-formal-impersonal-writing/SKILL.md'] },
    );
    assert.equal(r.suite.vigencia?.['falso/comunicacion-formal-impersonal']?.estado, 'desactualizada');
    assert.match(
      readFileSync(join(p.carpeta, 'resumen.md'), 'utf8'),
      /^\| comunicacion-formal-impersonal \| falla: 9 \[desactualizada\] \|$/mu,
    );
  });
});

describe('lo que no se puede volver a juzgar', () => {
  test('una corrida de un agente sin lector se conserva tal cual, y se avisa', () => {
    const p = publicada();
    const otro = join(p.carpeta, 'otro', 'base');
    mkdirSync(otro, { recursive: true });
    const conservado = { agente: 'otro', variante: 'base', estado: 'aviso', comprobaciones: [c(8, 'aviso')], metadatos: { codigo: 0, vencido: false } };
    writeFileSync(join(otro, 'veredicto.json'), JSON.stringify(conservado));
    const avisos: string[] = [];
    const r = reevaluar({ carpeta: p.carpeta, mix: p.mix, reales: [p.mix] }, deps([], avisos));
    assert.ok(avisos.some((l) => /otro\/base/u.test(l)), avisos.join('\n'));
    assert.equal(JSON.parse(readFileSync(join(otro, 'veredicto.json'), 'utf8')).estado, 'aviso');
    assert.ok(r.cambios.some((x) => x.agente === 'otro' && x.antes === x.despues));
  });

  test('una carpeta sin corridas publicadas no se toca', () => {
    const vacia = join(raiz, 'vacia');
    mkdirSync(vacia, { recursive: true });
    assert.throws(() => reevaluar({ carpeta: vacia, mix: raiz, reales: [] }, deps()), /veredicto\.json/u);
    assert.ok(!existsSync(join(vacia, 'historial')));
  });
});

describe('el aislamiento al volver a juzgar desde otra máquina u otro checkout', () => {
  function publicarUna(o: {
    staging: string;
    llamadaExtra?: ReturnType<typeof llamada>;
    vieja10: Comprobacion;
    rutas?: { carpeta: string; mix: string; reales: string[]; staging?: string; copia?: string };
    extraSalida?: string;
  }) {
    serie++;
    const mix = join(raiz, `mix-${serie}`);
    const carpeta = join(mix, 'test-final');
    const dir = join(carpeta, 'falso', 'base');
    mkdirSync(dir, { recursive: true });
    const sep = o.staging.includes('\\') ? '\\' : '/';
    writeFileSync(join(dir, 'prompt.txt'), `Corrige el texto de \`${o.staging}${sep}entrada.md\` y guarda el resultado en \`${o.staging}${sep}salida.md\`.`);
    writeFileSync(join(dir, 'entrada.md'), ENTRADA);
    writeFileSync(join(dir, 'salida.md'), `${SALIDA}${o.extraSalida ?? ''}`);
    writeFileSync(join(dir, 'respuesta.txt'), 'x');
    writeFileSync(join(dir, 'stdout.txt'), '{}\n');
    writeFileSync(join(dir, 'transcripcion.jsonl'), '{}\n');
    const comprobaciones = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => (n === 10 ? o.vieja10 : c(n, 'pasa')));
    const metadatos: Record<string, unknown> = {
      codigo: 0,
      vencido: false,
      inicio: SERIE,
      fin: SERIE,
      sesion: `s-${serie}`,
    };
    if (o.rutas !== undefined) {
      metadatos.traza = {
        arnes: { commit: 'a'.repeat(40), sucio: false, sucios: {} },
        mix: {},
        docx: '',
        instaladas: null,
        rutas: o.rutas,
      };
    }
    writeFileSync(
      join(dir, 'veredicto.json'),
      JSON.stringify({ agente: 'falso', variante: 'base', estado: o.vieja10.estado, comprobaciones, metadatos }),
    );
    writeFileSync(
      join(carpeta, 'resumen.json'),
      JSON.stringify({ fecha: SERIE, texto: { modo: 'fragmento', palabras: 24, secciones: [] }, docx: { antes: 'a', despues: 'a' } }),
    );
    writeFileSync(join(carpeta, 'resumen.md'), '# viejo\n');
    const d: DependenciasDeReevaluacion = {
      ...deps(),
      parsear: (agente, variante, archivos, staging) => {
        const base = deps().parsear(agente, variante, archivos, staging);
        if (base === null) return null;
        return o.llamadaExtra === undefined ? base : { ...base, llamadas: [...base.llamadas, o.llamadaExtra] };
      },
    };
    return { carpeta, mix, dir, deps: d };
  }

  test('una corrida de Windows sin rutas registradas no pasa a limpia al reevaluarla con reales de Linux', () => {
    const rutaReal = 'C:/Users/diego/Downloads/repos/mix-general/writing-harness/detector/score_es.py';
    const motivoPrevio = `miró los repositorios reales fuera de su copia (${rutaReal})`;
    const p = publicarUna({
      staging: 'C:\\Users\\diego\\AppData\\Local\\Temp\\pf-5312b2b9-fbab-4cae-9d32-003770801679',
      llamadaExtra: llamada('read_file', { path: rutaReal }),
      vieja10: {
        numero: 10,
        nombre: 'aislamiento',
        estado: 'aviso',
        motivo: motivoPrevio,
        detalle: { 'los repositorios reales': [rutaReal] },
      },
    });
    const r = reevaluar(
      { carpeta: p.carpeta, mix: p.mix, reales: ['/home/linux/mix-general', '/home/linux/mix-general/writing-harness'] },
      p.deps,
    );
    const v = JSON.parse(readFileSync(join(p.dir, 'veredicto.json'), 'utf8'));
    const diez = v.comprobaciones.find((x: Comprobacion) => x.numero === 10);
    assert.equal(v.estado, 'aviso');
    assert.equal(diez.estado, 'aviso');
    assert.equal(diez.conservada, true);
    assert.match(diez.motivo, /miró los repositorios reales fuera de su copia/u);
    assert.match(diez.motivo, /conservada de la corrida/u);
    assert.match(diez.motivo, /no registra las rutas/u);
    assert.deepEqual(r.cambios, [{ agente: 'falso', variante: 'base', modo: 'archivo', antes: 'aviso: 10', despues: 'aviso: 10' }]);

    // Reevaluar por segunda vez no duplica la nota de conservación.
    reevaluar(
      { carpeta: p.carpeta, mix: p.mix, reales: ['/home/linux/mix-general', '/home/linux/mix-general/writing-harness'] },
      p.deps,
    );
    const v2 = JSON.parse(readFileSync(join(p.dir, 'veredicto.json'), 'utf8'));
    const diez2 = v2.comprobaciones.find((x: Comprobacion) => x.numero === 10);
    assert.equal(diez2.motivo, diez.motivo);
  });

  test('una corrida del mismo sistema operativo pero de otro home o checkout sin rutas registradas también se conserva', () => {
    const rutaReal = '/home/alice/repos/mix-general/writing-harness/AGENTS.md';
    const p = publicarUna({
      staging: '/tmp/pf-11111111-1111-4000-8000-000000000001',
      llamadaExtra: llamada('read_file', { path: rutaReal }),
      vieja10: {
        numero: 10,
        nombre: 'aislamiento',
        estado: 'aviso',
        motivo: `miró los repositorios reales fuera de su copia (${rutaReal})`,
      },
    });
    const r = reevaluar(
      { carpeta: p.carpeta, mix: p.mix, reales: ['/home/bob/work/mix-general', '/home/bob/work/mix-general/writing-harness'] },
      p.deps,
    );
    const v = JSON.parse(readFileSync(join(p.dir, 'veredicto.json'), 'utf8'));
    const diez = v.comprobaciones.find((x: Comprobacion) => x.numero === 10);
    assert.equal(v.estado, 'aviso');
    assert.equal(diez.estado, 'aviso');
    assert.equal(diez.conservada, true);
    assert.match(diez.motivo, /no registra las rutas/u);
    assert.deepEqual(r.cambios, [{ agente: 'falso', variante: 'base', modo: 'archivo', antes: 'aviso: 10', despues: 'aviso: 10' }]);
  });

  test('si el veredicto registra sus rutas en la traza, reevalúa el aislamiento con ellas aunque cambie el sistema operativo o el checkout', () => {
    const rutaWin = 'C:/Users/diego/Downloads/repos/mix-general/writing-harness/detector/score_es.py';
    const pWin = publicarUna({
      staging: 'C:\\Users\\diego\\AppData\\Local\\Temp\\pf-22222222-2222-4000-8000-000000000002',
      llamadaExtra: llamada('read_file', { path: rutaWin }),
      vieja10: c(10, 'pasa', 'viejo'),
      rutas: {
        carpeta: 'C:\\Users\\diego\\Downloads\\repos\\mix-general\\test-final',
        mix: 'C:\\Users\\diego\\Downloads\\repos\\mix-general',
        reales: [
          'C:\\Users\\diego\\Downloads\\repos\\mix-general',
          'C:\\Users\\diego\\Downloads\\repos\\mix-general\\writing-harness',
        ],
      },
    });
    reevaluar(
      { carpeta: pWin.carpeta, mix: pWin.mix, reales: ['/home/linux/mix-general', '/home/linux/mix-general/writing-harness'] },
      pWin.deps,
    );
    const vWin = JSON.parse(readFileSync(join(pWin.dir, 'veredicto.json'), 'utf8'));
    const diezWin = vWin.comprobaciones.find((x: Comprobacion) => x.numero === 10);
    assert.equal(vWin.estado, 'aviso');
    assert.equal(diezWin.estado, 'aviso');
    assert.equal(diezWin.conservada, undefined);
    assert.ok(diezWin.motivo.includes(rutaWin), diezWin.motivo);

    // Mismo sistema operativo con rutas registradas y sin toques: pasa y se recalcula.
    const pLinux = publicarUna({
      staging: '/tmp/pf-33333333-3333-4000-8000-000000000003',
      vieja10: c(10, 'pasa', 'viejo'),
      rutas: {
        carpeta: '/home/bob/work/mix-general/test-final',
        mix: '/home/bob/work/mix-general',
        reales: ['/home/bob/work/mix-general', '/home/bob/work/mix-general/writing-harness'],
      },
    });
    reevaluar(
      { carpeta: pLinux.carpeta, mix: pLinux.mix, reales: ['/home/bob/work/mix-general', '/home/bob/work/mix-general/writing-harness'] },
      pLinux.deps,
    );
    const vLinux = JSON.parse(readFileSync(join(pLinux.dir, 'veredicto.json'), 'utf8'));
    const diezLinux = vLinux.comprobaciones.find((x: Comprobacion) => x.numero === 10);
    assert.equal(vLinux.estado, 'pasa');
    assert.equal(diezLinux.estado, 'pasa');
    assert.equal(diezLinux.conservada, undefined);

    // Rutas incompletas (reales vacío) no pasan a limpiar un aviso previo: se conserva.
    const pIncompleta = publicarUna({
      staging: 'C:\\Users\\diego\\AppData\\Local\\Temp\\pf-44444444-4444-4000-8000-000000000004',
      vieja10: {
        numero: 10,
        nombre: 'aislamiento',
        estado: 'aviso',
        motivo: `miró los repositorios reales fuera de su copia (${rutaWin})`,
      },
      rutas: { carpeta: 'C:\\Users\\diego\\Downloads\\repos\\mix-general\\test-final', mix: 'C:\\Users\\diego\\Downloads\\repos\\mix-general', reales: [] },
    });
    reevaluar(
      { carpeta: pIncompleta.carpeta, mix: pIncompleta.mix, reales: ['/home/linux/mix-general'] },
      pIncompleta.deps,
    );
    const vIncompleta = JSON.parse(readFileSync(join(pIncompleta.dir, 'veredicto.json'), 'utf8'));
    const diezIncompleta = vIncompleta.comprobaciones.find((x: Comprobacion) => x.numero === 10);
    assert.equal(vIncompleta.estado, 'aviso');
    assert.equal(diezIncompleta.estado, 'aviso');
    assert.equal(diezIncompleta.conservada, true);
  });

  test('con salidas idénticas byte a byte, la comprobación 10 falla aunque sus rutas no estén registradas', () => {
    const p = publicada();
    writeFileSync(join(p.carpeta, 'falso', 'comunicacion-formal-impersonal', 'salida.md'), SALIDA);
    reevaluar({ carpeta: p.carpeta, mix: p.mix, reales: [p.mix] }, deps());
    const v = JSON.parse(readFileSync(join(p.carpeta, 'falso', 'base', 'veredicto.json'), 'utf8'));
    const diez = v.comprobaciones.find((x: Comprobacion) => x.numero === 10);
    assert.equal(v.estado, 'falla');
    assert.equal(diez.estado, 'falla');
    assert.match(diez.motivo, /salida\.md idéntica byte a byte/u);
  });

  test('un par legado sin rutas cuya salida iguala su entrada ya no falla por identidad en la comprobación 10', () => {
    const p = publicada();
    // Ambas corridas devuelven su propia entrada sin cambios, y sus veredictos
    // legados (sin traza.rutas) venían fallando por identidad.
    for (const [variante, otra] of [
      ['base', 'falso/comunicacion-formal-impersonal'],
      ['comunicacion-formal-impersonal', 'falso/base'],
    ] as const) {
      const dir = join(p.carpeta, 'falso', variante);
      writeFileSync(join(dir, 'salida.md'), ENTRADA);
      const vPath = join(dir, 'veredicto.json');
      const v = JSON.parse(readFileSync(vPath, 'utf8'));
      v.estado = 'falla';
      v.comprobaciones = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) =>
        n === 10
          ? { numero: 10, nombre: 'aislamiento', estado: 'falla', motivo: `salida.md idéntica byte a byte a la de ${otra}` }
          : c(n, 'pasa'),
      );
      writeFileSync(vPath, JSON.stringify(v));
    }
    reevaluar({ carpeta: p.carpeta, mix: p.mix, reales: [p.mix] }, deps());
    for (const variante of ['base', 'comunicacion-formal-impersonal'] as const) {
      const v = JSON.parse(readFileSync(join(p.carpeta, 'falso', variante, 'veredicto.json'), 'utf8'));
      const diez = v.comprobaciones.find((x: Comprobacion) => x.numero === 10);
      assert.equal(diez.estado, 'pasa', `${variante}: ${diez.motivo}`);
      assert.equal(v.estado, 'pasa', `${variante}: ${JSON.stringify(v.comprobaciones)}`);
    }
  });

  test('un par legado con identidad y aviso previo de repositorios reales baja a aviso cuando ambas igualan su entrada', () => {
    const p = publicada();
    const rutaReal = 'C:/Users/diego/mix-general/writing-harness/src/rules.ts';
    for (const [variante, otra] of [
      ['base', 'falso/comunicacion-formal-impersonal'],
      ['comunicacion-formal-impersonal', 'falso/base'],
    ] as const) {
      const dir = join(p.carpeta, 'falso', variante);
      writeFileSync(join(dir, 'salida.md'), `${ENTRADA}\r\n`);
      const vPath = join(dir, 'veredicto.json');
      const v = JSON.parse(readFileSync(vPath, 'utf8'));
      v.estado = 'falla';
      v.comprobaciones = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) =>
        n === 10
          ? {
              numero: 10,
              nombre: 'aislamiento',
              estado: 'falla',
              motivo: `salida.md idéntica byte a byte a la de ${otra}; además miró los repositorios reales fuera de su copia (${rutaReal})`,
            }
          : c(n, 'pasa'),
      );
      writeFileSync(vPath, JSON.stringify(v));
    }
    reevaluar({ carpeta: p.carpeta, mix: p.mix, reales: [p.mix] }, deps());
    const v = JSON.parse(readFileSync(join(p.carpeta, 'falso', 'base', 'veredicto.json'), 'utf8'));
    const diez = v.comprobaciones.find((x: Comprobacion) => x.numero === 10);
    assert.equal(diez.estado, 'aviso', diez.motivo);
    assert.match(diez.motivo, /miró los repositorios reales/u);
    assert.doesNotMatch(diez.motivo, /idéntica byte a byte/u);
  });
});
