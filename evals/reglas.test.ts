import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { check, rulesFor } from '../src/check.ts';
import { ANTI_SLOP, BASE_RULES, IMPERATIVOS_DEL_VOSEO, TONE_IDS, allRules } from '../src/rules.ts';
import { REPO_ROOT } from '../src/skills.ts';
import { countWords, endsWithAbbreviation, splitParagraphs, splitSentences } from '../src/text.ts';

const fixture = (name: string) =>
  readFileSync(join(REPO_ROOT, 'evals', 'fixtures', name), 'utf8');

describe('segmentación de texto plano', () => {
  test('separa párrafos por línea en blanco', () => {
    const p = splitParagraphs('Uno.\n\nDos.\n\n\nTres.');
    assert.equal(p.length, 3);
    assert.deepEqual(p.map((x) => x.text), ['Uno.', 'Dos.', 'Tres.']);
  });

  test('una abreviatura no corta la oración', () => {
    // Sin esto, «cap. 1, p. 89» contaría como tres oraciones de dos palabras,
    // y las métricas de longitud darían cualquier cosa.
    const s = splitSentences('Marx lo dice en El capital, cap. 1, p. 89. La distinción importa.');
    assert.equal(s.length, 2);
    assert.match(s[0]!.text, /p\. 89\.$/u);
  });

  test('una inicial suelta tampoco corta', () => {
    const s = splitSentences('Traducción de J. Á. Valente. Alianza publicó esa versión.');
    assert.equal(s.length, 2);
  });

  test('la cola sin punto final cuenta como oración', () => {
    const s = splitSentences('Primera oración. Segunda sin cerrar');
    assert.equal(s.length, 2);
    assert.equal(s[1]!.text, 'Segunda sin cerrar');
  });

  test('cuenta palabras separadas por espacio', () => {
    assert.equal(countWords('  tres  palabras exactas '), 3);
    assert.equal(countWords('   '), 0);
  });

  test('endsWithAbbreviation conserva exactamente el resultado anterior en más de 5000 cadenas generadas', () => {
    // Copia literal de la implementación anterior solo para comprobar equivalencia
    // sobre cadenas cortas donde la regex original no se atasca.
    const ABBREVIATIONS_ANTERIOR = [
      'p', 'pp', 'cap', 'ed', 'eds', 'vol', 'núm', 'num', 'fig', 'art', 'trad',
      'coord', 'comp', 'op', 'cit', 'etc', 'ss', 'sr', 'sra', 'dr', 'dra',
      'lic', 'ing', 'av', 'ej',
    ];
    const anterior = (text: string): boolean => {
      const m = /([\p{L}]+)\.$/u.exec(text.trimEnd());
      if (!m) return false;
      const word = (m[1] as string).toLowerCase();
      if (word.length === 1) return true;
      return ABBREVIATIONS_ANTERIOR.includes(word);
    };

    const explicitos = [
      '', ' ', '.', '..', 'a.', 'Á.', 'Ñ.', 'İ.', 'a\u0301.', '𝐴.', 'etc.', 'Etc.', 'Sr.',
      'Sra.  ', 'EE. UU.', 'EE. UU. ', 'cap.', 'coord.', 'acoord.', 'núm.', 'num.',
      'p. ', 'pp.\t', 'fig. 2.', 'Dr. Pérez.', 'J. Á. Valente.', '(2020).', '123.',
      'palabra.', 'en abril.', 'sin punto', '  etc. \n\t ', 'x..', 'a..', 'ss.', 'op. cit.',
    ];
    for (const s of explicitos) {
      assert.equal(endsWithAbbreviation(s), anterior(s), JSON.stringify(s));
    }

    // Generador determinista (LCG con semilla fija) de 6000 cadenas cortas.
    let estado = 20261217;
    const sig = (max: number) => {
      estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0;
      return estado % max;
    };
    const piezas = [
      'a', 'e', 'i', 'o', 'u', 'á', 'é', 'í', 'ó', 'ú', 'ü', 'ñ', 'Á', 'É', 'Ñ',
      'A', 'B', 'J', 'S', 'r', 'p', 'c', 'd', 'n', 'g', 'v', 't',
      'etc.', 'Sr.', 'Sra.', 'Dr.', 'EE. UU.', 'cap.', 'coord.', 'núm.', 'pp.', 'op.', 'cit.',
      '.', '..', ' ', '  ', '\t', '\n', '0', '1', '9', ',', ')', '(', 'a\u0301', '𝐴', 'İ',
    ];
    for (let k = 0; k < 6000; k++) {
      const largo = 1 + sig(8);
      let s = '';
      for (let j = 0; j < largo; j++) s += piezas[sig(piezas.length)];
      if (sig(3) === 0) s += '.';
      if (sig(3) === 0) s += ' \t'.slice(0, 1 + sig(2));
      assert.equal(endsWithAbbreviation(s), anterior(s), `iter ${k}: ${JSON.stringify(s)}`);
    }
  });
});

