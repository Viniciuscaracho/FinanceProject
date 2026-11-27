// Conversor mínimo de Markdown para as páginas de texto (sobre, transparência, privacidade, contato).
// Suporta: ## e ### títulos, parágrafos, listas (- e 1.), citações (>), **negrito**, *itálico* e [links](url).
import { esc } from './util.mjs';

export function separarFrontMatter(texto) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(texto);
  if (!m) return { meta: {}, corpo: texto };
  const meta = {};
  for (const linha of m[1].split(/\r?\n/)) {
    const i = linha.indexOf(':');
    if (i > 0) meta[linha.slice(0, i).trim()] = linha.slice(i + 1).trim();
  }
  return { meta, corpo: texto.slice(m[0].length) };
}

// Substitui {{variavel}} no texto bruto; variáveis desconhecidas somem.
export const aplicarVariaveis = (texto, variaveis) =>
  texto.replace(/\{\{(\w+)\}\}/g, (_, nome) => String(variaveis[nome] ?? ''));

function inline(texto, basePath) {
  return esc(texto)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*(?!\s)([^*]+?)(?<!\s)\*(?![*\w])/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (tudo, rotulo, alvo) => {
      if (/^https?:\/\//.test(alvo)) return `<a href="${alvo}" target="_blank" rel="noopener">${rotulo}</a>`;
      if (/^mailto:/.test(alvo) || alvo.startsWith('#')) return `<a href="${alvo}">${rotulo}</a>`;
      if (alvo.startsWith('/')) return `<a href="${esc(basePath)}${alvo}">${rotulo}</a>`;
      return tudo;
    });
}

const ehLista = (l) => /^\s*[-*]\s+/.test(l);
const ehListaNumerada = (l) => /^\s*\d+\.\s+/.test(l);

export function markdownParaHtml(markdown, { basePath = '' } = {}) {
  const linhas = markdown.replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  let i = 0;
  while (i < linhas.length) {
    const linha = linhas[i];
    if (!linha.trim()) {
      i++;
      continue;
    }

    const titulo = /^(#{2,3})\s+(.*)$/.exec(linha);
    if (titulo) {
      html.push(`<h${titulo[1].length}>${inline(titulo[2], basePath)}</h${titulo[1].length}>`);
      i++;
      continue;
    }

    if (ehLista(linha) || ehListaNumerada(linha)) {
      const numerada = ehListaNumerada(linha);
      const itens = [];
      while (i < linhas.length && (numerada ? ehListaNumerada(linhas[i]) : ehLista(linhas[i]))) {
        itens.push(`<li>${inline(linhas[i].replace(/^\s*(?:[-*]|\d+\.)\s+/, ''), basePath)}</li>`);
        i++;
      }
      html.push(`<${numerada ? 'ol' : 'ul'}>${itens.join('')}</${numerada ? 'ol' : 'ul'}>`);
      continue;
    }

    if (/^>\s?/.test(linha)) {
      const partes = [];
      while (i < linhas.length && /^>\s?/.test(linhas[i])) partes.push(linhas[i++].replace(/^>\s?/, '').trim());
      html.push(`<blockquote><p>${inline(partes.join(' '), basePath)}</p></blockquote>`);
      continue;
    }

    const bloco = [];
    while (
      i < linhas.length &&
      linhas[i].trim() &&
      !/^#{2,3}\s/.test(linhas[i]) &&
      !ehLista(linhas[i]) &&
      !ehListaNumerada(linhas[i]) &&
      !/^>/.test(linhas[i])
    ) {
      bloco.push(linhas[i++].trim());
    }
    html.push(`<p>${inline(bloco.join(' '), basePath)}</p>`);
  }
  return html.join('\n');
}
