// La puntuación de la base (U4: C19, C20, C22, C23 y C24).
//
// Una prueba por caso, y cada familia con su canario: la regla que marca lo
// malo y deja pasar lo bueno parecido. Sin el canario, un patrón demasiado
// ancho pasa en verde mientras marca texto correcto.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { check } from '../src/check.ts';
import { allRules } from '../src/rules.ts';
import { ERRORES_PENDIENTES, PROVISIONALES } from './severidad.ts';

const de = (texto: string, id: string) => check(texto).filter((f) => f.rule === id);
const ids = (texto: string) => [...new Set(check(texto).map((f) => f.rule))];

describe('C19: la jerarquía de las comillas', () => {
  test('las inglesas anidadas dentro de las latinas pasan', () => {
    assert.deepEqual(check('Según el informe, «el autor dice que “la teoría” funciona».'), []);
  });

  test('las simples en el tercer nivel pasan', () => {
    assert.deepEqual(check('Según el informe, «el autor señala que “la teoría ‘X’ es correcta”».'), []);
  });

  test('las inglesas en primer nivel, sin latinas, son error', () => {
    const f = de('Según el informe, “el dato es claro”.', 'comillas-de-primer-nivel');
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'error');
  });

  test('las rectas en primer nivel se marcan igual', () => {
    assert.equal(de('Según el informe, "el dato es claro".', 'comillas-de-primer-nivel').length, 1);
  });

  test('las inglesas después de cerrar las latinas vuelven a ser primer nivel', () => {
    // Canario del escaneo con estado: una cuenta que no baja al cerrar daría
    // por buenas las inglesas que vienen detrás.
    const t = 'Dijo «sí» y luego “no” en el informe.';
    assert.equal(de(t, 'comillas-de-primer-nivel').length, 1);
  });

  test('las inglesas no están prohibidas: el mensaje no las presenta como tal', () => {
    const f = de('Según el informe, “el dato es claro”.', 'comillas-de-primer-nivel')[0]!;
    assert.doesNotMatch(f.message, /prohib/u);
  });
});

describe('C20: la puntuación fuera de las comillas', () => {
  test('el punto y coma tras la comilla angular de cierre es error', () => {
    const f = de('Dijo «sí;» y se fue.', 'puntuacion-dentro-de-comillas');
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'error');
  });

  test('los dos puntos dentro de la comilla angular de cierre son error', () => {
    assert.equal(de('Escribió «sigue:» y calló.', 'puntuacion-dentro-de-comillas').length, 1);
  });

  test('el punto y la coma dentro siguen marcándose', () => {
    assert.equal(de('Dijo «sí.»', 'puntuacion-dentro-de-comillas').length, 1);
    assert.equal(de('Dijo «sí,» y se fue.', 'puntuacion-dentro-de-comillas').length, 1);
  });

  test('las inglesas de cierre con puntuación dentro se marcan', () => {
    assert.equal(de('Dijo «que “sí.” y se fue».', 'puntuacion-dentro-de-comillas').length, 1);
    assert.equal(de('Dijo «que “sí;” y se fue».', 'puntuacion-dentro-de-comillas').length, 1);
  });

  test('las rectas de cierre con puntuación dentro se marcan', () => {
    assert.equal(de('Dijo "sí." y se fue.', 'puntuacion-dentro-de-comillas').length, 1);
  });

  test('la puntuación fuera de la comilla pasa, en las tres clases', () => {
    assert.deepEqual(de('Dijo «sí»; luego, «no»: eso.', 'puntuacion-dentro-de-comillas'), []);
    assert.deepEqual(de('Dijo «que “sí”, y se fue».', 'puntuacion-dentro-de-comillas'), []);
    assert.deepEqual(de('Dijo "sí"; y se fue.', 'puntuacion-dentro-de-comillas'), []);
  });

  test('«etc.» entre comillas no se marca: el punto es de la abreviatura', () => {
    assert.deepEqual(de('La abreviatura «etc.» cierra listas.', 'puntuacion-dentro-de-comillas'), []);
    assert.deepEqual(de('Citó «libros, revistas, etc.» sin más.', 'puntuacion-dentro-de-comillas'), []);
  });

  test('los puntos suspensivos de una cita truncada no se marcan', () => {
    assert.deepEqual(de('Citó «el comienzo...» y calló.', 'puntuacion-dentro-de-comillas'), []);
  });

  test('una comilla recta que abre tras dos puntos no se confunde con una de cierre', () => {
    assert.deepEqual(de('Escribió:"hola" en la nota.', 'puntuacion-dentro-de-comillas'), []);
  });
});

