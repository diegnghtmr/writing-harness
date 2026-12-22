// El gate. Ata las reglas como datos a la prosa que las enuncia.
//
// Sin esto, `rules.ts` y los SKILL.md divergen. Ya pasó dos veces: la raya
// estaba prohibida en una skill, permitida en otra y marcada como señal de IA
// en una tercera, y la prohibición del punto y coma se perdió al reescribir un
// ítem de checklist. Las dos veces el defecto era invisible porque nadie
// comparaba las dos representaciones.
//
// Esa prohibición del punto y coma ya no existe: se retiró por decisión, y el
// gate obligó a tocar las cinco skills que la repetían por su cuenta.
//
// Falla en las dos direcciones, a propósito. Cubrir un ítem nuevo rompe el
// test hasta que se borra del registro, y cambiar la prosa rompe el test hasta
// que se actualiza el dato.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { TONES, TONE_IDS, allRules, assertRules } from '../src/rules.ts';
import {
  ENTRADA,
  SKILLS_DIR,
  allDeclarations,
  cataloguePatterns,
  declarations,
  itemKey,
  readSkillDir,
  readSkillFiles,
  skillNames,
} from '../src/skills.ts';
import { SIN_REGLA } from './cobertura.ts';

const items = allDeclarations();
const itemKeys = new Set(items.map((i) => itemKey(i.skill, i.item)));

const claimed = new Set(
  allRules().flatMap((r) => r.checklist.map((c) => itemKey(c.skill, c.item))),
);
const recorded = new Set(SIN_REGLA.map((e) => itemKey(e.skill, e.item)));

describe('las reglas están bien formadas', () => {
  test('sin duplicados, con flags correctos y todas reclaman un ítem', () => {
    assertRules();
  });
});

describe('correspondencia entre las reglas y la prosa', () => {
  test('cada regla reclama un ítem de checklist que existe de verdad', () => {
    const huerfanas = allRules().flatMap((r) =>
      r.checklist
        .filter((c) => !itemKeys.has(itemKey(c.skill, c.item)))
        .map((c) => `${r.id} -> ${itemKey(c.skill, c.item)}`),
    );
    assert.deepEqual(
      huerfanas,
      [],
      'una regla apunta a un ítem que ya no está en el SKILL.md. O se borró la prosa, o se reescribió sin actualizar el dato.',
    );
  });

  test('cada ítem de checklist está cubierto por una regla o registrado sin ella', () => {
    const sueltos = items
      .map((i) => itemKey(i.skill, i.item))
      .filter((k) => !claimed.has(k) && !recorded.has(k));
    assert.deepEqual(
      sueltos,
      [],
      'hay ítems en la prosa que ninguna regla cubre y que tampoco están en evals/cobertura.ts.',
    );
  });

  test('ningún ítem está a la vez cubierto y registrado como sin regla', () => {
    const dobles = [...claimed].filter((k) => recorded.has(k));
    assert.deepEqual(
      dobles,
      [],
      'una regla nueva cubrió un ítem que sigue listado en evals/cobertura.ts. Hay que borrarlo de ahí.',
    );
  });

  test('el registro no menciona ítems que ya no existen', () => {
    const fantasmas = [...recorded].filter((k) => !itemKeys.has(k));
    assert.deepEqual(
      fantasmas,
      [],
      'evals/cobertura.ts menciona ítems que la prosa ya no tiene. Hay que regenerarlo.',
    );
  });
});

/**
 * Citas de `source` que no resuelven a nada que se pueda leer.
 *
 * Un juicio encontró tres rotas: `fonda-writing §4.1` no existe,
 * `fonda-varia-longitud` citaba §5.3 cuando la prosa que mide está en §7, y
 * `schiavenato-palabra-repetida` citaba la checklist en vez de §5.5. Ninguna la
 * veía nadie, porque el gate de correspondencia ata la regla al ÍTEM y no a la
 * sección. El `source` sale impreso en cada hallazgo: mandar a alguien a leer
 * una sección que no está es peor que no citarla.
 *
 * La primera versión de esta comprobación se saltaba veinticinco de las setenta
 * y cinco reglas, porque solo entendía la forma `skill §N`. Los dos jueces de la
 * segunda ronda lo cazaron. Ahora entiende las tres formas que el repositorio
 * usa: la sección, la sección compuesta, y el patrón numerado del catálogo.
 */
