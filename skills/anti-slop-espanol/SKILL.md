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

Siempre. Esta capa va con la base y se carga con ella, igual que la base rige con tono o sin él. No tiene frase de activación porque nadie la elige: quien pide un texto en español la recibe (sección 1).

### Reglas duras

- Lo que no admite excepción no se entrega y no se nombra: se borró (sección 5).
- Una señal suelta es una advertencia; varias señales distintas en un mismo pasaje son una firma (sección 2).
- Cuando coinciden 3 señales distintas dentro de una ventana de 3 párrafos consecutivos, el pasaje se reescribe antes de entregar, empezando por la señal más fuerte y sin sustituir una por otra: cambiar «juega un papel crucial» por «es fundamental» no quita la inflación, la mueve (sección 2).
- Se cambia la fórmula, no el dato: lo que el original afirmaba, con las cifras, los nombres y las atribuciones que traía, queda igual (sección 3).
- Una advertencia sin motivo es una advertencia que no se revisó (sección 5).
- Sin ese pedido, esta capa no toca la longitud de las oraciones ni de los párrafos (sección 4).

### Decisiones

| Situación | Acción |
| --- | --- |
| El texto trae una fórmula del catálogo una sola vez | Una sola aparición no prueba nada: «fascinante» puede ser la palabra exacta, y «cabe destacar que» puede estar en una cita (sección 2) |
| Dos señales distintas | Dos señales distintas en esa misma ventana refuerzan el aviso, pero todavía no bloquean (sección 2) |
| Al corregir | Al corregir, se señala cada fórmula con su alternativa y no se rehace el texto (sección 3) |
| Tono pide fórmula | Si un tono pide algo que el catálogo marca, por ejemplo una apertura enfática, gana la base y la fórmula queda como advertencia: el tono es una forma, no un permiso para el relleno (sección 4) |
| El usuario pide humanizar | Las dos conviven: pedir humanizar no apaga esta capa, la suma (sección 1) |

### Pasos

1. Leer enteros `references/patrones-de-ia.md` y `references/guia.md` antes de escribir o corregir (sección 1).
2. Escribir o corregir (sección 3).
3. Releer buscando lo que quedó, empezando por la señal más fuerte (sección 2).
4. Entregar (sección 5).

### Entrega

El texto va limpio, sin notas sobre el catálogo dentro de él. Una advertencia sin motivo es una advertencia que no se revisó (sección 5).

### Referencias

- `references/patrones-de-ia.md`: catálogo de señales de IA con ejemplos;
  léelo entero antes de escribir o corregir (sección 1).
- `references/guia.md`: severidad, aplicación, relación entre capas, entrega y
  fuentes; léela entera antes de escribir o corregir (secciones 1 a 5).
