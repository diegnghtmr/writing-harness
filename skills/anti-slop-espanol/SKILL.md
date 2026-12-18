---
name: anti-slop-espanol
description: >
  Catálogo de patrones de escritura automática en español que se evitan en todo
  texto, con tono o sin él: andamiaje vacío, aperturas y cierres de molde,
  inflación de significancia, lenguaje promocional, vocabulario comodín,
  atribuciones vagas, relleno, atenuación excesiva, paralelismos de molde y
  restos de chatbot. Rige siempre, junto a «spanish-writing», sin que nadie
  lo pida: no es un tono ni una pasada, y no reescribe el texto entero. La
  reescritura profunda del ritmo, con el arnés completo, es de
  «humanizar-espanol», que solo se carga cuando el usuario lo pide.
metadata:
  author: diegnghtmr
  version: "1.0"
---

# Anti-slop: los patrones de IA que se evitan siempre

**Antes de seguir.** Si «spanish-writing» no está cargada, se carga ahora:
esta capa corre sobre sus reglas y nunca las sustituye.
Si «redactar-espanol» no está cargada, se carga también: ella decide si hay
tono y cómo se entrega el texto.
Después se lee entera `references/patrones-de-ia.md`, el catálogo en que se
apoya todo lo que sigue. Sin él esta skill es un resumen, y con un resumen no
se reconoce cada patrón.

## Contrato de uso

Este contrato resume las secciones numeradas: ellas mandan y se leen enteras.

### Activación

Rige todo texto en español que se escriba, reescriba o corrija, con tono o sin
él (sección 1). No se pide ni se desactiva: acompaña a la base. El ritmo es de
«humanizar-espanol» solo cuando se pide (sección 4).

### Reglas duras

- Artefactos de chatbot, avisos de corte, tono servil y caracteres invisibles
  no se entregan nunca (sección 2).
- Una señal aislada es advertencia, no defecto: pesa la coincidencia de señales
  distintas (sección 2).
- Tres señales distintas en el mismo pasaje se reescriben antes de entregar,
  empezando por la más fuerte y sin cambiar una por otra (sección 2).
- Al reescribir, el contenido se conserva: se cambia la fórmula, no el dato
  (sección 3).
- Cada advertencia que se deja se nombra aparte con su motivo (sección 5).
- Esta capa no decide el ritmo: cadenas de breves y aperturas de etiqueta o
  retóricas son de «humanizar-espanol» (sección 4).

### Decisiones

| Situación | Acción |
| --- | --- |
| Una sola señal del catálogo | Advertencia: se decide por contexto; puede ser la palabra exacta (sección 2) |
| Dos señales distintas en 3 párrafos consecutivos | Advertencia reforzada: revisar el pasaje y decidir si queda (sección 2) |
| Tres señales distintas en 3 párrafos consecutivos | Bloquea: reescribir el pasaje, no solo la palabra marcada (sección 2) |
| Frase de chatbot, aviso de corte o halago servil | Se borra: resto del canal, no estilo (sección 2) |
| Al corregir, fórmula en el original | Se señala con alternativa, sin rehacer el texto (sección 3) |
| Al redactar, tono pide fórmula del catálogo | Gana la base; esta capa decide si queda como aviso (sección 4) |
| El usuario pide humanizar | Esta capa sigue y se suma «humanizar-espanol» (sección 4) |

### Pasos

1. Leer enteros `references/patrones-de-ia.md` y `references/guia.md` antes de
   escribir o corregir (sección 1).
2. Escribir o corregir sin las fórmulas del catálogo (sección 3).
3. Releer buscando restos, empezando por lo que no admite excepción, y racimos (sección 2).
4. Entregar limpio y nombrar aparte cada advertencia con su motivo (sección 5).

### Entrega

Texto limpio, sin notas sobre el catálogo dentro. Aparte, cada advertencia que
se dejó con su motivo (sección 5).

### Referencias

- `references/patrones-de-ia.md`: catálogo de señales de IA con ejemplos;
  léelo entero antes de escribir o corregir (sección 1).
- `references/guia.md`: severidad, aplicación, relación entre capas, entrega y
  fuentes; léela entera antes de escribir o corregir (secciones 1 a 5).