describe('C24: los puntos suspensivos', () => {
  test('tres puntos pasan', () => {
    assert.deepEqual(check('Llegó tarde... No importó.'), []);
  });

  test('el carácter único «…» vale por los tres puntos', () => {
    assert.deepEqual(check('Llegó tarde… No importó.'), []);
  });

  test('cuatro puntos son error', () => {
    const f = de('Llegó tarde.... No importó.', 'puntos-suspensivos');
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'error');
  });

  test('más de cuatro puntos también', () => {
    assert.equal(de('Llegó tarde...... No importó.', 'puntos-suspensivos').length, 1);
  });

  test('dos puntos seguidos son error', () => {
    assert.equal(de('Llegó tarde.. No importó.', 'puntos-suspensivos').length, 1);
  });

  test('el carácter «…» con un punto detrás cuenta como cuatro', () => {
    assert.equal(de('Llegó tarde…. No importó.', 'puntos-suspensivos').length, 1);
  });

  test('un rango de dos puntos entre cifras no se marca', () => {
    assert.deepEqual(de('Las páginas 1..10 faltan.', 'puntos-suspensivos'), []);
  });

  test('el espacio antes de los puntos suspensivos es error', () => {
    const f = de('Llegó tarde ... No importó.', 'puntos-suspensivos-espaciados');
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'error');
    assert.equal(de('Llegó tarde … No importó.', 'puntos-suspensivos-espaciados').length, 1);
  });

  test('los puntos suspensivos pegados, tras coma o entre signos no se marcan', () => {
    assert.deepEqual(de('Uno, dos, ... diez.', 'puntos-suspensivos-espaciados'), []);
    assert.deepEqual(de('Citó «...el final» y [...] el resto (...).', 'puntos-suspensivos-espaciados'), []);
    assert.deepEqual(de('...y entonces calló.', 'puntos-suspensivos-espaciados'), []);
  });

  test('«etc.» con puntos suspensivos es error', () => {
    const f = de('Compró libros, revistas, etc... y se fue.', 'etc-con-puntos-suspensivos');
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'error');
  });

  test('«etc.» con el punto duplicado o con el carácter «…» también', () => {
    assert.equal(de('Compró libros, etc.. y se fue.', 'etc-con-puntos-suspensivos').length, 1);
    assert.equal(de('Compró libros, etc… y se fue.', 'etc-con-puntos-suspensivos').length, 1);
  });

  test('«etc.» con su punto único pasa, y «etcétera» también', () => {
    assert.deepEqual(check('Compró libros, revistas, etc. Después se fue.'), []);
    assert.deepEqual(check('Compró libros, revistas, etcétera.'), []);
  });

  test('los puntos suspensivos dentro de código o de una URL no se miden', () => {
    assert.deepEqual(check('Corre `ls ../..` y mira https://ej.com/a/../b para el detalle.'), []);
  });
});