describe('capa base', () => {
  test('la raya se marca en todas sus formas', () => {
    const f = check('Uno — dos. Tres – cuatro. Cinco -- seis.');
    const raya = f.filter((x) => x.rule === 'no-raya');
    assert.equal(raya.length, 3);
  });

  test('el guion entre palabras es legítimo y no se marca', () => {
    const f = check('Un enfoque teórico-práctico sobre el análisis histórico-social.');
    assert.deepEqual(f, []);
  });

  // Los portadores invisibles. Es el único defecto que la lista de verificación
  // humana no puede cubrir, así que el test tiene que ser más terco que de
  // costumbre: se comprueba cada clase por separado, porque un rango mal escrito
  // deja fuera una clase entera sin que se note en un caso suelto.
  //
  // Todos los caracteres van con escape a propósito. Escritos de verdad, este
  // archivo se vería con los literales vacíos y nadie podría revisar qué prueba.
  describe('caracteres invisibles', () => {
    const marca = (t: string) => check(t).filter((x) => x.rule === 'sin-portadores-invisibles');
    const espacio = (t: string) => check(t).filter((x) => x.rule === 'espacio-exotico');

    test('cada clase de portador se marca, una por una', () => {
      const clases: [string, string][] = [
        ['ancho cero', '\u200B'],
        ['no union de ancho cero', '\u200C'],
        ['union de ancho cero', '\u200D'],
        ['marca de izquierda a derecha', '\u200E'],
        ['union de palabras', '\u2060'],
        ['reservado ignorable', '\u2065'],
        ['marca de orden de bytes', '\uFEFF'],
        ['guion blando', '\u00AD'],
        ['union de grafemas', '\u034F'],
        ['marca arabe', '\u061C'],
        ['incrustacion bidi', '\u202A'],
        ['aislamiento bidi', '\u2066'],
        ['separador de vocales mongol', '\u180E'],
        ['selector mongol', '\u180F'],
        ['relleno hangul', '\u3164'],
        ['relleno hangul de ancho medio', '\uFFA0'],
        ['caracter de etiqueta', '\u{E0041}'],
        ['no caracter', '\uFDD0'],
      ];
      const mudas = clases.filter(([, c]) => marca(`El dato${c} importa.`).length !== 1);
      assert.deepEqual(mudas.map(([n]) => n), [], 'estas clases no las caza nadie');
    });

    test('el texto limpio no dispara nada', () => {
      assert.deepEqual(check('El dato importa. La cifra también.'), []);
    });

    test('los dos espacios que la norma pide quedan fuera', () => {
      // La § 9 de la base los prescribe: el fino como separador de miles, el
      // duro para que un «25 %» no se parta al final de la línea. Una regla que
      // los marcara estaría contradiciendo a la capa base desde dentro de la
      // capa base.
      assert.deepEqual(espacio('En 1\u2009000 casos.'), [], 'el espacio fino es normativo');
      assert.deepEqual(espacio('Sube un 25\u00A0%.'), [], 'el espacio duro es normativo');
    });

    test('los demás espacios avisan, y avisan en vez de bloquear', () => {
      const f = espacio('Un\u2000dos\u202Ftres\u3000cuatro.');
      assert.equal(f.length, 3);
      assert.deepEqual([...new Set(f.map((x) => x.severity))], ['warning']);
    });

    test('el portador bloquea y el espacio no, que es la diferencia entera', () => {
      // La severidad es la decisión de este par de reglas. Lo que no se ve
      // nunca hace falta y no se entrega; un espacio raro puede tener motivo y
      // quien escribe lo dice en la entrega.
      assert.deepEqual([...new Set(marca('El dato\u200B importa.').map((x) => x.severity))], [
        'error',
      ]);
    });

    test('el hallazgo dice la columna, que es lo único que lo hace encontrable', () => {
      // Sin la columna, el mensaje sería «hay algo invisible en esta línea» y el
      // autor tendría que buscarlo a ciegas en una línea de ochenta caracteres.
      const f = marca('El dato\u200B importa.');
      assert.equal(f[0]!.line, 1);
      assert.equal(f[0]!.column, 8);
    });
  });

  test('el punto y coma bien usado no se marca', () => {
    // Estuvo prohibido y ya no lo está. Los dos usos del §6.7 que más
    // aparecen: unir dos oraciones de relación estrecha, y separar miembros
    // que ya llevan comas por dentro.
    assert.deepEqual(check('No es evidente; exige distinguir.'), []);
    assert.deepEqual(
      check('El primero, por la izquierda; el segundo, por la derecha; el tercero, de frente.'),
      [],
    );
  });

  test('la mayúscula después de punto y coma se marca, y el nombre propio no', () => {
    const f = check('No es evidente; Es un asunto de método.');
    assert.equal(f.filter((x) => x.rule === 'punto-y-coma-mayuscula').length, 1);
    // La razón de que la regla lleve lista y no `\p{Lu}`: acá la mayúscula es
    // correcta y un patrón ancho la habría marcado.
    assert.deepEqual(
      check('No es evidente; España lo resolvió de otro modo.').filter(
        (x) => x.rule === 'punto-y-coma-mayuscula',
      ),
      [],
    );
  });

  test('el nombre propio que empieza por artículo no se marca', () => {
    // La primera versión de `punto-y-coma-mayuscula` traía los artículos en su
    // lista de palabras «que nunca son nombre propio». El artículo es justo la
    // palabra que más nombres propios abre en español.
    for (const t of [
      'La región vivía en calma; El Salvador rompió el silencio.',
      'Leí tres novelas ese verano; El extranjero fue la que más me marcó.',
      'Discutían de cine; Al Pacino ganó el premio esa noche.',
      'Volvimos al Caribe; La Habana seguía igual que en la memoria.',
      'Recorrimos el sur; Los Andes cerraban el horizonte.',
    ]) {
      assert.deepEqual(
        check(t).filter((x) => x.rule === 'punto-y-coma-mayuscula'),
        [],
        t,
      );
    }
  });

  test('el espaciado del punto y coma se marca por los dos lados', () => {
    assert.equal(
      check('No es evidente ; exige distinguir.').filter(
        (x) => x.rule === 'punto-y-coma-espaciado',
      ).length,
      1,
    );
    assert.equal(
      check('No es evidente;exige distinguir.').filter((x) => x.rule === 'punto-y-coma-espaciado')
        .length,
      1,
    );
  });

  test('el abuso se mide por oraciones que lo llevan, no por apariciones', () => {
    // Una enumeración con quince punto y coma dentro de una sola oración es el
    // primer uso del §6.7. Una regla que contara apariciones marcaría el caso
    // bueno, que es justo el que la RAE reserva para este signo.
    const enumeracion =
      'El primero, por la izquierda; el segundo, por la derecha; el tercero, de frente. ' +
      'La orden es clara. Nadie la discute. El plan sigue. La hora está fijada. ' +
      'El terreno se conoce. La marcha empieza al alba. Nada más queda por decir.';
    assert.deepEqual(
      check(enumeracion).filter((x) => x.rule === 'punto-y-coma-abusado'),
      [],
    );

    const tic = Array.from(
      { length: 10 },
      (_, i) => `La medida ${i} no basta; hay que explicarla.`,
    ).join(' ');
    assert.equal(check(tic).filter((x) => x.rule === 'punto-y-coma-abusado').length, 1);
  });

  test('el artefacto de canal se marca en la base, no doce veces en los tonos', () => {
    const t = 'Suscríbete al canal. En este video hablamos del método. Sin spoilers.';
    assert.equal(check(t).filter((x) => x.rule === 'artefacto-de-canal').length, 3);
    for (const tone of TONE_IDS) {
      assert.ok(
        check(t, { tone }).some((x) => x.rule === 'artefacto-de-canal'),
        `el tono ${tone} dejó pasar el artefacto de canal`,
      );
    }
  });

  test('la sigla no se confunde con una palabra', () => {
    // `frases()` compila con flag `i`, así que «TI» coincidía con el pronombre
    // «ti» y «SOS» con el voseo «sos». Dos errores de bloqueo sobre prosa
    // correcta, y ninguno visible sin ejecutar la regla.
    assert.deepEqual(
      check('Las empresas de TI recibieron una señal de SOS del servidor.').filter(
        (x) => x.rule === 'tratamiento-de-usted',
      ),
      [],
    );
    // Y la palabra sigue marcándose cuando es palabra.
    assert.ok(
      check('Esto es para ti, y vos lo sabés.').some((x) => x.rule === 'tratamiento-de-usted'),
    );
    // La excepción es literal y nominada. El primer intento descartaba toda
    // coincidencia de dos a cuatro letras escrita en mayúsculas, y con eso se
    // escapaban «TÚ», «VOS», «SOIS» y «VEIS» de dos reglas que no admiten
    // excepción.
    const enfatico = 'Esto es para TÚ y para VOS. Vosotros SOIS el problema y no lo VEIS.';
    assert.equal(
      check(enfatico).filter((x) => x.rule === 'tratamiento-de-usted').length,
      2,
    );
    assert.equal(
      check(enfatico).filter((x) => x.rule === 'espanol-peninsular').length,
      3,
    );
  });

  test('el imperativo peninsular que la base nombra se marca', () => {
    // El §9.1 los enumera uno por uno y la lista de la regla no los tenía. La
    // prosa declaraba una prohibición que el dato no hacía cumplir, y el gate
    // no lo ve porque ata regla e ítem, no regla y contenido del ítem.
    const t = 'Fijaos en el resultado y escribidme. Mirad el dato. Dadle una vuelta. Pensad en eso.';
    assert.equal(check(t).filter((x) => x.rule === 'espanol-peninsular').length, 5);
  });

  test('el marcador de discurso legítimo no se confunde con artefacto de canal', () => {
    // «antes de empezar» y «ahora les cuento» quedaron fuera de la lista a
    // propósito: en un ensayo son marcadores y no restos del video.
    const t = 'Antes de empezar conviene fijar el término. Ahora les cuento por qué importa.';
    assert.deepEqual(
      check(t).filter((x) => x.rule === 'artefacto-de-canal'),
      [],
    );
    // «en los comentarios» y «código de descuento» a secas salieron de la lista
    // después de marcar estas dos oraciones, que no tienen canal por ningún
    // lado.
    for (const s of [
      'El editor incluyó sus objeciones en los comentarios del manuscrito.',
      'El sistema validó cada código de descuento antes de aplicar el impuesto.',
    ]) {
      assert.deepEqual(
        check(s).filter((x) => x.rule === 'artefacto-de-canal'),
        [],
        s,
      );
    }
  });

  test('el hallazgo trae línea, columna y la línea completa', () => {
    const f = check('Primera línea.\nSegunda con — raya.');
    assert.equal(f.length, 1);
    assert.equal(f[0]!.line, 2);
    assert.equal(f[0]!.excerpt, 'Segunda con — raya.');
    assert.ok(f[0]!.fix.length > 0, 'un hallazgo sin arreglo propuesto no sirve');
  });

  test('la capa base corre sin elegir tono', () => {
    // La base sin las reglas que piden un registro, y el anti-slop, que corre
    // siempre junto a ella. Los dos grupos se leen del sitio donde se declaran.
    const sinTono = new Set(rulesFor().map((r) => r.id));
    const esperadas = [...BASE_RULES.filter((r) => r.registros === undefined), ...ANTI_SLOP.rules].map((r) => r.id);
    assert.deepEqual([...sinTono].sort(), [...new Set(esperadas)].sort());
    assert.equal(rulesFor().length, esperadas.length, 'una regla entra dos veces');
    assert.ok(ANTI_SLOP.rules.length > 0);
  });

  test('el español peninsular se marca sin elegir tono y en todos los tonos', () => {
    // Vivió dentro de catedra hasta que el §9.1 lo hizo norma de la lengua.
    // Que se marque con `fonda`, cuyo modelo medido tutea y es americano, es
    // lo que prueba que subió de capa y no se quedó donde estaba.
    const t = 'Como podéis ver, vosotros tenéis la razón en este punto del análisis.';
    assert.ok(check(t).some((x) => x.rule === 'espanol-peninsular'));
    for (const tone of TONE_IDS) {
      assert.ok(
        check(t, { tone }).some((x) => x.rule === 'espanol-peninsular'),
        `el tono ${tone} dejó pasar el peninsular`,
      );
    }
  });

  test('el átono «os» se marca por contexto y no como palabra suelta', () => {
    assert.ok(check('Os dejo el enlace del informe.').some((x) => x.rule === 'espanol-peninsular'));
    // Sin la lista de contextos, esta línea marcaría dos veces.
    assert.deepEqual(
      check('El sistema operativo OS corre sobre el kernel.').filter(
        (x) => x.rule === 'espanol-peninsular',
      ),
      [],
    );
  });

  test('el tuteo y el voseo se marcan sin elegir tono y en todos los tonos', () => {
    const tuteo = 'Si tienes dudas sobre el método puedes revisar el anexo del informe.';
    const voseo = 'Si tenés dudas sobre el método podés revisar el anexo del informe.';
    for (const t of [tuteo, voseo]) {
      assert.ok(check(t).some((x) => x.rule === 'tratamiento-de-usted'), t);
      for (const tone of TONE_IDS) {
        assert.ok(
          check(t, { tone }).some((x) => x.rule === 'tratamiento-de-usted'),
          `el tono ${tone} dejó pasar «${t}»`,
        );
      }
    }
  });

  test('el tuteo en pretérito y en el presente del trato se marca', () => {
    // La lista no tenía ningún pretérito. Un agente respondió «lo pediste» y
    // «lo solicitaste», y el verificador no marcó nada, aunque el §9.2 prohíbe
    // el tuteo en cualquier tiempo. Cada forma va en una oración que la usa como
    // la usaría quien le contesta a un usuario.
    const oraciones: Record<string, string> = {
      pediste: 'Como lo pediste, el texto quedó listo.',
      solicitaste: 'Como lo solicitaste, el informe va adjunto.',
      dijiste: 'Como dijiste, el plazo vence el lunes.',
      quisiste: 'Si quisiste decir otra cosa, se corrige.',
      hiciste: 'El cambio que hiciste se conservó.',
      escribiste: 'El párrafo que escribiste quedó intacto.',
      mencionaste: 'El dato que mencionaste aparece en el anexo.',
      indicaste: 'Se aplicó el formato que indicaste.',
      enviaste: 'El archivo que enviaste llegó completo.',
      preguntaste: 'Lo que preguntaste tiene dos respuestas.',
      elegiste: 'El tono que elegiste se mantuvo.',
      nombraste: 'La sección que nombraste ya no existe.',
      fuiste: 'Ya fuiste claro en la instrucción.',
      estuviste: 'Como estuviste ausente, va el resumen.',
      tuviste: 'Si tuviste problemas con el enlace, va de nuevo.',
      pudiste: 'Si no pudiste abrirlo, va en otro formato.',
      supiste: 'Ya supiste del cambio de plazo.',
      viniste: 'Cuando viniste a la oficina, el borrador no estaba.',
      pusiste: 'El título que pusiste se conservó.',
      trajiste: 'Los datos que trajiste coinciden.',
      leíste: 'Si leíste el anexo, el resto es breve.',
      dejaste: 'El comentario que dejaste quedó resuelto.',
      usaste: 'La plantilla que usaste sirve.',
      compartiste: 'El enlace que compartiste no abre.',
      pasaste: 'El borrador que pasaste tenía dos erratas.',
      adjuntaste: 'El archivo que adjuntaste está vacío.',
      señalaste: 'El error que señalaste quedó corregido.',
      pides: 'Si pides otra versión, se prepara.',
      dices: 'Lo que dices coincide con el registro.',
      necesitas: 'Si necesitas el original, está en el anexo.',
      prefieres: 'Si prefieres otro formato, se cambia.',
      escribes: 'Lo que escribes queda guardado.',
      usas: 'La herramienta que usas no admite tablas.',
    };
    for (const [forma, t] of Object.entries(oraciones)) {
      // Sin esto, una errata en la oración la dejaría probando otra palabra.
      assert.ok(t.includes(forma), `«${t}» no contiene «${forma}»`);
      assert.equal(
        check(t).filter((x) => x.rule === 'tratamiento-de-usted').length,
        1,
        `«${forma}» no se marcó en «${t}»`,
      );
    }
  });

  test('lo que comparte terminación con el pretérito no se marca', () => {
    // La otra dirección. Un sufijo «-iste» o «-aste» habría cazado el pretérito
    // entero y también todo esto, que no interpela a nadie. Y las tres formas
    // de verbo que se dejaron fuera de la lista tienen aquí su otro uso.
    for (const t of [
      'El informe es triste, pero existe una salida.',
      'El comité insiste en que el método consiste en tres pasos.',
      'El chiste no funcionó por contraste con el tono del acto.',
      'El desgaste del material se nota en la foto.',
      'El actor se viste de negro para la escena.',
      'El testamento dejó dos mandas a la parroquia.',
      'Aunque el resultado diste de lo previsto, el método sirve.',
    ]) {
      assert.deepEqual(
        check(t).filter((x) => x.rule === 'tratamiento-de-usted'),
        [],
        t,
      );
    }
  });

  test('el imperativo del voseo se marca, solo o con pronombre', () => {
    // La lista tenía el presente del voseo y ningún imperativo. El mensaje del
    // patrón 37 decía «Si querés una frase corta, ponela dentro del párrafo», y
    // sin «querés» al lado, «ponela» habría pasado sola.
    const oraciones: Record<string, string> = {
      ponela: 'Si hace falta, ponela al final del párrafo.',
      ponelo: 'Ponelo en el anexo del informe.',
      decime: 'Decime qué versión va al comité.',
      decile: 'Decile al equipo que el plazo cambió.',
      contame: 'Contame cómo quedó la tabla.',
      avisame: 'Avisame cuando llegue el archivo.',
      dejame: 'Dejame el borrador en la carpeta.',
      mirá: 'Mirá el anexo antes de firmar.',
      usá: 'Usá la plantilla del año pasado.',
      buscá: 'Buscá el dato en la tabla dos.',
      probá: 'Probá con otro formato.',
      poné: 'Poné la fecha al principio.',
      hacé: 'Hacé una copia antes de editar.',
      tené: 'Tené en cuenta el plazo.',
      decí: 'Decí solo lo que consta en el acta.',
      vení: 'Vení a la reunión del lunes.',
    };
    for (const [forma, t] of Object.entries(oraciones)) {
      assert.ok(t.toLowerCase().includes(forma), `«${t}» no contiene «${forma}»`);
      assert.equal(
        check(t).filter((x) => x.rule === 'tratamiento-de-usted').length,
        1,
        `«${forma}» no se marcó en «${t}»`,
      );
    }
  });

  test('cada imperativo de la lista se marca, escrito como venga', () => {
    // La prueba de arriba elige algunas formas. Esta recorre la lista entera, así
    // que una errata o una tilde escrita como carácter aparte en cualquiera de
    // ellas falla aquí y no en silencio.
    for (const forma of IMPERATIVOS_DEL_VOSEO) {
      assert.equal(forma, forma.normalize('NFC'), `«${forma}» no está en NFC`);
      const t = `Antes del cierre, ${forma} el informe.`;
      assert.equal(
        check(t).filter((x) => x.rule === 'tratamiento-de-usted').length,
        1,
        `«${forma}» no se marcó`,
      );
    }
  });

  test('una tilde escrita como carácter aparte no esconde la marca', () => {
    // Un texto copiado de un PDF, o escrito en macOS, puede traer la tilde como
    // un carácter combinante (NFD). Las listas están en NFC, así que sin
    // normalizar «tú» y «mirá» pasaban sin marca.
    for (const t of ['Según tú, el plazo vence el lunes.', 'Mirá el anexo antes de firmar.', 'Si querés, se agrega.']) {
      assert.equal(
        check(t.normalize('NFD')).filter((x) => x.rule === 'tratamiento-de-usted').length,
        1,
        `«${t}» en NFD no se marcó`,
      );
    }
  });

  test('con la tilde aparte, la línea y la columna son las del texto que se pasó', () => {
    // Se mide la forma compuesta, pero quien lee el hallazgo busca la posición en
    // su propio archivo. Cada tilde aparte que hay antes en la línea es un
    // carácter más ahí que en la forma compuesta.
    const t = 'Primera línea del acta.\nSegún él, después de la reunión, mirá el anexo.'.normalize('NFD');
    const f = check(t).find((x) => x.rule === 'tratamiento-de-usted');
    assert.ok(f, 'el imperativo se marcó');
    const segunda = t.split('\n')[1]!;
    assert.equal(f.line, 2);
    assert.equal(f.column, segunda.indexOf('mirá'.normalize('NFD')) + 1);
    assert.equal(f.excerpt, segunda.trim(), 'el extracto sale del texto que se pasó');
  });

  test('si no se puede normalizar por tramos, la posición cae en la línea correcta', () => {
    // Dos jamos coreanos se componen entre sí sin marca combinante, y entonces la
    // normalización por tramos no da la del texto entero. Con muchas tildes aparte
    // en la primera línea, un desplazamiento de la forma compuesta aplicado al
    // original caería en esa línea y no en la segunda.
    const primera = 'Acta: á é í ó ú á é í ó ú á é í ó ú \u1100\u1161.'.normalize('NFD');
    const t = `${primera}\n${'Mirá el anexo.'.normalize('NFD')}`;
    const f = check(t).find((x) => x.rule === 'tratamiento-de-usted');
    assert.ok(f, 'el imperativo se marcó');
    assert.equal(f.line, 2);
    assert.match(f.excerpt, /anexo/u);
  });

  test('lo que coincide con un imperativo del voseo y no lo es no se marca', () => {
    // El imperativo del voseo de los verbos en -ir es igual a la primera persona
    // del pretérito: «escribí», «salí», «pedí», «elegí». Y en -ar, el pretérito
    // en -é es otra forma que la lista no toca. Ninguna interpela a nadie, así
    // que esas quedan fuera, igual que «bebé», que es un sustantivo.
    for (const t of [
      'Escribí el informe en marzo y lo envié en abril.',
      'Salí de la reunión antes de la votación.',
      'Pedí la prórroga por escrito.',
      'Elegí el segundo método por su costo.',
      'Tomé los datos del censo de 2020.',
      'El bebé nació en la semana treinta.',
    ]) {
      assert.deepEqual(
        check(t).filter((x) => x.rule === 'tratamiento-de-usted'),
        [],
        t,
      );
    }
  });

  test('«usted» no dispara la regla que lo impone', () => {
    const t = 'Si usted tiene dudas sobre el método, puede revisar el anexo del informe.';
    assert.deepEqual(
      check(t).filter((x) => x.rule === 'tratamiento-de-usted'),
      [],
    );
  });

  test('una sola regla marca el tuteo, no tres', () => {
    // camus y catedra tenían cada uno la suya. Con la base encima habrían sido
    // tres hallazgos por cada «tú», que es como se deja de leer una salida.
    const t = 'Si tienes dudas puedes revisar el anexo.';
    for (const tone of ['comunicacion-formal-impersonal', 'argumentacion-contra-doctrina']) {
      const f = check(t, { tone }).filter((x) => /tuteo|usted/u.test(x.rule));
      assert.equal(f.length, 2, `${tone} marcó ${f.length} veces en vez de una por marca`);
      assert.deepEqual([...new Set(f.map((x) => x.rule))], ['tratamiento-de-usted']);
    }
  });

  test('el andamiaje vacío se marca', () => {
    const f = check('Es importante destacar que los datos muestran una caída.');
    assert.equal(f.filter((x) => x.rule === 'andamiaje-vacio').length, 1);
  });

  test('las aperturas de molde se marcan', () => {
    const f = check('En la actualidad, hoy en día, el fenómeno crece.');
    assert.equal(f.filter((x) => x.rule === 'aperturas-de-molde').length, 2);
  });

  test('los cierres anunciados se marcan', () => {
    const f = check('En conclusión, el modelo funciona.');
    assert.equal(f.filter((x) => x.rule === 'cierres-anunciados').length, 1);
  });

  test('los emojis y los hashtags se marcan, pero no una numeración', () => {
    const conEmoji = check('El resultado fue bueno 🎉 y se publicó en #ciencia.');
    assert.equal(conEmoji.filter((x) => x.rule === 'emojis-y-hashtags').length, 2);
    assert.deepEqual(check('La opción #1 quedó descartada.'), []);
  });

  test('una frase prohibida dentro de otra palabra no se marca', () => {
    // Sin los lookarounds sobre \p{L}, el límite de palabra de JavaScript
    // parte los acentos y «síntesis» dispararía «en síntesis».
    assert.deepEqual(check('La síntesis del capítulo es breve.'), []);
    assert.deepEqual(check('Resumiendo mal se pierde información.').length > 0, true);
  });

  test('la frase prohibida se detecta aunque cambie el espaciado', () => {
    const f = check('Es  importante\ndestacar que sí.');
    assert.equal(f.filter((x) => x.rule === 'andamiaje-vacio').length, 1);
  });

  test('markdown-en-entrega marca negrita multilínea y __x__, sin marcar aritmética, snake__case ni código', () => {
    const md = (t: string) => check(t).filter((x) => x.rule === 'markdown-en-entrega');
    const mdApa = (t: string) => check(t, { pasadas: ['apa'] }).filter((x) => x.rule === 'markdown-en-entrega');

    for (const mal of [
      'Un **dato\nimportante** en la tabla.',
      'Un **dato\nimportante\ny claro** en la tabla.',
      'Un __dato__ claro.',
      'Un __x__ claro.',
      'Un __dato\nimportante__ claro.',
    ]) {
      assert.equal(md(mal).length, 1, `base debe marcar: ${mal}`);
      assert.equal(md(mal)[0]?.severity, 'error', `base error: ${mal}`);
      assert.equal(mdApa(mal).length, 1, `apa debe marcar: ${mal}`);
      assert.equal(mdApa(mal)[0]?.severity, 'error', `apa error: ${mal}`);
    }

    for (const bien of [
      'El resultado es x**2 * y**2 en el cálculo.',
      'Primero x**2\ny luego y**2 en la fórmula.',
      'La variable snake__case y otra foo__bar__baz quedan intactas.',
      'El valor a__b y el valor c__d no se mezclan.',
      'Complete el nombre: ____ aquí.',
      'Separado a __ b __ c con espacios.',
      'El método `__init__` y `x**2` y `**negrita**` van en código.',
      '```\n__init__\n**dato\nimportante**\n```',
      'Primer párrafo con **dato sin cerrar.\n\nSegundo párrafo con otro** cierre.',
      'Primer párrafo con __dato sin cerrar.\n\nSegundo párrafo con otro__ cierre.',
    ]) {
      assert.deepEqual(md(bien), [], `base no debe marcar: ${bien}`);
      assert.deepEqual(mdApa(bien), [], `apa no debe marcar: ${bien}`);
    }
  });
});

