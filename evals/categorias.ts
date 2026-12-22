// Evaluación de cobertura del enrutador de dos pasos (§4.2, D18).
//
// Vive en un módulo llano (y no dentro del test) para poder reutilizarse sobre
// cualquier conjunto de pedidos: la batería de `evals/pedidos.ts` hoy y el
// conjunto de pedidos reales de U10b mañana.

import { CATEGORIAS, CATEGORIA_IDS, type CategoriaId } from '../src/categorias.ts';
import { RASGOS, RUTAS, RUTA_IDS, type RasgoId, type Rasgos, type Ruta, type Sugerencia } from '../src/enrutamiento.ts';

export type CasoDeEvaluacion = {
  pedido: string;
  rasgos: Rasgos;
};

export type InformeDeCobertura = {
  /** Pedidos sin categoría que tampoco salieron marcados como «fuera-de-catalogo». */
  sinCategoria: string[];
  /** Pedidos que ninguna categoría reclamó con puntuación > 0 o cuyos reclamos no corresponden a la entrada. */
  respaldoSilencioso: string[];
  /** Pedidos con destino «enrutado» que recibieron categoría pero no recibieron tono, o «tono-por-decidir» sin lista válida de tonos. */
  sinTono: string[];
  /** Pedidos donde algún paso ganó sin ningún rasgo o propósito respaldado por la entrada. */
  soloPorDefecto: string[];
  /** Pedidos con categoría reclamada explícitamente y destino «tono-por-decidir» (estado válido, contado). */
  tonoPorDecidir: string[];
  /** Pedidos marcados explícitamente «fuera-de-catalogo» (estado válido, contado). */
  fueraDeCatalogo: string[];
  /** Categorías de `CATEGORIA_IDS` que ningún pedido del conjunto alcanzó. */
  categoriasInalcanzables: CategoriaId[];
  /** Tonos de `RUTA_IDS` que ningún pedido del conjunto alcanzó. */
  tonosInalcanzables: string[];
};

/**
 * Comprueba que una entrada de `reclamadoPor` corresponda realmente a la entrada:
 * un `proposito:<valor>` (distinto de `otro`) presente en `rasgos`, un
 * `registro:<valor>` (distinto de `desconocido`) presente en `rasgos`, o un
 * rasgo de forma declarado con valor `'si'`.
 */
function reclamoCorrespondeAEntrada(clave: string, rasgos: Rasgos): boolean {
  if (clave.startsWith('proposito:')) {
    const valor = clave.slice('proposito:'.length);
    return valor !== 'otro' && rasgos.proposito === valor;
  }
  if (clave.startsWith('registro:')) {
    const valor = clave.slice('registro:'.length);
    return valor !== 'desconocido' && rasgos.registro === valor;
  }
  if ((RASGOS as readonly string[]).includes(clave)) {
    return rasgos[clave as RasgoId] === 'si';
  }
  return false;
}

/** Comprueba que un reclamo de paso 1 pertenezca realmente a la categoría declarada. */
function reclamoPerteneceACategoria(clave: string, catId: CategoriaId): boolean {
  const cat = CATEGORIAS[catId];
  if (!cat) return false;
  if (clave.startsWith('proposito:')) {
    const valor = clave.slice('proposito:'.length);
    return (cat.propositos as readonly string[]).includes(valor);
  }
  if (clave.startsWith('registro:')) {
    const valor = clave.slice('registro:'.length);
    return cat.registro === valor;
  }
  return cat.rasgos.includes(clave);
}

/** Comprueba que un reclamo de paso 2 pertenezca realmente a las cláusulas de la ruta declarada. */
function reclamoPerteneceARuta(clave: string, ruta: Ruta): boolean {
  const clausulas = [...ruta.exige, ...ruta.suma];
  if (clave.startsWith('proposito:')) {
    const valor = clave.slice('proposito:'.length);
    return clausulas.some(
      (c) =>
        ('propositos' in c && (c.propositos as readonly string[]).includes(valor)) ||
        ('oPropositos' in c && c.oPropositos !== undefined && (c.oPropositos as readonly string[]).includes(valor)),
    );
  }
  if (clave.startsWith('registro:')) {
    const valor = clave.slice('registro:'.length);
    return clausulas.some((c) => 'registro' in c && c.registro === valor);
  }
  return clausulas.some(
    (c) => ('rasgo' in c && c.rasgo === clave) || ('alguno' in c && (c.alguno as readonly string[]).includes(clave)),
  );
}

