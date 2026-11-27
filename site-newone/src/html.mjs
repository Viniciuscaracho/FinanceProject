import { esc } from './util.mjs';

// Pequeno motor de templates: tudo que é interpolado é escapado, exceto HTML marcado com bruto()
// ou produzido por outro h``. Isso evita HTML quebrado ou injeção por descuido.
class Bruto {
  constructor(texto) {
    this.texto = texto;
  }
  toString() {
    return this.texto;
  }
}

export const bruto = (texto) => new Bruto(String(texto ?? ''));

const converter = (valor) => {
  if (valor instanceof Bruto) return valor.texto;
  if (Array.isArray(valor)) return valor.map(converter).join('');
  if (valor === null || valor === undefined || valor === false) return '';
  return esc(valor);
};

export function h(partes, ...valores) {
  let saida = partes[0];
  valores.forEach((v, i) => {
    saida += converter(v) + partes[i + 1];
  });
  return new Bruto(saida);
}

export const html = (valor) => converter(valor);
