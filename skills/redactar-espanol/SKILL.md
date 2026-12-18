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

**Antes de seguir.** Si «spanish-writing» no está cargada, se carga ahora.

## Contrato de uso

### Activación

Ver (sección 1).

### Referencias

Las reglas, con sus condiciones y excepciones, viven en estos archivos; este contrato no las repite.

- `references/enrutamiento.md`: léela entera antes de elegir el tono.
- `references/modo-y-entrega.md`: léela entera antes de redactar o corregir.

### Mapa

| Archivo | Sección | Título |
| --- | --- | --- |
| modo-y-entrega.md | 1 | El modo |
| enrutamiento.md | 2 | El tono, al redactar |
| modo-y-entrega.md | 3 | La entrega |

### Pasos

1. Fijar el modo (sección 1).
2. Leer `references/enrutamiento.md` entera antes de elegir el tono (sección 2).
3. Elegir el tono (secciones 2.1, 2.2 y 2.3).
4. Cargar la skill del tono elegido (sección 3).
5. Releer contra el pedido (sección 3).
6. Medir y corregir (sección 3).
7. Entregar con la línea del tono (sección 3).

### Entrega

Ver (sección 3).