describe('normativa del español', () => {
  test('el signo de cierre sin apertura se marca', () => {
    assert.equal(check('Cómo estás?').filter((x) => x.rule === 'signos-de-apertura').length, 1);
    assert.deepEqual(check('¿Cómo estás?'), []);
  });

  test('el ¿ de una oración no cubre a la siguiente', () => {
    const f = check('¿Vienes? Esperamos tu respuesta!');
    assert.equal(f.filter((x) => x.rule === 'signos-de-apertura').length, 1);
  });

  test('la puntuación dentro de las comillas se marca', () => {
    assert.equal(
      check('Según el informe, «el dato es claro.»').filter(
        (x) => x.rule === 'puntuacion-dentro-de-comillas',
      ).length,
      1,
    );
    assert.deepEqual(check('Según el informe, «el dato es claro».'), []);
  });

  test('el haber impersonal plural se marca', () => {
    const f = check('Habían muchas personas y han habido cambios.');
    assert.equal(f.filter((x) => x.rule === 'haber-impersonal').length, 2);
  });

  test('el pluscuamperfecto legítimo no se marca', () => {
    // «Habían llegado» y «hubieron terminado» son perfectos correctos. Marcar
    // todo «habían» habría convertido la regla en ruido.
    assert.deepEqual(check('Habían llegado temprano y hubieron terminado antes.'), []);
  });

  test('los calcos del inglés se marcan', () => {
    const f = check('Eso no hace sentido en orden de lograrlo.');
    assert.equal(f.filter((x) => x.rule === 'calcos-del-ingles').length, 2);
  });

  test('la pasiva perifrástica es advertencia, no error', () => {
    const f = check('El estudio fue realizado por los investigadores.');
    assert.equal(f.find((x) => x.rule === 'pasiva-perifrastica')?.severity, 'warning');
  });

  test('los meses y días en mayúscula se marcan, salvo a inicio de oración', () => {
    assert.equal(
      check('Se publicó el 15 de Enero y el Lunes siguiente.').filter(
        (x) => x.rule === 'mayusculas-de-calendario',
      ).length,
      2,
    );
    assert.deepEqual(check('En enero, el lunes pasado, hubo cambios.'), []);
  });
});

