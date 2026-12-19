# Usar el arnés: el procedimiento en detalle

[AGENTS.md](../AGENTS.md) es la guía de entrada y el flujo. Este archivo guarda el detalle que esa guía enlaza, movido sin reescribir.

## 1. El procedimiento vive en `redactar-espanol`

Esa skill se lee entera antes de escribir nada: decide si el pedido es
redactar o corregir, si corresponde un tono y cuál, y cómo se entrega el
texto. Está en
[`skills/redactar-espanol/SKILL.md`](../skills/redactar-espanol/SKILL.md).

```bash
node src/cli.ts --enrutar proposito=<valor>[,rasgo=si|no]   # solo al redactar sin tono pedido
node src/cli.ts <archivo> [--tono <id>] [--categoria <id>]  # medir; sin --tono al corregir
```

El paso que más se salta es leer entera la skill del tono elegido, y es el
que hace la diferencia: el verificador cubre 129 de las 329 declaraciones que
hacen las skills. Las otras 200 solo las pone quien leyó la skill.

## 2. Elegir el tono, si corresponde

El tono no se elige a ojo. El enrutamiento es un procedimiento determinista en
dos pasos (categoría y luego tono dentro de ella) y responde con el motivo, las
puntuaciones y el margen, para que se pueda discutir:

```bash
node src/cli.ts --enrutar proposito=comunicar-formal,comunidadAfectada=si
```

```
comunicacion-formal-civica-writing
  Texto que le explica a una comunidad algo que la afecta, con un autor que firma lo que afirma.
  Categoría: comunicacion-formal (Comunicación formal), puntuación 6, segundo: ninguna (0), margen 6.
  Tono: comunicacion-formal-civica (comunicacion-formal-civica-writing), puntuación 4, segundo: comunicacion-formal-impersonal (2), margen 2.
  Reclamado por: paso 1 (proposito:comunicar-formal, comunidadAfectada); paso 2 (comunidadAfectada, proposito:comunicar-formal).
  Paso 11 de 13 de la lista de redactar-espanol (categoría comunicacion-formal).
```

El eje `proposito` es obligatorio (`explicar`, `informar`, `argumentar`,
`interpretar`, `instruir`, `comunicar-formal`, `investigar` u `otro`): si falta,
`--enrutar` sale con código 2 y lo pide. Los rasgos de forma (`RASGOS` en
`src/enrutamiento.ts`) admiten tres valores: `si`, `no` y `desconocido` (omitir
un rasgo equivale a `desconocido`, nunca a `no`; escribir su nombre sin `=valor`
equivale a `=si`). Además existe el eje opcional `registro` (`formal`,
`divulgacion` o `desconocido`). La ayuda del comando lista las seis categorías,
los propósitos y cada rasgo con las rutas que lo leen y su motivo.

En los dos pasos gana la opción de mayor puntuación, y ante un empate decide:
(a) más exigencias cumplidas; (b) la opción más estrecha según su campo `ancho`;
(c) el orden alfabético. Nunca existe respaldo silencioso (D18): si ninguna
categoría reclama el pedido con al menos un rasgo explícito, el comando
responde «fuera de catálogo» y debes preguntar al usuario qué categoría o tono
quiere usar; si una categoría reclama el pedido en el paso 1 pero ningún tono
dentro de ella coincide en el paso 2, conserva la categoría, responde «tono por
decidir» con la lista de tonos de esa categoría y debes preguntar al usuario
qué tono aplicar (nunca elige uno por defecto ni borra la categoría). Un relato
propio (`relatoPropio=si`) en registro formal puntúa en `comunicacion-formal`
incluso con `proposito=otro`, pero no elige `comunicacion-formal-impersonal`:
ese tono exige `proposito=comunicar-formal` y el relato solo suma, así que con
otro propósito queda «tono por decidir». Sin registro formal, `relatoPropio` no
reclama categoría por sí solo, de modo que con `proposito=otro` queda fuera de
catálogo (si el pedido declara otro propósito del catálogo, como
`proposito=comunicar-formal`, manda ese propósito). Del mismo modo,
`divulgacion-por-lo-concreto` exige `divulgacion=si`: `proposito=explicar` o
`informar` solos dejan `divulgacion` en «tono por decidir». Repetir una misma clave en
`--enrutar` o repetir `--categoria` con valores contradictorios sale con código
2 (un duplicado idéntico aplica una sola vez). Ningún rasgo reclama una ruta
por el ámbito del pedido: que el texto sea para la universidad no dice qué hace
por su lector.

