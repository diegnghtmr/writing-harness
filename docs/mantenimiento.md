# Mantenimiento: gate, requisitos, enlaces y mapa del repositorio

[AGENTS.md](../AGENTS.md) es la guía de entrada y el flujo. Este archivo guarda el detalle que esa guía enlaza, movido sin reescribir.

## Que el gate no dependa de que alguien se acuerde

Dos redes, y las dos corren lo mismo.

```bash
node scripts/instalar-hook.ts     # aviso temprano, aborta el commit
node scripts/instalar-hook.ts --desinstalar
```

El hook se copia en vez de enlazarse, porque Git no sigue enlaces en todas las
plataformas y un hook que no corre es peor que no tenerlo: da la sensación de
estar cubierto. El precio es reinstalarlo cuando el archivo cambia. Para saltarlo
en un caso concreto, `git commit --no-verify`, que existe a propósito.

`.github/workflows/gate.yml` es la red de verdad, la que no se puede saltar.
Corre la suite y comprueba que `evals/cobertura.ts` esté regenerado.

No todos los archivos generados se protegen igual, y conviene tener presente por
qué:

```mermaid
flowchart TD
    subgraph R["Se regeneran en cualquier máquina"]
        direction TB
        CB["evals/cobertura.ts"]
        CB --> CBG["el CI lo regenera y compara<br/>git diff --exit-code"]
    end

    subgraph H["No se pueden regenerar sin el corpus"]
        direction TB
        CO["src/corpus.ts"]
        ME["src/mediciones.ts"]
        CO --> HG["cada archivo contra su propio sha256"]
        ME --> HG
    end

    subgraph C["Vive dos veces, en dos repositorios"]
        direction TB
        CT["contrato-de-evidencia.md"]
        CT --> CTG["el bloque normativo contra su huella"]
    end

    R --> S["la suite"]
    H --> S
    C --> S
```

El de arriba se compara con lo que produce el generador. Los del medio no pueden:
en la máquina del CI el corpus no está, así que se comparan consigo mismos. El de
abajo tampoco, porque su otra mitad vive en otro repositorio que este no importa.

Un juicio encontró diez defectos en este repositorio, y los encontró porque los
buscamos a mano. Estas dos redes existen para que la próxima vez no dependa de
eso.

## Requisitos

Node 22.6 o superior, nada más. El repositorio no tiene dependencias, ni build,
ni `package-lock`. Corre offline.

`detector/` es la excepción y por eso vive aparte. Necesita Python, PyTorch y dos
modelos descargados, y nada de `src/` lo importa ni la suite lo invoca. Quien no
lo instale pierde el paso 5 y ningún otro: el arnés sigue siendo Node y sigue
corriendo offline. Meterlo dentro habría convertido esa frase en mentira.

La prueba final con agentes también queda fuera de la suite. Necesita los CLI de
los agentes, red y cuota, y ninguna parte de `src/` la importa.

## Las skills instaladas son enlaces

`node scripts/instalar.ts` enlaza cada skill desde el directorio del anfitrión
hacia este repositorio, con una junction en Windows y un symlink en el resto.
Editar el repositorio cambia lo instalado en el momento. No copiar nunca: dos
copias divergen, y eso es el defecto que este repositorio existe para evitar.

El destino por defecto es `~/.agents/skills`, la convención entre clientes.
Cada herramienta mantiene además su propio directorio.

```bash
node scripts/instalar.ts                   # solo ~/.agents/skills
node scripts/instalar.ts --todos           # además, cada anfitrión que exista
node scripts/instalar.ts --destino <ruta>  # uno concreto, repetible
node scripts/instalar.ts --verificar
node scripts/instalar.ts --desinstalar
```

El script nunca borra nada. Si el nombre está ocupado por un directorio real,
se detiene y sale con 1. Con `--reemplazar` lo renombra a
`<nombre>.reemplazado` y enlaza al lado, así que siempre se puede volver atrás.

El formato `SKILL.md`, markdown con frontmatter YAML, lo lee cualquier
herramienta. Si una herramienta no tiene un directorio de skills, las skills
siguen sirviendo como documentos: se leen y se aplican igual.

**Cuidado con las copias sueltas.** Una skill enlazada y una copia vieja del
mismo nombre en otro directorio de anfitrión son dos reglas distintas con el
mismo título. Ya pasó: había un `spanish-writing` en `~/.agents/skills` idéntico
al primer commit de este repositorio, con la filosofía Camus todavía dentro de
la base. `--verificar` sobre cada anfitrión es lo que las encuentra.

**Y cuidado con los enlaces colgando, que es el mismo daño por el otro lado.**
Mover el repositorio no reescribe los enlaces que apuntan a donde estaba: siguen
ahí, con su nombre correcto, apuntando a una carpeta que ya no existe. Ninguna
skill está instalada y el listado parece completo. Ya pasó también, y con las
trece a la vez.

`--verificar` las distingue: una skill enlazada a este repositorio dice
`enlazado`, y una que apunta a otro sitio dice `enlazado-a-otro` con el destino
al lado. Ese destino es lo que hay que leer, no el nombre. Se arregla con
`--reemplazar`, que renombra en vez de borrar.

## Dónde está cada cosa

| Ruta | Qué es |
|---|---|
| `skills/redactar-espanol/` | La skill de entrada. Decide el modo, el tono y la entrega; no es una capa |
| `skills/spanish-writing/` | La base. Rige siempre |
| `skills/<id>-writing/` | Un tono |
| `skills/anti-slop-espanol/` | El catálogo de patrones de IA. Rige siempre junto a la base |
| `skills/humanizar-espanol/` | La pasada de ritmo. Solo si el usuario la pide |
| `skills/apa-espanol/` | El perfil de APA en español. Solo si el usuario pide APA |
| `src/rules.ts` | Las 127 reglas como datos, sin comportamiento y sin build |
| `src/apa.ts` | Las comprobaciones de APA que cruzan citas y referencias. Solo corren con `--pasada apa` |
| `src/docx.ts` | Lector sin dependencias de `.docx` (zip y XML de cuerpo y estilos), compartido con la prueba final |
| `src/tex.ts` | Lector sin dependencias de `.tex` (preámbulo, estructura y extracción de prosa con líneas exactas) |
| `src/documento.ts` | Comprobaciones APA de nivel de documento para `.docx` y `.tex`. Solo corren con `--pasada apa` |
| `src/check.ts` | Compone las capas y mide |
| `src/fidelidad.ts` | Compara una reescritura con su original (`--contra`): cifras, fechas, unidades, nombres propios y citas. No es una regla de `src/rules.ts` |
| `src/categorias.ts` | Las seis categorías funcionales y la asignación de los trece tonos vigentes |
| `src/enrutamiento.ts` | Las tablas de `redactar-espanol` como dato y el enrutador de dos pasos (categoría y tono) con puntuación, desempate y margen |
| `src/corpus.ts`, `src/mediciones.ts` | El registro del corpus borrado. No se editan a mano |
| `evals/` | Los gates. Cada uno falla en las dos direcciones |
| `scripts/` | Manifiesto, medición, instalación, hook, el reparto de la batería de pedidos y la prueba final con agentes reales |
| `detector/` | La herramienta opcional que mide la señal de IA. Corre por fuera |

## Qué archivo lee cada anfitrión

| Anfitrión | Archivo |
|---|---|
| Cualquiera que siga la convención AGENTS.md | `AGENTS.md` |
| Claude Code | `CLAUDE.md`, que apunta a `AGENTS.md` |
| Otro | Se agrega un puntero de una línea, no una copia |

Un puntero no se desincroniza. Una copia sí.
