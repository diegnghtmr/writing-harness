# writing-harness

Este repositorio es un arnés de redacción en español: skills que se leen y un
verificador (`node src/cli.ts`) que mide si un texto las cumple. Hay dos modos y
no se mezclan: **usar** para escribir, reescribir o corregir un texto, y
**mejorar** para cambiar el arnés. Elige uno antes de tocar nada. Para un texto
sigue el flujo de «Usar»; para cambiar una regla, un tono o el verificador, ve a
«Mejorar».

Este es el archivo canónico de instrucciones para cualquier agente que trabaje
acá. `CLAUDE.md` solo apunta a este. Si una herramienta lee otro nombre de
archivo, vale lo mismo: un puntero de una línea, nunca una copia.

## Por dónde se empieza: hay dos modos y no se mezclan

| Lo que se pidió | Modo | Dónde está el procedimiento |
|---|---|---|
| Escribir, reescribir o revisar un texto en español | **usar** | [`skills/redactar-espanol/SKILL.md`](skills/redactar-espanol/SKILL.md) |
| Agregar un tono, una regla o un corpus; tocar el verificador, un gate o una cifra | **mejorar** | [CONTRIBUTING.md](CONTRIBUTING.md) |

La diferencia no es de tamaño, es de qué se toca. **Usar el arnés no modifica
ningún archivo del arnés.** Si al escribir un texto dan ganas de ablandar una
regla que molesta, eso es cruzar de modo sin darse cuenta, y ese es exactamente
el movimiento que este repositorio existe para hacer visible: la
regla se arregla o se retira con su motivo escrito, nunca se esquiva para que
pase un texto concreto.

Un mismo pedido puede necesitar los dos, y entonces son dos trabajos seguidos y
en este orden: primero se entrega el texto, después se propone el cambio al
arnés con lo que se aprendió escribiéndolo. Los mejores arreglos de este
repositorio salieron así.


## Usar: el flujo

Sigue los pasos en orden. Cada uno termina cuando se cumple su condición de salida.

1. **Carga la skill de entrada.** Lee entera
   [`skills/redactar-espanol/SKILL.md`](skills/redactar-espanol/SKILL.md) y su
   referencia
   [`skills/redactar-espanol/references/modo-y-entrega.md`](skills/redactar-espanol/references/modo-y-entrega.md):
   decide si redactas o corriges, si va un tono y cómo se entrega. Salida: sabes el modo.
2. **Elige el tono, solo si redactas y no pidieron uno.** Si pidieron un tono por
   su nombre, úsalo. Si corriges, no enrutes: se mide sin `--tono`.
   ```bash
   node src/cli.ts --enrutar proposito=<valor>[,rasgo=si|no]
   ```
   Salida: sabes el tono: el que respondió el comando, el que pidieron por su
   nombre, o ninguno si corriges. Si el comando dice «fuera de catálogo» o «tono
   por decidir», pregunta al usuario; nunca elijas uno por defecto.
3. **Escribe con la skill delante.** Lee entero el `SKILL.md` del tono
   (`skills/<id>-writing/SKILL.md`), no su resumen. Lee también
   `skills/spanish-writing/SKILL.md`, `skills/anti-slop-espanol/SKILL.md` y su
   catálogo `references/patrones-de-ia.md`. Suma `skills/humanizar-espanol/SKILL.md`
   solo si pidieron humanizar con esas palabras, y `skills/apa-espanol/SKILL.md`
   solo si pidieron APA, con esa palabra o con el nombre de sus normas. Lee las
   referencias obligatorias de cada skill, las de su sección «Referencias»,
   enteras y antes de escribir. Al corregir no hay tono: rigen solo la base y el
   anti-slop. Salida: el texto está en un archivo guardado en UTF-8.
4. **Mide.** El texto le llega al verificador como archivo guardado en UTF-8, y
   no a través de Windows PowerShell, la versión que trae el sistema. Su `>`
   escribe UTF-16, que se rechaza. Esa entrada sale con 2. Su tubería es peor: cambia cada acento por `?`
   antes de que el verificador reciba el texto, y un `?` es UTF-8 válido, así que
   ese daño no se detecta.
   ```bash
   node src/cli.ts <archivo> [--tono <id>] [--categoria <id>] [--pasada humanizar|apa] [--contra <original>] [--permitir <regla,...>]
   ```
   Al reescribir un original, salvo para resumirlo, pasa `--contra <original>`: un `fidelidad-de-datos`
   es un error. Salida: el comando termina; el código decide el paso siguiente
   (0 limpio, 1 errores, 2 entrada rechazada o argumento inválido).