/**
 * Comprueba que cada reclamo del paso corresponda a la entrada y a la opción
 * ganadora, y que haya al menos un reclamo sustantivo (propósito o rasgo de
 * forma) respaldado por ambas.
 */
function verificarReclamosPaso(
  pedido: string,
  paso: 1 | 2,
  reclamadoPor: readonly string[],
  rasgos: Rasgos,
  perteneceAOpcion: (clave: string) => boolean,
  respaldoSilencioso: string[],
  soloPorDefecto: string[],
): boolean {
  const ausentes = reclamadoPor.filter((clave) => !reclamoCorrespondeAEntrada(clave, rasgos));
  const ajenos = reclamadoPor.filter(
    (clave) => reclamoCorrespondeAEntrada(clave, rasgos) && !perteneceAOpcion(clave),
  );
  const validos = reclamadoPor.filter(
    (clave) => reclamoCorrespondeAEntrada(clave, rasgos) && perteneceAOpcion(clave),
  );
  const sustantivos = validos.filter((clave) => !clave.startsWith('registro:'));

  let ok = true;
  if (ausentes.length > 0) {
    respaldoSilencioso.push(`${pedido}: paso ${paso} declara reclamos ausentes en la entrada (${ausentes.join(', ')})`);
    ok = false;
  }
  if (ajenos.length > 0) {
    respaldoSilencioso.push(`${pedido}: paso ${paso} declara reclamos ajenos a la opción elegida (${ajenos.join(', ')})`);
    ok = false;
  }
  if (sustantivos.length === 0) {
    soloPorDefecto.push(`${pedido}: paso ${paso} sin ningún rasgo o propósito respaldado por la entrada`);
    ok = false;
  }
  return ok;
}

/**
 * Comprueba por separado las fallas de cobertura de §4.2, la correspondencia de
 * los reclamos contra la entrada, el conteo explícito de `tono-por-decidir` y
 * `fuera-de-catalogo`, y la alcanzabilidad de cada categoría y de cada tono.
 */
