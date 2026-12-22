---
name: humanizar-espanol
description: >
  Humaniza textos en español neutro académico: reescribe prosa de apariencia
  automática (generada por IA o demasiado uniforme) para que recupere la firma
  natural de un autor humano (variación de ritmo, imprevisibilidad léxica
  controlada, concreción y cohesión orgánica) sin perder el rigor ni la
  corrección de la RAE y la ASALE. Disparar ÚNICAMENTE cuando el usuario lo pida
  de forma explícita con fórmulas como «humaniza este texto», «hazlo más
  humano», «dale un estilo humano», «que suene a persona», «quita el tono
  robótico», «que no parezca escrito por IA» o «que no parezca de ChatGPT». NO
  disparar en peticiones generales de redacción, corrección, traducción o mejora
  de estilo sin mención explícita de lo humano: para esas tareas se usa
  «redactar-espanol».
metadata:
  author: diegnghtmr
  version: "1.0"
---

# Humanizar textos en español neutro académico

**Antes de seguir.** Si «spanish-writing» no está cargada, se carga ahora:
esta pasada corre sobre sus reglas y nunca las sustituye.
Si «redactar-espanol» no está cargada, se carga también: decide el tono y la entrega.
Si «anti-slop-espanol» no está cargada, se carga también: su catálogo es el que
esta pasada lleva a fondo.
Después se leen enteros, antes de tocar el texto, `references/patrones-de-ia.md` de esa skill y `references/que-preservar.md` de esta. Esta skill sin ellos es un resumen, y con un resumen no se identifica cada patrón.

## Contrato de uso

Este contrato resume las secciones numeradas: ellas mandan y se leen enteras.

### Activación

Solo si el usuario lo pide de forma explícita (sección 1); es una pasada, no un tono (sección 5).

### Reglas duras

- «spanish-writing» se hereda íntegra y nunca se sacrifica; del tono solo se sobrescribe el ritmo (sección 5).
- Las cifras, fechas, unidades, nombres propios y citas quedan idénticas, y no se inventan datos (secciones 4, 6 y 8).
- El detector es un diagnóstico y no una meta: como máximo dos rondas de diagnóstico, y tras la segunda se entrega sea cual sea el puntaje (sección 6).
- No se encadenan más de dos oraciones cortas, y ningún párrafo abre con una frase corta de etiqueta (secciones 4 y 6).
- Se alterna el ritmo y se borran las firmas del generador (sección 4).
- En texto académico, ni tuteo ni opiniones ni primera persona inyectadas (sección 4).

### Decisiones

| Situación | Acción |
| --- | --- |
| Texto de «comunicacion-formal-impersonal-writing» con cortas seguidas | Pueden fundirse, porque se pidió humanizar (sección 5) |
| Muestra propia | Se analiza y la voz se ajusta a ella (sección 6) |
| Falta un dato | Se pide al autor, no se inventa (sección 4) |
| Divulgación u opinión | Cabe más personalidad (sección 4) |
| Pide el detalle de cambios | Va después del texto, separado (sección 9) |

### Pasos

1. Leer enteras las referencias y el catálogo de «anti-slop-espanol» e identificar cada patrón (sección 6).
2. Escribir un borrador con ritmo variado, concreción y registro adecuado (sección 6).
3. Auditar: arranques, puntos por línea, raya, pares simétricos y colocaciones previsibles (sección 6).
4. Reescribir la versión final, definitiva solo cuando pasa esas comprobaciones (sección 6).
5. Pasar la lista de verificación (sección 8) y entregar (sección 9).

### Entrega

Solo la versión final humanizada; el detalle de cambios, si se pide, va después y separado (sección 9).

### Referencias

- `references/principios.md`: léela entera antes de reescribir (secciones 1, 2, 3 y 5).
- `references/estrategias.md`: léela entera antes de reescribir (sección 4).
- `references/flujo-y-verificacion.md`: léela entera antes de auditar (secciones 6 a 9).
- `references/que-preservar.md`: léela entera antes de auditar.
- `references/fuentes.md`: solo si se pregunta por las fuentes.