5. **Lee el resultado, corrige y mide de nuevo.** Cada hallazgo trae línea,
   columna, la sección de la skill y qué hacer en su lugar. Corrige el texto,
   no la regla. Repite desde el paso 4. Salida: sin errores bloqueantes; las
   advertencias se corrigen o se justifican.
6. **Mide la señal de IA, solo si pidieron humanizar con esas palabras.** Una
   pasada dirigida y se cierra; nunca iteres hasta que baje el número.
   ```bash
   python detector/score_es.py <archivo>
   python detector/diagnostico.py <archivo> 12
   ```
   Salida: una pasada hecha y vuelto a medir con el paso 4. Sin el detector,
   este paso no corre y el resto no cambia.
7. **Revisa lo que el verificador no ve y entrega.** Recorre la lista de
   verificación de la base y la del tono, que están en las `references/` de cada
   skill (`skills/spanish-writing/references/verificacion-y-fuentes.md` y la
   referencia de verificación de `skills/<id>-writing/references/`): la mayoría
   de las declaraciones de las skills exigen juicio y ningún programa las cubre.
   Al corregir no hay tono y se recorre solo la de la base. Entrega solo con el
   paso 5 cumplido; para `--permitir` rige la viñeta sobre `--permitir` de
   «Lo que no se hace al usar».
   Salida: el texto entregado, sin errores bloqueantes, con las listas
   recorridas y cualquier regla omitida declarada en la entrega.

### Lo que no se hace al usar

- No toques ningún archivo del arnés para que un texto pase: una regla mala es
  trabajo de **mejorar**, con su motivo escrito.
- No entregues con errores: el código de salida es la decisión.
- No saltes la medición porque el texto vaya a vivir fuera de este repositorio.
- No uses `--pasada humanizar` por rutina: solo si el usuario pidió humanizar
  con esas palabras.
- No uses `--pasada apa` porque el texto sea académico: solo cuando el usuario
  pidió APA, con esa palabra o con el nombre de sus normas.
- No uses `--permitir` como atajo. El bloqueo es el valor por defecto: primero
  se corrige el texto, y solo se usa como último recurso si es realmente
  necesario y el usuario permitió de forma explícita omitir esa prohibición de
  casa, declarando siempre en la entrega qué regla se omitió y por qué. Las
  faltas objetivas no se omiten nunca.
- No copies el `SKILL.md` al texto.
- Ninguna skill nombra al verificador, a Node ni a este repositorio, salvo
  `redactar-espanol`; no se lo agregues.

Léelo si el verificador devuelve una regla que no entiendes, o una opción que no
conoces: [`docs/verificar.md`](docs/verificar.md). Léelo si el enrutamiento
responde algo que no esperabas o si dudas de un paso: [`docs/usar.md`](docs/usar.md).

## Mejorar: el flujo corto

Antes de tocar nada lee [CONTRIBUTING.md](CONTRIBUTING.md): ahí está el
procedimiento y qué gate lleva cada cambio.

```bash
npm test                                          # la suite entera, es el gate
node --experimental-strip-types evals/gen.ts      # regenera evals/cobertura.ts; no debe dejar diferencia
node scripts/reglas-de-skills.ts --antes <ref> [skill...]   # reglas obligatorias que sobreviven a un cambio
```

Reglas: las skills declaran, el verificador mide, y no se mencionan entre sí; las
reglas viven una sola vez en `src/rules.ts`; una regla se arregla o se retira
con su motivo, nunca se esquiva. Las cifras de la documentación las comprueba
`evals/docs.test.ts`. Los archivos generados (`evals/cobertura.ts`,
`src/corpus.ts`, `src/mediciones.ts`) no se editan a mano.

## Dónde leer el detalle

| Lee | Cuándo |
|---|---|
| [`docs/usar.md`](docs/usar.md) | El procedimiento de usar en detalle: enrutamiento, qué leer al escribir, lo que no se hace |
| [`docs/verificar.md`](docs/verificar.md) | El verificador devuelve una regla o una opción que no entiendes; `--contra`, `--permitir`, la señal de IA, lo que no ve |
| [`docs/arquitectura.md`](docs/arquitectura.md) | Vas a tocar capas, el perfil de APA, una pasada o un tono, o dudas de por qué una regla es así |
| [`docs/evidencia.md`](docs/evidencia.md) | Una cifra de una skill pide su origen: corpus, mediciones y el contrato de evidencia |
| [`docs/prueba-final.md`](docs/prueba-final.md) | Vas a correr o leer la prueba final con agentes reales |
| [`docs/mantenimiento.md`](docs/mantenimiento.md) | Gate y hooks, requisitos, instalar las skills como enlaces, dónde está cada cosa y qué archivo lee cada anfitrión |