describe('zonas que no se lintean como prosa', () => {
  // Lo encontró un agente al escribir una sección de fuentes: todas sus URLs
  // de video quedaban marcadas por el «?v=». Una URL lleva interrogación en su
  // cadena de consulta, almohadilla en su fragmento y puntos decimales en
  // cualquier parte, y nada de eso es prosa española.
  test('una URL no dispara los signos de apertura', () => {
    assert.deepEqual(check('Fuente: https://www.youtube.com/watch?v=abc123'), []);
    assert.deepEqual(check('Ver https://ejemplo.com/a?b=1&c=2 para el detalle.'), []);
  });

  test('una URL no dispara los números ni los hashtags', () => {
    assert.deepEqual(check('Referencia en https://ej.com/pi?v=3.14 exacta.'), []);
    assert.deepEqual(check('Etiqueta https://x.com/tag#ciencia aquí.'), []);
  });

  test('el código entre acentos graves tampoco', () => {
    assert.deepEqual(check('El archivo es `config.json?raw=true` en el repo.'), []);
  });

  test('pero la misma cadena fuera de una URL sí se marca', () => {
    // Sin esto, la protección podría estar tragándose todo el texto.
    assert.equal(check('Cómo estás?').length, 1);
    assert.equal(check('La etiqueta #ciencia aquí.').length, 1);
  });

  test('las comillas inglesas dentro de código entre acentos graves no se marcan', () => {
    // Un documento que citaba un comando salía con error por las comillas del
    // comando. Las reglas de patrón ya respetaban el código; la de comillas
    // escaneaba el texto entero sin consultar las mismas zonas.
    assert.deepEqual(check('La suite corre con `node --test "evals/*.test.ts"` desde la raíz.'), []);
  });

  test('pero las comillas de la prosa de al lado siguen marcándose', () => {
    // El canario de la prueba anterior. Una protección que se tragara el texto
    // entero, o que callara la regla en cuanto hubiera código, pasaría aquella
    // en verde. La comilla suelta del segundo caso fija además que las zonas se
    // saltan durante el recorrido: si solo se filtrara el resultado, esa comilla
    // se emparejaría con la primera de la prosa y el par de la prosa quedaría
    // sin marcar.
    const columnas = (t: string) =>
      check(t).filter((x) => x.rule === 'comillas-de-primer-nivel').map((x) => x.column);
    const junto = 'Corre `node --test "evals/*.test.ts"` y el informe dice "todo verde".';
    assert.deepEqual(columnas(junto), [junto.indexOf('"todo') + 1]);
    const suelta = 'La regla busca el carácter `"` y el informe dice "todo verde".';
    assert.deepEqual(columnas(suelta), [suelta.indexOf('"todo') + 1]);
  });

  test('ni lo que cae dentro de un bloque de código cercado', () => {
    // El mismo comando, citado en un bloque en vez de en la línea, seguía
    // disparando la regla de comillas y también las de patrón: la zona solo
    // reconocía el código de una sola línea, y el contenido de un bloque no
    // lleva acentos graves propios.
    const t =
      'Para correr la suite:\n\n```bash\nnode --test "evals/*.test.ts"\nprintf "%.2f" 3.14\n```\n\nSale en verde.';
    assert.deepEqual(check(t), []);
  });

  test('pero la prosa entre dos bloques, o tras una cerca sin cerrar, sigue midiéndose', () => {
    // El canario del bloque cercado. Un patrón codicioso iría del primer bloque
    // al último y se tragaría la prosa de en medio; uno que aceptara la cerca
    // sin cierre dejaría sin medir el resto del documento.
    const comillas = (t: string) =>
      check(t).filter((x) => x.rule === 'comillas-de-primer-nivel').length;
    const entre = '```\nuno\n```\n\nSegún el informe, "el dato es claro".\n\n```\ndos\n```';
    assert.equal(comillas(entre), 1);
    const sinCierre = '```\nuno\n\nSegún el informe, "el dato es claro".';
    assert.equal(comillas(sinCierre), 1);
  });

  test('el analizador de cercas por línea protege cierres más largos, CRLF y cercas de virgulilla con acento grave', () => {
    // Casos donde la regex vieja (`\1`, `[^`\n]*`, `[ \t]*$`) discrepaba del
    // analizador por línea: dejaba sin proteger el bloque y marcaba comillas.
    const cierreLargo = '```bash\necho "hola"\n````\n\nSale en verde.';
    assert.deepEqual(check(cierreLargo), []);

    const conCrlf = '```bash\r\necho "hola"\r\n```\r\n\r\nSale en verde.';
    assert.deepEqual(check(conCrlf), []);

    const virgulillaConBacktick = '~~~`bash`\necho "hola"\n~~~\n\nSale en verde.';
    assert.deepEqual(check(virgulillaConBacktick), []);

    // Una marca ``` en medio de la línea no abre bloque, así que la prosa sigue midiéndose.
    const enMedioDeLinea = 'Usa ``` en la línea y luego dice "el dato es claro".';
    assert.equal(
      check(enMedioDeLinea).filter((x) => x.rule === 'comillas-de-primer-nivel').length,
      1,
    );
  });
});