export function citasRotas(reglas: readonly { id: string; source: string }[], dir: string = SKILLS_DIR): string[] {
  const vivas = new Set(skillNames(dir));
  const rotas: string[] = [];

  for (const r of reglas) {
    const patron = /^([a-z-]+), patrón (\d+)$/u.exec(r.source);
    if (patron) {
      const skill = patron[1] as string;
      if (!vivas.has(skill)) {
        rotas.push(`${r.id} apunta a la skill ${skill}, que no existe`);
        continue;
      }
      const numeros = new Set(cataloguePatterns(skill, dir).map((d) => d.number));
      if (!numeros.has(Number(patron[2]))) rotas.push(`${r.id} -> ${r.source}`);
      continue;
    }

    const secciones = [...r.source.matchAll(/§([\d.]+)/gu)].map((m) => m[1] as string);
    const skill = /^([a-z-]+)\s/u.exec(r.source)?.[1];
    if (secciones.length === 0 || skill === undefined) {
      rotas.push(`${r.id} -> ${r.source} no tiene forma de cita`);
      continue;
    }
    if (!vivas.has(skill)) {
      rotas.push(`${r.id} apunta a la skill ${skill}, que no existe`);
      continue;
    }
    const prosa = readSkillDir(skill, dir).replace(/\r\n/gu, '\n');
    for (const seccion of secciones) {
      // El punto final del encabezado impide que «§7» resuelva contra «7.5».
      const nivel = seccion.includes('.') ? '###' : '##';
      const re = new RegExp(`^${nivel} ${seccion.replace(/\./gu, '\\.')}\\.`, 'mu');
      if (!re.test(prosa)) rotas.push(`${r.id} -> ${skill} §${seccion}`);
    }
  }
  return rotas;
}

describe('cada regla cita una sección que existe', () => {
  test('todas resuelven, y ninguna se salta', () => {
    assert.deepEqual(citasRotas(allRules()), [], 'estas reglas mandan a leer algo que no está');
  });

  test('ninguna forma de cita queda fuera del análisis', () => {
    // La versión anterior se saltaba en silencio lo que no entendía, y por eso
    // veinticinco reglas pasaban sin comprobar. Ahora lo que no tiene forma de
    // cita se reporta como roto, y esto lo prueba.
    assert.deepEqual(citasRotas([{ id: 'inventada', source: 'sin forma de cita' }]), [
      'inventada -> sin forma de cita no tiene forma de cita',
    ]);
  });

  test('el gate caza cada clase de cita rota', () => {
    // Sin esto, los dos de arriba pasan aunque la función no mire nada. El
    // canario anterior comprobaba que un encabezado inventado no estuviera en
    // una skill, que es una afirmación sobre el archivo y no sobre el gate.
    const casos: [string, string][] = [
      ['seccion-inexistente', 'comunicacion-formal-impersonal-writing §99'],
      ['subseccion-inexistente', 'comunicacion-formal-impersonal-writing §99.1'],
      ['skill-inexistente', 'inventada-writing §1'],
      ['patron-inexistente', 'anti-slop-espanol, patrón 999'],
      ['compuesta-con-una-rota', 'spanish-writing §5.5 y §99.9'],
    ];
    for (const [id, source] of casos) {
      assert.equal(citasRotas([{ id, source }]).length, 1, `${source} tenía que caer`);
    }
    // Y las buenas de cada forma no caen.
    for (const source of [
      'comunicacion-formal-impersonal-writing §5.1',
      'anti-slop-espanol, patrón 32',
      'spanish-writing §5.5 y §5.6',
    ]) {
      assert.deepEqual(citasRotas([{ id: 'buena', source }]), [], source);
    }
  });

  test('resuelve secciones y subsecciones movidas a references/*.md', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'citas-dir-'));
    try {
      const escribir = (rel: string, texto: string) => {
        const p = join(raiz, ...rel.split('/'));
        mkdirSync(dirname(p), { recursive: true });
        writeFileSync(p, texto, 'utf8');
      };
      escribir('demo-writing/SKILL.md', '# Demo\n\n## Contrato de uso\n\nResumen.\n');
      escribir('demo-writing/references/estructura.md', '## 5. Estructura\n\n### 5.2. Oraciones\n\nDetalle.\n');
      assert.deepEqual(
        citasRotas(
          [
            { id: 'r1', source: 'demo-writing §5' },
            { id: 'r2', source: 'demo-writing §5.2' },
          ],
          raiz,
        ),
        [],
      );
      assert.equal(citasRotas([{ id: 'r3', source: 'demo-writing §9.1' }], raiz).length, 1);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  });
});

