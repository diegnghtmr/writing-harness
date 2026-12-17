// La salida entera llega aunque se lea por una tubería.
//
// En Linux, escribir en una tubería es asíncrono cuando el bloque no cabe en su
// búfer. Un `process.exit()` justo después de un `console.log` grande termina
// el proceso antes de que el resto se vacíe, y quien lee la tubería recibe un
// prefijo sin enterarse. Un agente que lee el informe así ve menos hallazgos de
// los que hay, con el mismo código de salida.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { REPO_ROOT } from '../src/skills.ts';

const CLI = join(REPO_ROOT, 'src', 'cli.ts');
const dir = mkdtempSync(join(tmpdir(), 'salida-'));
after(() => rmSync(dir, { recursive: true, force: true }));

// Un texto que dispara muchos hallazgos por párrafo, repetido hasta que el
// informe pase de sobra el búfer de una tubería (64 KiB en Linux).
const PARRAFO =
  'Hay que decir que, sin lugar a dudas, cabe destacar que en el día de hoy se ha procedido a realizar la implementación de la mejora.';
const texto = join(dir, 'largo.txt');
writeFileSync(texto, `${Array.from({ length: 400 }, () => PARRAFO).join('\n\n')}\n`, 'utf8');

describe('el informe llega entero por una tubería', () => {
  test('la salida por tubería es idéntica a la salida a un archivo, con el mismo código', () => {
    const args = [CLI, texto, texto, '--tono', 'comunicacion-formal-civica'];

    const destino = join(dir, 'salida.txt');
    const fd = openSync(destino, 'w');
    const aArchivo = spawnSync(process.execPath, args, { stdio: ['ignore', fd, 'pipe'] });
    closeSync(fd);
    const completa = readFileSync(destino, 'utf8');
    assert.ok(Buffer.byteLength(completa) > 256 * 1024, `el caso no supera el búfer: ${Buffer.byteLength(completa)} bytes`);

    const porTuberia = spawnSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.equal(porTuberia.error, undefined);
    assert.equal(porTuberia.status, aArchivo.status);
    assert.equal(Buffer.byteLength(porTuberia.stdout), Buffer.byteLength(completa));
    assert.equal(porTuberia.stdout, completa);
  });
});