describe('falsos positivos que costaron caro', () => {
  test('«de una» es preposición más artículo, no coloquialismo', () => {
    // Marcaba «dentro de una sociedad mercantil». Como coloquialismo
    // rioplatense existe, pero aparece en cualquier párrafo del idioma.
    const t = 'Como dentro de una sociedad mercantil los productores trabajan separados.';
    assert.deepEqual(
      check(t, { tone: 'argumentacion-contra-doctrina' }).filter((x) => x.rule === 'coloquialismos'),
      [],
    );
  });

  test('el formato de los números y la mayúscula de título no los mide la base', () => {
    // El usuario retiró `numeros-en-espanol` y `mayusculas-de-titulo` (L44,
    // corrección): el contexto del pedido decide ese formato, y ninguna regla
    // automática lo impone. Sin esto, un texto con otra convención sale limpio en
    // la base y solo el perfil de APA mide el decimal.
    const lo_que_median = ['numeros-en-espanol', 'mayusculas-de-titulo'];
    for (const texto of [
      'El total fue 2,500.5 pesos.',
      'El valor es 3.14 exacto.',
      'Crece un 25% al año.',
      'La Historia De La Ciudad',
      'Negociaciones Estratégicas Y Alianzas Globales',
    ]) {
      assert.deepEqual(check(texto), [], texto);
      assert.deepEqual(
        check(texto, { tone: 'comunicacion-formal-impersonal' }).filter((x) => lo_que_median.includes(x.rule)),
        [],
        texto,
      );
    }
    assert.ok(!allRules().some((r) => lo_que_median.includes(r.id)), 'las dos reglas siguen declaradas');
  });
});

