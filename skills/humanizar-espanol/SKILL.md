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

Es una pasada que se ejecuta sobre un texto ya redactado, y solo cuando el usuario la pide de forma explícita (sección 5).

### Reglas duras

- Esta skill hereda íntegras las reglas de «spanish-writing» y no las repite. Son obligatorias y nunca se sacrifican en nombre de la «naturalidad» (sección 5).
- Aquí hay un choque con la regla de no añadir información, y se resuelve así: el humanizador no inventa datos ni citas, porque una cita falsa es a la vez un tell (ver el patrón de relleno especulativo) y una falta académica (sección 4).
- El ciclo admite como máximo dos rondas de diagnóstico y reescritura (sección 6).
- Dicho de otro modo, tras la segunda se entrega el texto aunque el puntaje no haya bajado, y nunca se sigue hasta que el número baje: perseguir la métrica produce el parafraseo uniforme que los propios detectores marcan (sección 6).
- Cotejar cifras, fechas, unidades, nombres propios y citas: ver (sección 6).

### Decisiones

| Situación | Acción |
| --- | --- |
| Cortas seguidas de «comunicacion-formal-impersonal-writing» | Lo único que le está permitido sobrescribir es el ritmo: si el texto viene de «comunicacion-formal-impersonal-writing» y trae cadenas de oraciones cortas, esta pasada puede fundirlas, porque la petición explícita de humanizar es lo que autoriza ese cambio de criterio (sección 5) |

### Pasos

1. Leer enteras las referencias y el catálogo de «anti-slop-espanol»; escribir un borrador (sección 6).
2. Auditar el borrador con cinco comprobaciones, en este orden: arranques de párrafo, puntos por línea, raya, pares simétricos y colocaciones previsibles (sección 6).
3. Reescribir la versión final (sección 6); pasar la lista de verificación (sección 8); entregar (sección 9).

### Entrega

Al humanizar, entrega únicamente la versión final humanizada, sin preámbulos ni explicaciones, salvo que el usuario pida el detalle de los cambios (sección 9).

### Referencias

- `references/principios.md`: léela entera antes de reescribir (secciones 1, 2, 3 y 5).
- `references/estrategias.md`: léela entera antes de reescribir (sección 4).
- `references/flujo-y-verificacion.md`: léela entera antes de auditar (secciones 6 a 9).
- `references/que-preservar.md`: léela entera antes de auditar.
- `references/fuentes.md`: solo si se pregunta por las fuentes.