export function evaluarCobertura(
  casos: readonly CasoDeEvaluacion[],
  enrutar: (rasgos: Rasgos) => Sugerencia,
): InformeDeCobertura {
  const sinCategoria: string[] = [];
  const respaldoSilencioso: string[] = [];
  const sinTono: string[] = [];
  const soloPorDefecto: string[] = [];
  const tonoPorDecidir: string[] = [];
  const fueraDeCatalogo: string[] = [];
  const categoriasVistas = new Set<CategoriaId>();
  const tonosVistos = new Set<string>();

  for (const c of casos) {
    const entradaOriginal: Rasgos = { ...c.rasgos };
    const s = enrutar({ ...entradaOriginal });

    if (s.destino === 'fuera-de-catalogo') {
      if (
        s.categoria !== null ||
        s.tono !== null ||
        s.skill !== null ||
        s.paso1.categoria !== null ||
        s.paso1.puntuacion !== 0 ||
        s.paso1.reclamadoPor.length !== 0 ||
        s.paso2 !== null
      ) {
        respaldoSilencioso.push(
          `${c.pedido}: fuera-de-catalogo inconsistente (categoria=${String(s.categoria)}, tono=${String(s.tono)}, skill=${String(s.skill)}, paso1.puntuacion=${s.paso1.puntuacion})`,
        );
      } else {
        fueraDeCatalogo.push(c.pedido);
      }
      continue;
    }

    if (s.destino === 'tono-por-decidir') {
      if (s.categoria === null) {
        sinCategoria.push(`${c.pedido}: tono-por-decidir con categoria null`);
        continue;
      }
      let valido = true;
      if (s.tono !== null || s.skill !== null || s.paso2 !== null) {
        respaldoSilencioso.push(`${c.pedido}: tono-por-decidir devolvió tono=${String(s.tono)}`);
        valido = false;
      }
      if (s.paso1.categoria !== s.categoria || s.paso1.puntuacion <= 0 || s.paso1.reclamadoPor.length === 0) {
        respaldoSilencioso.push(`${c.pedido}: categoría ${s.categoria} en tono-por-decidir sin puntuación ni reclamo`);
        valido = false;
      }
      const paso1Ok = verificarReclamosPaso(
        c.pedido,
        1,
        s.paso1.reclamadoPor,
        entradaOriginal,
        (clave) => reclamoPerteneceACategoria(clave, s.categoria),
        respaldoSilencioso,
        soloPorDefecto,
      );
      const esperados = CATEGORIAS[s.categoria]?.tonos ?? [];
      if (
        !Array.isArray(s.tonosDeCategoria) ||
        s.tonosDeCategoria.length === 0 ||
        s.tonosDeCategoria.length !== esperados.length ||
        esperados.some((t) => !s.tonosDeCategoria.includes(t))
      ) {
        sinTono.push(`${c.pedido}: tono-por-decidir en ${s.categoria} no lista los tonos de la categoría`);
        valido = false;
      }
      if (valido && paso1Ok) {
        categoriasVistas.add(s.categoria);
        tonoPorDecidir.push(c.pedido);
      }
      continue;
    }

    if (s.categoria === null) {
      sinCategoria.push(`${c.pedido}: categoria null sin destino fuera-de-catalogo`);
      continue;
    }

    let valido = true;
    if (s.paso1.categoria !== s.categoria) {
      respaldoSilencioso.push(
        `${c.pedido}: paso 1 declara categoría ${String(s.paso1.categoria)}, distinta de ${s.categoria}`,
      );
      valido = false;
    }
    if (s.paso1.puntuacion <= 0 || s.paso1.reclamadoPor.length === 0) {
      respaldoSilencioso.push(`${c.pedido}: categoría ${s.categoria} sin puntuación ni reclamo`);
      valido = false;
    }
    const paso1Ok = verificarReclamosPaso(
      c.pedido,
      1,
      s.paso1.reclamadoPor,
      entradaOriginal,
      (clave) => reclamoPerteneceACategoria(clave, s.categoria),
      respaldoSilencioso,
      soloPorDefecto,
    );

    if (s.tono === null || s.paso2 === null) {
      sinTono.push(`${c.pedido}: categoría ${s.categoria} sin tono`);
      continue;
    }

    if (s.paso2.tono !== s.tono) {
      respaldoSilencioso.push(`${c.pedido}: paso 2 declara tono ${s.paso2.tono}, distinto de ${s.tono}`);
      valido = false;
    }
    if (!CATEGORIAS[s.categoria]?.tonos.includes(s.tono)) {
      respaldoSilencioso.push(`${c.pedido}: el tono ${s.tono} no pertenece a la categoría ${s.categoria}`);
      valido = false;
    }
    if (s.paso2.puntuacion <= 0 || s.paso2.reclamadoPor.length === 0) {
      respaldoSilencioso.push(`${c.pedido}: tono ${s.tono} con puntuación ${s.paso2.puntuacion}`);
      valido = false;
    }
    const ruta = RUTAS.find((r) => r.tono === s.tono);
    const paso2Ok = verificarReclamosPaso(
      c.pedido,
      2,
      s.paso2.reclamadoPor,
      entradaOriginal,
      (clave) => (ruta ? reclamoPerteneceARuta(clave, ruta) : false),
      respaldoSilencioso,
      soloPorDefecto,
    );

    if (valido && paso1Ok && paso2Ok) {
      categoriasVistas.add(s.categoria);
      tonosVistos.add(s.tono);
    }
  }

  return {
    sinCategoria,
    respaldoSilencioso,
    sinTono,
    soloPorDefecto,
    tonoPorDecidir,
    fueraDeCatalogo,
    categoriasInalcanzables: CATEGORIA_IDS.filter((id) => !categoriasVistas.has(id)),
    tonosInalcanzables: RUTA_IDS.filter((id) => !tonosVistos.has(id)),
  };
}
