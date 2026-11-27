import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Verdadeiro quando o módulo foi executado direto (node src/x.mjs) e não importado.
 * Compara os caminhos reais: o Node usa o real em import.meta.url, e o digitado pode passar por junção (OneDrive), unidade mapeada ou outra caixa de letras.
 */
export function executadoDiretamente(urlDoModulo) {
  if (!process.argv[1]) return false;
  try {
    return realpathSync.native(process.argv[1]) === realpathSync.native(fileURLToPath(urlDoModulo));
  } catch {
    return false;
  }
}

export const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const slugify = (s) =>
  semAcento(s)
    .toLowerCase()
    .replace(/&/g, ' e ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// Chave de comparação para cabeçalhos e nomes: sem acento, minúscula, sem parênteses.
export const chave = (s) =>
  semAcento(s)
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ENTIDADES[c]);

export function truncar(texto, max = 155) {
  const t = String(texto ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const corte = t.slice(0, max - 1);
  return corte.replace(/\s+\S*$/, '').replace(/[,;:.\s]+$/, '') + '…';
}

export const formatarBRL = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// '2026-11-25' -> '25/11/2026'
export const dataBR = (iso) => {
  const [a, m, d] = String(iso).split('-');
  return `${d}/${m}/${a}`;
};

export const hojeISO = (data = new Date()) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}`;
};

export const diasEntre = (isoA, isoB) =>
  Math.round((Date.parse(`${isoB}T00:00:00Z`) - Date.parse(`${isoA}T00:00:00Z`)) / 86400000);
