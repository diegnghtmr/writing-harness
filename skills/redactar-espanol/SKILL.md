---
name: redactar-espanol
description: >
  Entrada de las skills de redacción en español. Decide si el pedido es
  redactar o corregir, si corresponde una skill de tono y cuál, y cómo se
  entrega el texto. Carga la base normativa «spanish-writing» y, cuando hay
  tono, la skill de ese tono. No contiene reglas de escritura: viven en la base
  y en cada tono. Úsese siempre que se pida escribir, redactar, reescribir,
  corregir, revisar, mejorar o pulir un texto en español, o traducir uno al
  español, con fórmulas como «redacta un texto», «escribe esto en español»,
  «corrige este texto», «revisa la redacción», «mejora este texto» o «traduce
  este texto al español», y cárguese antes que cualquier otra skill de
  redacción en español, incluida la base: es la que decide qué más se carga.
metadata:
  author: diegnghtmr
  version: "1.0"
---

# Entrada: modo, tono y entrega de un texto en español

**Antes de seguir.** Si «spanish-writing» no está cargada, se carga ahora:
sus reglas rigen todo texto en español y esta skill no agrega ninguna. Elegido
el tono, su skill se carga enseguida, antes de escribir una línea.

## Contrato de uso

Este contrato resume las secciones numeradas: ellas mandan y se leen enteras.

### Activación

Todo pedido de escribir, corregir o traducir un texto en español (sección 1).

### Reglas duras

- Traducir un texto al español, sin pedir un registro para la traducción, es corregir: la forma es de quien lo escribió en el idioma original (sección 1).
- Si quedó fuera de catálogo, no se inventa ningún tono: se pregunta al usuario qué categoría o tono quiere usar antes de redactar (sección 3).
- Aunque su precondición falle, el texto se escribe con ese tono y la línea del tono declara la condición que no se cumple; nunca se rechaza el pedido ni se responde con una pregunta (sección 2.3).
- Se escribe solo con los hechos que el usuario dio o que su pedido implica, sin inventar ninguno y sin atenuar los que dio (sección 3).
- Un texto con errores no se entrega. Nunca se afirma una medición que no corrió (sección 3).
- Sin ese permiso expreso, las prohibiciones de la casa siguen bloqueando (sección 3).
- La línea nunca describe el texto como algo que no es. Esa línea va aparte, fuera del texto (sección 3).

### Decisiones

| Situación | Acción |
| --- | --- |
| El modo no queda claro | Si no la pidió, se corrige (sección 1) |
| El usuario nombró un tono | Si el usuario pide un tono, ese tono se aplica y el enrutamiento no se recorre (sección 2.3) |
| No se pidió humanizar | `anti-slop-espanol` no es un modo ni una pasada: es una capa que se carga siempre, junto a la base, en los dos modos y con tono o sin él (sección 1) |
| Modo corregir | Al corregir, dice que no se aplicó ningún tono y por qué: la forma es de su autor (sección 3) |
| Archivo o documento dado | Ver (sección 3) |
| Falta la herramienta de medición | Ver (sección 3) |

### Pasos

1. Fijar el modo (sección 1).
2. Al redactar, leer `references/enrutamiento.md` entera antes de elegir el tono (sección 2).
3. Leer entera la skill del tono (sección 3).
4. Releer contra el pedido (sección 3).
5. Medir y corregir; las instrucciones del proyecto, en el `AGENTS.md` de la carpeta de trabajo, dicen cómo (sección 3).
6. Entregar con la línea del tono (sección 3).

### Entrega

Si el usuario no pidió ponerlo en otro sitio, el texto medido va completo y tal cual en la respuesta al usuario, en prosa llana y con el formato de entrega de la base. Cada advertencia que quede se nombra aparte, con el motivo por el que el contexto la justifica (sección 3).

### Referencias

- `references/modo-y-entrega.md`: léela entera antes de redactar o corregir (secciones 1 y 3).
- `references/enrutamiento.md`: léela entera antes de elegir el tono (sección 2).