describe('C23: los dos puntos', () => {
  test('dos puntos tras preposición son error', () => {
    const f = de('El informe trata de: salud, empleo y vivienda.', 'dos-puntos-tras-preposicion');
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'error');
  });

  test('dos puntos tras «como» son error', () => {
    assert.equal(de('Hay varios países, como: Chile, Perú y Bolivia.', 'dos-puntos-tras-preposicion').length, 1);
  });

  test('dos puntos tras otras preposiciones también', () => {
    assert.equal(de('Se refiere a: los tres casos.', 'dos-puntos-tras-preposicion').length, 1);
    assert.equal(de('Se compone con: tres piezas.', 'dos-puntos-tras-preposicion').length, 1);
  });

  test('dos puntos tras un elemento anunciador pasan', () => {
    assert.deepEqual(check('Los países son los siguientes: Chile, Perú y Bolivia.'), []);
    assert.deepEqual(check('Hay tres factores: clima, suelo y agua.'), []);
    assert.deepEqual(check('El autor afirma: «la teoría funciona».'), []);
  });

  test('una etiqueta de línea que empieza por preposición no se marca', () => {
    assert.deepEqual(de('De: Ana\nPara: Luis', 'dos-puntos-tras-preposicion'), []);
    assert.deepEqual(de('Elige la opción a: la primera.', 'dos-puntos-tras-preposicion'), []);
  });

  test('las horas y las proporciones no cuentan como dos puntos', () => {
    assert.deepEqual(check('La reunión es a las 10:30 y la razón es 3:1.'), []);
  });

  test('dos puntos entre el verbo y su complemento avisan, sin bloquear', () => {
    const f = de('Los factores son: clima, suelo y agua.', 'dos-puntos-tras-verbo');
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'warning');
    assert.equal(de('El plan incluye: tres fases.', 'dos-puntos-tras-verbo').length, 1);
  });

  test('un verbo de habla antes de una cita no se marca', () => {
    assert.deepEqual(de('El autor dijo: «la teoría funciona».', 'dos-puntos-tras-verbo'), []);
    assert.deepEqual(de('El autor afirma: la teoría funciona.', 'dos-puntos-tras-verbo'), []);
  });

  test('una mayúscula de palabra gramatical tras dos puntos avisa', () => {
    const f = de('Hay una razón: La lluvia no paró.', 'mayuscula-tras-dos-puntos');
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'warning');
  });

  test('la minúscula tras dos puntos pasa', () => {
    assert.deepEqual(de('Hay una razón: la lluvia no paró.', 'mayuscula-tras-dos-puntos'), []);
  });

  test('las excepciones de mayúscula no se marcan: cita, nombre propio, saludo y fórmula', () => {
    assert.deepEqual(de('Hay una razón: «La lluvia» no paró.', 'mayuscula-tras-dos-puntos'), []);
    assert.deepEqual(de('Viajó con él: Marta Ruiz lo sabe.', 'mayuscula-tras-dos-puntos'), []);
    assert.deepEqual(de('Estimado cliente:\nLa entrega llegó hoy.', 'mayuscula-tras-dos-puntos'), []);
    assert.deepEqual(de('Querido Juan: Te escribo hoy.', 'mayuscula-tras-dos-puntos'), []);
  });

  test('un solo texto con las tres faltas las reporta cada una por su regla', () => {
    // Canario del conjunto: las reglas no se pisan entre sí.
    const t = 'Se trata de: tres cosas. Los pasos son: uno. Hay una razón: La lluvia.';
    assert.deepEqual(
      ids(t).filter((r) => r.startsWith('dos-puntos')).sort(),
      ['dos-puntos-tras-preposicion', 'dos-puntos-tras-verbo'],
    );
    assert.deepEqual(de(t, 'mayuscula-tras-dos-puntos').length, 1);
  });
});

describe('C22: los calcos del inglés avisan', () => {
  test('«hacer sentido» avisa y no bloquea', () => {
    const f = de('Eso no hace sentido.', 'calcos-del-ingles');
    assert.equal(f.length, 1);
    assert.equal(f[0]!.severity, 'warning');
  });

  test('el mensaje deja pasar lo que el diccionario recoge', () => {
    const f = de('Eso no hace sentido.', 'calcos-del-ingles')[0]!;
    assert.match(f.message, /diccionario/u);
  });

  test('sigue marcando el resto de la lista', () => {
    assert.equal(de('Lo hizo en orden de lograrlo, jugando un papel menor.', 'calcos-del-ingles').length, 1);
    assert.equal(de('Actúa bajo circunstancias difíciles y juega un papel.', 'calcos-del-ingles').length, 2);
  });

  test('ya no figura entre los errores pendientes y es provisional', () => {
    assert.equal('calcos-del-ingles' in ERRORES_PENDIENTES, false);
    assert.equal(PROVISIONALES['calcos-del-ingles'], 'C22');
    assert.equal(allRules().find((r) => r.id === 'calcos-del-ingles')?.calibracion, 'provisional');
  });
});

describe('PRESERVE: lo que no se tocó', () => {
  test('los signos de apertura siguen marcándose', () => {
    assert.equal(de('Cómo estás?', 'signos-de-apertura').length, 1);
    assert.deepEqual(check('¿Cómo estás?'), []);
  });

  test('el punto y coma sigue exigiendo minúscula y pegado', () => {
    assert.equal(de('No es evidente; Es un asunto de método.', 'punto-y-coma-mayuscula').length, 1);
    assert.equal(de('No es evidente ; exige distinguir.', 'punto-y-coma-espaciado').length, 1);
    assert.deepEqual(check('No es evidente; exige distinguir.'), []);
  });
});