describe('comillas anidadas', () => {
  test('las inglesas en primer nivel se marcan', () => {
    const f = check('Según el informe, "el dato es claro".');
    assert.equal(f.filter((x) => x.rule === 'comillas-de-primer-nivel').length, 1);
  });

  test('las angulares en primer nivel son correctas', () => {
    assert.deepEqual(check('Según el informe, «el dato es claro».'), []);
  });

  test('las inglesas anidadas dentro de angulares son correctas', () => {
    // Es lo que ninguna regex distingue, y por lo que este escaneo lleva estado.
    assert.deepEqual(check('Según el informe, «el autor dice que "la teoría" funciona».'), []);
  });
});

describe('lo que el texto debe contener', () => {
  const academico =
    'La teoría del valor sostiene que el precio depende del trabajo necesario. ' +
    'Ese trabajo se mide en tiempo social y no en esfuerzo individual. ' +
    'El mercado iguala tipos de trabajo distintos entre sí cada día. ' +
    'La igualación aparece como propiedad de las cosas ante los ojos. ' +
    'Detrás de esa apariencia hay una relación entre personas concretas. ' +
    'El fetichismo nombra justamente esa inversión de la mirada corriente.';

  test('divulgacion-por-lo-concreto reclama interpelación, voz propia y ritmo cuando faltan', () => {
    const f = check(academico, { tone: 'divulgacion-por-lo-concreto' }).map((x) => x.rule).sort();
    assert.deepEqual(f, [
      'divulgacion-por-lo-concreto-interpela',
      'divulgacion-por-lo-concreto-primera-persona',
      'divulgacion-por-lo-concreto-varia-longitud',
    ]);
  });

  test('ya no se exigen preguntas retóricas, porque la prosa dejó de pedirlas', () => {
    // La reescritura de fonda cambió su ítem: ya no dice que tenga que haber
    // preguntas, dice que las que haya se respondan. La regla que exigía su
    // presencia hacía cumplir algo que la skill abandonó, así que se borró.
    assert.equal(
      allRules().filter((r) => r.id === 'fonda-preguntas-retoricas').length,
      0,
    );
  });

  test('un texto corto no tiene que cumplir esas exigencias', () => {
    // Pedirle preguntas retóricas a una nota de dos oraciones sería ruido.
    assert.deepEqual(check('Una nota breve. Nada más que eso.', { tone: 'divulgacion-por-lo-concreto' }), []);
  });

  test('comunicacion-formal-impersonal no reclama nada de eso', () => {
    const f = check(academico, { tone: 'comunicacion-formal-impersonal' }).map((x) => x.rule);
    assert.ok(!f.some((r) => r.startsWith('divulgacion-por-lo-concreto-')));
  });

  test('argumentacion-contra-doctrina reclama dispositivos de reformulación variados', () => {
    assert.ok(
      check(academico, { tone: 'argumentacion-contra-doctrina' }).some((x) => x.rule === 'reformuladores-presentes'),
    );
    const conReformuladores = `${academico} Es decir, el valor es social. Por tanto, no es natural.`;
    assert.ok(
      !check(conReformuladores, { tone: 'argumentacion-contra-doctrina' }).some(
        (x) => x.rule === 'reformuladores-presentes',
      ),
    );
  });
});

describe('capa de tono', () => {
  test('el relleno oral se marca solo donde es relleno', () => {
    const relleno = 'Es que el contrato no se firmó. Pues el plazo venció. O sea, nadie respondió.';
    assert.equal(
      check(relleno, { tone: 'comunicacion-formal-civica' }).filter((x) => x.rule === 'comunicacion-formal-civica-relleno-oral').length,
      3,
    );
    // «pues» causal a mitad de frase es correcto, y «listo», «claro» y
    // «cierto» son adjetivo, adjetivo y sustantivo antes que muletilla.
    const legitimo = 'No vino, pues estaba enfermo, y el trámite quedó listo con el dato claro y cierto.';
    assert.deepEqual(
      check(legitimo, { tone: 'comunicacion-formal-civica' }).filter((x) => x.rule === 'comunicacion-formal-civica-relleno-oral'),
      [],
    );
  });

  test('la palabra repetida no cruza el corte de párrafo', () => {
    assert.equal(
      check('El caso es muy muy grave y el juez lo lo confirmó.', { tone: 'comunicacion-formal-civica' })
        .filter((x) => x.rule === 'comunicacion-formal-civica-palabra-repetida').length,
      2,
    );
    // Un título que acaba en una palabra y un párrafo que empieza con esa
    // misma palabra son maquetación, no repetición. Con `\s` la regla los
    // marcaba, y así se descubrió corriéndola sobre las propias skills.
    assert.deepEqual(
      check('Variedad de español\n\nEspañol colombiano, con el habla de Bogotá.', {
        tone: 'comunicacion-formal-civica',
      }).filter((x) => x.rule === 'comunicacion-formal-civica-palabra-repetida'),
      [],
    );
  });

  test('la cópula de critica-de-epoca cuenta el verbo y descarta el sustantivo y el gerundio', () => {
    // La regla estuvo rota en las dos direcciones a la vez. El descarte del
    // gerundio se escribió `\p{L}+ndo`, que no describe un gerundio sino
    // cualquier palabra acabada en esas letras, así que «es profundo» y «es
    // rotundo» salían del recuento. Y contaba «el son» y «esta era», que son
    // sustantivos y no llevan verbo.
    const copula = allRules().find((r) => r.id === 'critica-de-epoca-copula');
    const re = (copula as { pattern: RegExp }).pattern;
    for (const s of [
      'El argumento es profundo',
      'El fallo es rotundo',
      'El material es blando',
      'La atención es mercancía',
      // El demostrativo como sujeto. Una versión del filtro lo mataba, y es
      // justo la oración sentenciosa que esta regla existe para contar.
      'Esta es la clave',
      'Este es el problema',
      'Esa es la razón',
      'Otra es la salida',
    ]) {
      assert.ok(re.test(s), `debería contar: ${s}`);
    }
    for (const s of ['El sistema está creciendo', 'El son cubano cambió todo', 'Esta era digital llegó']) {
      assert.ok(!re.test(s), `no debería contar: ${s}`);
    }
  });

  const larga =
    'Como dentro de una sociedad mercantil los seres humanos producen de manera separada e independiente, y como el carácter social de ese trabajo solo se manifiesta al intercambiar mercancías que son resultado del trabajo concreto y heterogéneo de muchos productores distintos, se hace necesario igualar los distintos tipos de trabajo.';

  test('comunicacion-formal-impersonal marca la oración que pasa de 30 palabras', () => {
    const f = check(larga, { tone: 'comunicacion-formal-impersonal' });
    const largas = f.filter((x) => x.rule === 'oracion-maxima');
    assert.equal(largas.length, 1);
    assert.match(largas[0]!.message, /Tiene \d+\./u);
  });

  test('sin tono, esa misma oración no se mide', () => {
    // Las longitudes son decisión de tono, no norma. La base no opina.
    assert.deepEqual(check(larga), []);
  });

  test('argumentacion-contra-doctrina tolera la oración larga a propósito', () => {
    assert.deepEqual(check(larga, { tone: 'argumentacion-contra-doctrina' }), []);
  });

  test('un tono inexistente falla en vez de pasar en silencio', () => {
    assert.throws(() => check('texto', { tone: 'inventado' }), /tono desconocido/u);
  });

  test('divulgacion-por-lo-concreto pide interpelación y la de usted la satisface', () => {
    // Antes este test decía «fonda no prohíbe el tuteo, lo exige». La base lo
    // prohíbe desde el §9.2 y el tono conserva la exigencia de interpelar, no
    // la forma. Seis oraciones porque `minSentences` es 6.
    const conUsted =
      'Fíjese en el detalle. Piense en lo que implica. La distinción no es menor. ' +
      'El término tiene dos sentidos. El primero es corriente. El segundo no lo es.';
    assert.deepEqual(
      check(conUsted, { tone: 'divulgacion-por-lo-concreto' }).filter((x) => x.rule === 'divulgacion-por-lo-concreto-interpela'),
      [],
    );

    const sinNadie =
      'El detalle importa. Lo que implica no es menor. La distinción tampoco. ' +
      'El término tiene dos sentidos. El primero es corriente. El segundo no lo es.';
    assert.ok(
      check(sinNadie, { tone: 'divulgacion-por-lo-concreto' }).some((x) => x.rule === 'divulgacion-por-lo-concreto-interpela'),
    );
  });
});