**Al corregir no se enruta; se mide sin `--tono`.** La forma ya es de quien
escribió el texto. Si se pide un tono por su nombre al redactar, ese tono se
aplica directamente y el enrutamiento no se recorre.

## 3. Escribir con la skill delante

Se lee el `SKILL.md` del tono elegido y, enteras, las referencias que manda
leer. El `SKILL.md` está en `skills/<id>-writing/SKILL.md` y es un contrato de
uso que no enuncia reglas: lista las referencias, da el mapa de sus secciones
y los pasos con su sección. Las reglas, con sus condiciones y excepciones,
están en `skills/<id>-writing/references/`: qué decide ese tono, qué se midió
y qué no vale de esa medición, el ritmo en cifras, la voz, la estructura, los
recursos y una lista de verificación numerada, que está en sus
`references/`.

Se leen además siempre, enteras y antes de escribir, cada capa y todas las
referencias que lista en su sección `### Referencias`, en este orden:

- `skills/redactar-espanol/SKILL.md` y sus referencias (`modo-y-entrega.md` y
  `enrutamiento.md`), que ya decidieron el modo, el tono y la entrega en el
  paso 1.
- `skills/spanish-writing/SKILL.md` y todas sus referencias, la base, que rige
  en todos los casos.
- `skills/anti-slop-espanol/SKILL.md` y todas sus referencias (`guia.md` y
  `patrones-de-ia.md`), que rigen siempre junto a la base: no se piden ni se
  desactivan.
- `skills/humanizar-espanol/SKILL.md` y todas sus referencias, solo si el
  usuario pidió humanizar con esas palabras. Lleva a fondo el ritmo y se apoya
  en el catálogo de `anti-slop-espanol`, que se lee entero igual.
- `skills/apa-espanol/SKILL.md` y todas sus referencias, solo si el usuario
  pidió APA, con esa palabra o con el nombre de sus normas (D14). Es el perfil
  de la edición oficial en español: citas, referencias, bloques de cita, IA
  generativa y lenguaje sin sesgos. No es un tono y se suma a los demás. Lo que
  depende del texto de El Manual Moderno, que no se pudo leer, está marcado como
  provisional en la skill.

## 7. Lo que no se hace al usar

- **No se toca una regla para que pase un texto.** Si la regla está mal, eso es
  el modo mejorar, va con su motivo escrito y lleva su gate.
- **No se entrega con errores.** El código de salida es la decisión, no una
  sugerencia.
- **No se salta la verificación porque el texto no viva acá.** Un texto que se
  va a pegar en otro lado se mide igual, desde donde esté.
- **No se corre `--pasada humanizar` por rutina.** Marca como defecto giros que
  en un texto concreto son la palabra exacta.
- **No se corre `--pasada apa` porque el texto sea académico.** Solo cuando el
  usuario pidió APA. Levanta prohibiciones de casa, y nadie las levanta por
  suponer lo que una universidad quiere.
- **No se corre `--permitir` como atajo.** El bloqueo es el valor por defecto:
  primero se corrige el texto, y solo se usa como último recurso si es realmente
  necesario y el usuario permitió de forma explícita omitir esa prohibición de
  casa, declarando siempre en la entrega qué regla se omitió y por qué. Las
  faltas objetivas no se omiten nunca.
- **No se mide el formato de los números ni la mayúscula de título como si
  hubiera una regla.** Los decide el contexto del pedido, y el verificador no
  los mide: la base los deja a quien escribe, y el perfil de APA fija los suyos.
- **No se copia el `SKILL.md` al texto.** La skill decide la forma; no aparece
  en el entregable.