describe('el techo de cobertura está declarado', () => {
  // Estos números son el registro, no una meta. Si cambian, el cambio tiene que
  // ser deliberado. No queda nada mecanizable sin regla. Las de criterio exigen
  // juicio sobre el contenido: casi todas vienen de los tonos que reconstruyen a
  // un autor, y describir cómo argumenta una persona no lo mide ninguna clase de
  // regla que exista hoy.
  //
  // La cifra no se escribe en este comentario a propósito. Vivía aquí y en la
  // aserción de más abajo, y la de aquí envejeció dos veces mientras la otra
  // seguía siendo cierta. Un número que nadie comprueba miente antes que uno
  // que sí.
  //
  // Se regeneran con `node --experimental-strip-types evals/gen.ts`. Nunca a
  // mano: el archivo se escribió a mano una vez y quedó mintiendo en cuanto una
  // skill movió sus ítems.
  //
  // El cero de `mecanizable` no es una ausencia verificada, y conviene no
  // leerlo como tal. El generador nunca asciende un ítem a esa clase: hereda la
  // que tenía o pone `criterio`. Dice que nadie ha clasificado nada como
  // pendiente, no que no quede nada por hacer.
  //
  // Dos jueces lo probaron señalando tres ítems que estaban en `criterio` y se
  // podían medir con clases de regla que ya existían: la nota numérica de
  // `kenway-writing`, y el relleno oral y las marcas de redes de
  // `schiavenato-writing`. Los tres están cubiertos desde entonces. La lección
  // no es que quedaran esos tres, es que el registro no sabe encontrarlos: hay
  // que ir a buscarlos leyendo la prosa.
  const cuenta = (estado: string) => SIN_REGLA.filter((e) => e.estado === estado).length;

  test('329 declaraciones, repartidas como está registrado', () => {
    // Eran 282 con las catorce skills de tono. Retirar kenway, medicendai y
    // sekkyoku se llevó 48 declaraciones, y este gate es el que lo dijo. La 235
    // la agregó `solitario-writing` §19: su §7.4 medía la longitud de oración y
    // la checklist no la pedía, así que la regla no tenía qué reclamar.
    //
    // Seis, entre la 271 y la 276, las agregó `triangulacion-writing` al medir
    // lo que la primera versión no había medido: la subordinación, los pares
    // donde el registro elige, los verbos con que la evidencia habla y el
    // andamiaje que nunca usa. Dos de las seis salieron cubiertas el mismo día,
    // y las otras cuatro entraron a `criterio` después de comprobar que no se
    // separan de otros registros por medición.
    //
    // La 300 la agregó el catálogo de `humanizar-espanol` con un patrón de
    // discurso: el texto que glosa su propio sentido en vez de dejar que el
    // material lo lleve. Entró a `criterio` porque ninguna clase de regla mide
    // eso.
    //
    // La 301 y la 302 las agregó `spanish-writing` §14 después de la prueba
    // final con agentes reales. Un agente unificó en una sola las dos cifras
    // que el original daba para el mismo dato, y otro inventó secciones y
    // hallazgos para llenar la forma de un tono. Las dos piden juicio sobre el
    // original, así que entraron a `criterio`.
    //
    // La 303 y la 304 las agregó U4 a `spanish-writing` §14: los puntos
    // suspensivos y los dos puntos. Entraron con regla, así que suben las
    // cubiertas y no las de `criterio`.
    //
    // Las 21 siguientes las agregó `apa-espanol` (U8 y seguimiento L49): dieciséis
    // con regla, una por cada comprobación de APA que el verificador hace, y cinco
    // de criterio, las que exigen juicio sobre las fuentes, la fidelidad, la lista
    // y el lenguaje.
    //
    // Tres ítems dejaron de tener regla en el mismo cambio. El usuario retiró
    // `numeros-en-espanol` y `mayusculas-de-titulo` (L44, corrección): el formato
    // de los números y la mayúscula de los títulos los decide el contexto del
    // pedido, y ninguna regla automática lo impone. Sus dos ítems de la base y el
    // patrón 22 del catálogo pasaron a `criterio`, con la prosa reescrita para
    // decirlo.
    //
    // Las cuatro siguientes las agregó U9 a `apa-espanol` §9 (D15): maquetación,
    // encabezados, estructura de la lista de referencias y tablas y figuras en
    // `.docx` y `.tex`, todas cubiertas por reglas provisionales de documento.
    assert.equal(items.length, 329, 'cambió la cantidad de declaraciones en la prosa');
    assert.equal(claimed.size, 129, 'cambió la cantidad de declaraciones cubiertas por reglas');
    assert.equal(cuenta('mecanizable'), 0);
    assert.equal(cuenta('criterio'), 200);
    assert.equal(cuenta('delegado'), 0);
  });

  test('anti-slop tiene 31 de sus 39 patrones cubiertos', () => {
    // El catálogo se movió de `humanizar-espanol` a `anti-slop-espanol` y se
    // movió entero. Eran 32 cubiertos: el patrón 22, las mayúsculas de título, se
    // quedó sin regla al retirarse `mayusculas-de-titulo`.
    const suyos = declarations('anti-slop-espanol');
    const cubiertos = suyos.filter((d) => claimed.has(itemKey(d.skill, d.item)));
    assert.equal(suyos.length, 39);
    assert.equal(cubiertos.length, 31);
  });

  test('todas las skills aportan al recuento', () => {
    assert.equal(skillNames().length, 18);
    // La base, el anti-slop, la pasada, el perfil de APA y la entrada no son
    // tonos. Los demás sí, y el verificador tiene que aceptarlos todos o la tabla
    // de enrutamiento miente.
    assert.deepEqual(
      skillNames()
        .filter(
          (n) =>
            n !== 'spanish-writing' &&
            n !== 'anti-slop-espanol' &&
            n !== 'humanizar-espanol' &&
            n !== 'apa-espanol' &&
            n !== ENTRADA,
        )
        .sort(),
      TONE_IDS.map((t) => TONES[t]!.skill).sort(),
    );
  });

  test('la entrada no declara ninguna regla', () => {
    // La entrada decide modo, tono y entrega; no agrega normativa propia. Sus
    // reglas viven en la base y en cada tono.
    assert.deepEqual(declarations(ENTRADA), []);
  });

  test('anti-slop-espanol no queda fuera del gate, y humanizar-espanol ya no declara nada', () => {
    // Declara sus reglas en el catálogo de `references/`, no en una lista
    // numerada del SKILL.md. Leer solo el SKILL.md la dejaba invisible: era la
    // skill con más reglas y aportaba cero al recuento. El catálogo se movió con
    // sus 39 patrones, y la pasada que lo tenía quedó sin declaraciones propias:
    // lleva a fondo lo que el catálogo enuncia, no lo enuncia otra vez.
    const decl = declarations('anti-slop-espanol');
    assert.equal(decl.filter((d) => d.origen === 'checklist').length, 0);
    assert.equal(decl.filter((d) => d.origen === 'patron').length, 39);
    assert.deepEqual(declarations('humanizar-espanol'), []);
  });

  test('ninguna skill trae raya ni guion largo, salvo las tres que la enuncian', () => {
    // Vive acá y no en el CI a propósito. Se escribió primero como un paso de
    // `grep -P '[\x{2014}]'` y ese escape no es portable: en la máquina donde
    // se probó, grep respondía «character value too large», el paso se lo
    // tragaba y el guardián pasaba sin comprobar nada.
    //
    // Las tres excepciones de skill son las que tienen que mostrar el carácter
    // que prohíben: la base en §6.6, humanizar en su auditoría y APA en rangos
    // numéricos con semirraya. Además, el patrón 19 de
    // `anti-slop-espanol/references/patrones-de-ia.md` cita la raya prohibida.
    const enuncian = new Set(['spanish-writing', 'humanizar-espanol', 'apa-espanol']);
    const archivosPermitidos = new Set(['anti-slop-espanol/references/patrones-de-ia.md']);
    const conRaya = skillNames()
      .filter((n) => !enuncian.has(n))
      .flatMap((n) =>
        readSkillFiles(n)
          .filter((a) => !archivosPermitidos.has(`${n}/${a.file}`) && /[—–]/u.test(a.content))
          .map((a) => `${n}/${a.file}`),
      );
    assert.deepEqual(conRaya, []);
  });

  test('una regla puede reclamar en dos skills a la vez', () => {
    // La base y el catálogo describen la misma prohibición desde lados
    // distintos. Reclamarlas juntas es lo que prueba que hay una sola casa.
    const raya = allRules().find((r) => r.id === 'no-raya');
    assert.deepEqual(
      raya?.checklist.map((c) => c.skill).sort(),
      ['anti-slop-espanol', 'spanish-writing'],
    );
  });
});