describe('capa de pasada', () => {
  const conSenales = 'Los expertos señalan que sin más preámbulo hay que actuar.';

  const ESTAS = ['atribuciones-vagas', 'racimo-de-senales', 'senalizacion'];

  test('el catálogo corre sin pedirlo: es el anti-slop, no una pasada', () => {
    // El catálogo era de la pasada y no corría solo. Lo movió D4: lo de
    // anti-slop se usa siempre, y lo de humanizar solo cuando se pide.
    const f = check(conSenales);
    assert.deepEqual(
      f.map((x) => x.rule).sort(),
      // Dos señales distintas coinciden: el racimo refuerza el aviso (C11).
      ESTAS,
    );
  });

  test('pedir humanizar no cambia lo que ya avisaba, solo suma el ritmo', () => {
    const sin = check(conSenales).map((x) => x.rule).sort();
    const con = check(conSenales, { pasadas: ['humanizar'] }).map((x) => x.rule).sort();
    assert.deepEqual(con, sin);
    const breves = 'Llegó tarde. Se fue pronto. Nadie habló. Todo siguió igual que ayer en la casa grande del pueblo.';
    assert.deepEqual(check(breves).filter((x) => x.rule === 'staccato'), []);
    assert.equal(check(breves, { pasadas: ['humanizar'] }).filter((x) => x.rule === 'staccato').length, 1);
  });

  test('una pasada inexistente falla en vez de pasar en silencio', () => {
    assert.throws(() => check('texto', { pasadas: ['inventada'] }), /pasada desconocida/u);
  });

  test('los artefactos de chatbot se marcan', () => {
    const f = check('Aquí tienes el resumen. Avísame si querés que amplíe.');
    assert.equal(f.filter((x) => x.rule === 'artefactos-de-chatbot').length, 2);
  });

  test('el relleno especulativo se marca', () => {
    const f = check('Se cree que mantiene un perfil bajo.');
    assert.equal(f.filter((x) => x.rule === 'relleno-especulativo').length, 2);
    assert.equal(f.filter((x) => x.severity === 'error').length, 0);
  });

  test('una fuente identificada no es un aviso de corte', () => {
    const f = check('Según la información disponible en el registro civil, la boda tuvo lugar en mayo.');
    assert.equal(f.filter((x) => x.severity === 'error').length, 0);
    assert.equal(f.filter((x) => x.rule === 'avisos-de-corte').length, 0);
  });

  test('un aviso de corte de conocimiento sí bloquea', () => {
    const f = check('Hasta mi última actualización, el puente seguía en obras.');
    const errores = f.filter((x) => x.severity === 'error');
    assert.equal(errores.length, 1);
    assert.equal(errores[0]!.rule, 'avisos-de-corte');
  });

  test('lo dudoso se marca como advertencia, no como error', () => {
    const f = check('El museo se erige como referencia en el ámbito.');
    const copula = f.find((x) => x.rule === 'evitacion-de-copula');
    assert.equal(copula?.severity, 'warning');
  });

  test('«Mira» queda fuera de las aperturas retóricas a propósito', () => {
    // El catálogo la lista, pero como palabra suelta es un verbo corriente y
    // marcaría media prosa legítima. Una regla que grita en falso deja de leerse.
    assert.deepEqual(check('Mira el gráfico de la página 4.', { pasadas: ['humanizar'] }), []);
    assert.deepEqual(check('Mira el gráfico de la página 4.'), []);
    // `aperturas-retoricas` es ritmo y es de la pasada: sin pedirla no corre.
    assert.deepEqual(check('Seamos sinceros, el dato no cambia.'), []);
    assert.equal(
      check('Seamos sinceros, el dato no cambia.', { pasadas: ['humanizar'] }).length,
      1,
    );
  });
});

describe('reglas estructurales', () => {
  const conPasada = { pasadas: ['humanizar'] } as const;

  test('dos oraciones cortas seguidas son ritmo, tres son staccato', () => {
    // El SKILL.md fija los dos números: «no encadenar más de dos oraciones
    // cortas» y «oraciones breves de seis a diez palabras».
    const dos = 'Llegó tarde. No importó. Después de esa demora el comité decidió posponer la votación hasta el jueves siguiente.';
    assert.deepEqual(check(dos, conPasada).filter((x) => x.rule === 'staccato'), []);

    const tres = 'Llegó tarde. No importó. Nadie dijo nada. Después de esa demora el comité decidió posponer la votación hasta el jueves.';
    const f = check(tres, conPasada).filter((x) => x.rule === 'staccato');
    assert.equal(f.length, 1);
    assert.match(f[0]!.message, /Hay 3 de 10 palabras o menos\./u);
  });

  test('la racha no cruza el corte de párrafo', () => {
    // Un punto y aparte reinicia el ritmo. Encadenar a través de él no es lo
    // que describe el patrón.
    const repartido = 'Llegó tarde. No importó.\n\nNadie dijo nada. Tampoco hacía falta.';
    assert.deepEqual(check(repartido, conPasada).filter((x) => x.rule === 'staccato'), []);
  });

  test('el párrafo que abre con etiqueta corta y cópula se marca', () => {
    const f = check('La sociedad es la estructura. Designa el conjunto de personas que conviven en un territorio y mantienen relaciones estables.', conPasada);
    const ap = f.filter((x) => x.rule === 'apertura-de-etiqueta');
    assert.equal(ap.length, 1);
    assert.match(ap[0]!.message, /la primera oración del texto/u);
  });

  test('una apertura larga no se marca aunque lleve cópula', () => {
    const largo = 'Cuando hablamos de sociedad nos referimos al entramado de relaciones que es sostenido por quienes conviven en un territorio.';
    assert.deepEqual(check(largo, conPasada).filter((x) => x.rule === 'apertura-de-etiqueta'), []);
  });

  test('una frase corta dentro del párrafo es legítima', () => {
    // El patrón 37 dice: «Si quieres una frase corta, ponla dentro del párrafo,
    // no al inicio».
    const dentro = 'Cuando hablamos de sociedad nos referimos al entramado de relaciones estables entre personas. Eso es todo.';
    assert.deepEqual(check(dentro, conPasada).filter((x) => x.rule === 'apertura-de-etiqueta'), []);
  });

  test('dos oraciones seguidas que abren con conector formal se marcan', () => {
    const f = check('Además, el dato confirma la hipótesis previa del estudio. Asimismo, el margen de error resulta menor que el declarado.');
    assert.equal(f.filter((x) => x.rule === 'conectores-de-molde-seguidos').length, 1);
  });

  test('un conector formal aislado no se marca', () => {
    // `que-preservar.md` lo dice: un solo «sin embargo» no delata nada.
    const f = check('Sin embargo, el dato confirma la hipótesis. El margen resulta menor que el declarado en el informe.');
    assert.deepEqual(f.filter((x) => x.rule === 'conectores-de-molde-seguidos'), []);
  });

  test('el markdown en el texto entregado se marca', () => {
    const f = check('- **Rendimiento:** mejora el tiempo de respuesta.');
    assert.ok(f.filter((x) => x.rule === 'markdown-en-entrega').length > 0);
  });

  test('el gerundio apilado se marca solo colgado tras coma', () => {
    const colgado = check('La paleta usa azules y verdes, reflejando el vínculo con la tierra.', conPasada);
    assert.equal(colgado.filter((x) => x.rule === 'gerundios-apilados').length, 1);

    const alInicio = check('Reflejando lo anterior, el comité aprobó el cambio propuesto en la sesión.', conPasada);
    assert.deepEqual(alInicio.filter((x) => x.rule === 'gerundios-apilados'), []);
  });

  test('el paralelismo negativo se marca como advertencia', () => {
    const f = check('No solo importa el ritmo sino también la atmósfera del conjunto.', conPasada);
    const par = f.find((x) => x.rule === 'paralelismos-negativos');
    assert.equal(par?.severity, 'warning');
  });

  test('el párrafo largo es error y el corto advertencia', () => {
    const largo = `${'palabra '.repeat(160)}final.`;
    const fLargo = check(largo, { tone: 'comunicacion-formal-impersonal' }).find((x) => x.rule === 'parrafo-maximo');
    assert.equal(fLargo?.severity, 'error');

    const corto = 'Un párrafo breve de transición que no llega a las cincuenta palabras.';
    const fCorto = check(corto, { tone: 'comunicacion-formal-impersonal' }).find((x) => x.rule === 'parrafo-minimo');
    assert.equal(fCorto?.severity, 'warning');
  });

  test('argumentacion-contra-doctrina no hereda los límites de párrafo de comunicacion-formal-impersonal', () => {
    const corto = 'Un párrafo breve de transición que no llega a las cincuenta palabras.';
    assert.deepEqual(check(corto, { tone: 'argumentacion-contra-doctrina' }), []);
  });
});

