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

- Al corregir no se aplica tono; al redactar, exactamente uno. Traducir sin pedir registro es corregir (sección 1).
- Nunca hay respaldo: fuera de catálogo o tono por decidir se preguntan al usuario (sección 2).
- Si el usuario nombra un tono, se aplica aunque su precondición falle: la línea del tono declara la condición que no se cumple, y nunca se rechaza el pedido ni se responde con una pregunta (sección 2).
- La skill del tono se lee entera, y solo se escribe con los hechos dados, sin inventar ni atenuar ninguno (sección 3).
- Un texto con errores no se entrega, y nunca se afirma una medición que no corrió; las prohibiciones de la casa solo se omiten por pedido explícito del usuario, y se declara aparte (sección 3).
- La línea del tono lleva el nombre exacto de la skill, la categoría y el porqué; va aparte y nunca describe el texto como algo que no es (sección 3).
- «anti-slop-espanol» se carga siempre; «humanizar-espanol» y «apa-espanol» solo si el usuario los pide (sección 1).

### Decisiones

| Situación | Acción |
| --- | --- |
| El modo no queda claro | Se corrige (sección 1) |
| El usuario nombró un tono | Se aplica ese y no se recorre el enrutamiento (sección 2) |
| No nombró ninguno | Lee `references/enrutamiento.md` antes de elegir el tono (sección 2) |
| Modo corregir | La línea dice que no se aplicó tono (sección 3) |
| Archivo o documento dado | El texto va ahí; la respuesta dice dónde (sección 3) |
| Falta la herramienta de medición | Se siguen las instrucciones del proyecto; si falta, se dice (sección 3) |

### Pasos

1. Fijar el modo (sección 1).
2. Al redactar, leer `references/enrutamiento.md` antes de elegir el tono, y elegir categoría y exactamente un tono (sección 2).
3. Leer entera la skill del tono y escribir con los hechos dados (sección 3).
4. Releer y quitar lo que el usuario no afirmó ni su pedido implica (sección 3).
5. Medir, corregir y volver a medir. Las instrucciones del proyecto, en el `AGENTS.md` de la carpeta de trabajo, dicen cómo medir (sección 3).
6. Entregar con la línea del tono y las advertencias aparte. La línea del tono lleva el nombre exacto de la skill, la categoría y el porqué (sección 3).

### Entrega

Sin otro destino pedido, el texto medido va completo en la respuesta; guardarlo o medirlo no es entregarlo. Aparte, la línea del tono y cada advertencia (sección 3).

### Referencias

- `references/modo-y-entrega.md`: léela entera antes de redactar o corregir (secciones 1 y 3).
- `references/enrutamiento.md`: léela entera antes de elegir el tono (sección 2).