describe('densidad de vocabulario de IA', () => {
  // El catálogo es explícito: «No están prohibidas de forma absoluta, pero su
  // acumulación es una firma». Modelarlo como prohibición plana contradiría el
  // texto que la regla dice hacer cumplir.
  const opts = { pasadas: ['humanizar'] } as const;

  test('dos términos no alcanzan', () => {
    const f = check('El paradigma es robusto.', opts);
    assert.deepEqual(f.filter((x) => x.rule === 'vocabulario-de-ia'), []);
  });

  test('tres términos distintos en un párrafo sí', () => {
    const f = check('El paradigma robusto permite abordar el problema.', opts);
    const d = f.filter((x) => x.rule === 'vocabulario-de-ia');
    assert.equal(d.length, 1);
    assert.match(d[0]!.message, /Hay 3: abordar, paradigma, robusto\./u);
  });

  test('repetir el mismo término no cuenta como acumulación', () => {
    // Se miden términos distintos. Repetir una palabra es otro problema.
    const f = check('El paradigma es un paradigma y sigue siendo un paradigma.', opts);
    assert.deepEqual(f.filter((x) => x.rule === 'vocabulario-de-ia'), []);
  });

  test('se mide por párrafo, no por texto entero', () => {
    const repartido = 'El paradigma manda.\n\nEs robusto.\n\nHay que abordar eso.';
    assert.deepEqual(check(repartido, opts).filter((x) => x.rule === 'vocabulario-de-ia'), []);
  });
});

describe('fixtures', () => {
  const cuenta = (f: { rule: string }[]) => {
    const porRegla = new Map<string, number>();
    for (const x of f) porRegla.set(x.rule, (porRegla.get(x.rule) ?? 0) + 1);
    return Object.fromEntries([...porRegla].sort());
  };

  test('el fixture sucio incumple lo que dice incumplir', () => {
    assert.deepEqual(
      cuenta(check(fixture('sucio.txt'), { tone: 'comunicacion-formal-impersonal', pasadas: ['humanizar'] })),
      {
        'apertura-de-etiqueta': 1,
        'no-raya': 2,
        'punto-y-coma-espaciado': 1,
        'punto-y-coma-mayuscula': 1,
        // `apertura-de-etiqueta` y `staccato` son dos señales distintas.
        'racimo-de-senales': 1,
        staccato: 1,
      },
    );
  });

  test('el mismo fixture sin la pasada suma el techo de oración del tono', () => {
    // Esta es la precedencia vista desde el fixture, que es el sitio donde más
    // se nota: los mismos bytes dan un hallazgo más cuando nadie pidió
    // humanizar. La oración larga de `sucio.txt` incumple al tono formal y no
    // incumple a la pasada, y quien pide humanizar aceptó el criterio de la pasada.
    assert.deepEqual(cuenta(check(fixture('sucio.txt'), { tone: 'comunicacion-formal-impersonal' })), {
      'no-raya': 2,
      'oracion-maxima': 1,
      'punto-y-coma-espaciado': 1,
      'punto-y-coma-mayuscula': 1,
    });
  });

  test('el fixture limpio no da ningún hallazgo', () => {
    // Es la mitad que de verdad protege: sin ella, una regla demasiado ancha
    // pasaría los tests marcando todo.
    assert.deepEqual(check(fixture('limpio.txt'), { tone: 'comunicacion-formal-impersonal', pasadas: ['humanizar'] }), []);
  });

  test('los dos fixtures dicen lo mismo, y solo cambia la forma', () => {
    const palabras = (s: string) =>
      s.toLowerCase().replace(/[^\p{L}\s]/gu, ' ').split(/\s+/u).filter(Boolean);
    const limpio = new Set(palabras(fixture('limpio.txt')));
    const comunes = palabras(fixture('sucio.txt')).filter((w) => limpio.has(w));
    assert.ok(
      comunes.length / palabras(fixture('sucio.txt')).length > 0.6,
      'el fixture limpio se alejó del sucio: dejó de ser la misma prosa arreglada',
    );
  });
});

describe('los mensajes del verificador', () => {
  // El verificador exige «usted» a todo texto que mide, y sus mensajes son texto
  // que el agente lee para corregir. Un mensaje que vosea contradice la regla y
  // además le enseña la forma al agente: el del patrón 37 decía «Si querés una
  // frase corta, ponela dentro del párrafo», y nada lo detectó.
  test('ningún mensaje ni sugerencia tutea ni vosea', () => {
    const marca = allRules().find((r) => r.id === 'tratamiento-de-usted') as { pattern?: RegExp } | undefined;
    assert.ok(marca?.pattern, 'la regla de tratamiento existe y tiene patrón');
    const patron = new RegExp(marca.pattern.source, 'iu');
    const hallazgos: string[] = [];
    for (const r of allRules()) {
      for (const campo of ['message', 'fix'] as const) {
        const texto = (r as Record<string, unknown>)[campo];
        if (typeof texto !== 'string') continue;
        // Lo citado entre comillas es el ejemplo de lo que se marca, no el trato del mensaje.
        const m = patron.exec(texto.replace(/«[^»]*»/gu, '«»'));
        if (m) hallazgos.push(`${r.id}.${campo}: «${m[0]}»`);
      }
    }
    assert.deepEqual(hallazgos, []);
  });
});

describe('alineación de la prosa de la base con las decisiones D5, D7 y D9', () => {
  test('«aplicar para» avisa, no bloquea, y el resto de los calcos avisa también (C22)', () => {
    const f = check('Voy a aplicar para una beca.');
    const r = f.filter((x) => x.rule === 'aplicar-para');
    assert.equal(r.length, 1);
    assert.equal(r[0]!.severity, 'warning');
    assert.match(r[0]!.message, /diccionario académico/u);
    assert.deepEqual(f.filter((x) => x.severity === 'error'), []);
    assert.equal(
      check('Eso hace sentido.').find((x) => x.rule === 'calcos-del-ingles')?.severity,
      'warning',
    );
  });

  test('«en suma» no se marca en ninguna posición', () => {
    assert.deepEqual(check('Los datos coinciden. En suma, el método funciona.'), []);
    assert.deepEqual(check('En suma, los datos coinciden.\n\nEl método funciona.'), []);
  });

  test('la raya sigue bloqueando, y su mensaje no la presenta como norma de la RAE', () => {
    const f = check('La política — anunciada sin aviso — afecta a miles.').filter(
      (x) => x.rule === 'no-raya',
    );
    assert.equal(f.length, 2);
    assert.equal(f[0]!.severity, 'error');
    assert.match(f[0]!.message, /estilo de la casa/u);
    assert.match(f[0]!.message, /No es una norma de la RAE/u);
  });

  test('las comillas inglesas anidadas en angulares pasan y las de primer nivel se marcan', () => {
    assert.deepEqual(check('Dijo «la teoría “X” funciona» en el informe.'), []);
    assert.equal(
      check('Dijo “la teoría X funciona” en el informe.').filter(
        (x) => x.rule === 'comillas-de-primer-nivel',
      ).length,
      1,
    );
  });
});
