// Leitor mínimo de .xlsx (somente leitura, sem dependências).
// Suporta strings compartilhadas, strings inline (como na planilha original) e números.
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { chave } from './util.mjs';

function abrirZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Arquivo inválido: não parece uma planilha .xlsx.');

  const total = buf.readUInt16LE(eocd + 10);
  let pos = buf.readUInt32LE(eocd + 16);
  const entradas = new Map();
  for (let i = 0; i < total; i++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) throw new Error('Arquivo .xlsx corrompido.');
    const metodo = buf.readUInt16LE(pos + 10);
    const tamanho = buf.readUInt32LE(pos + 20);
    const nomeLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const comentarioLen = buf.readUInt16LE(pos + 32);
    const local = buf.readUInt32LE(pos + 42);
    entradas.set(buf.toString('utf8', pos + 46, pos + 46 + nomeLen), { metodo, tamanho, local });
    pos += 46 + nomeLen + extraLen + comentarioLen;
  }

  return (nome) => {
    const e = entradas.get(nome);
    if (!e) return null;
    const inicio = e.local + 30 + buf.readUInt16LE(e.local + 26) + buf.readUInt16LE(e.local + 28);
    const dados = buf.subarray(inicio, inicio + e.tamanho);
    return e.metodo === 0 ? dados : inflateRawSync(dados);
  };
}

function decodificar(texto) {
  return texto
    .replace(/&(#x[0-9a-fA-F]+|#[0-9]+|lt|gt|amp|quot|apos);/g, (_, e) => {
      if (e[0] !== '#') return { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[e];
      const codigo = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try {
        return String.fromCodePoint(codigo);
      } catch {
        return '';
      }
    })
    .replace(/_x([0-9A-Fa-f]{4})_/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function textoDe(fragmento) {
  const limpo = fragmento.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
  let texto = '';
  for (const t of limpo.matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)) texto += decodificar(t[1] ?? '');
  return texto;
}

function lerStringsCompartilhadas(xml) {
  if (!xml) return [];
  return [...xml.matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => textoDe(m[1] ?? ''));
}

const colunaParaIndice = (letras) => [...letras].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

function lerLinhas(xml, strings) {
  const linhas = [];
  for (const c of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const ref = /\br="([A-Z]+)(\d+)"/.exec(c[1]);
    if (!ref) continue;
    const tipo = /\bt="([^"]*)"/.exec(c[1])?.[1] ?? 'n';
    const corpo = c[2] ?? '';
    let valor = null;
    if (tipo === 'inlineStr') {
      valor = textoDe(corpo);
    } else {
      const v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(corpo)?.[1];
      if (v !== undefined) {
        if (tipo === 's') valor = strings[Number(v)] ?? null;
        else if (tipo === 'b') valor = v === '1';
        else if (tipo === 'str' || tipo === 'e' || tipo === 'd') valor = decodificar(v);
        else valor = Number.isFinite(Number(v)) ? Number(v) : decodificar(v);
      }
    }
    if (valor === '') valor = null;
    (linhas[Number(ref[2]) - 1] ??= [])[colunaParaIndice(ref[1])] = valor;
  }
  return Array.from(linhas, (l) => (l ? Array.from(l, (v) => v ?? null) : []));
}

export function abrirPlanilha(origem) {
  const ler = abrirZip(Buffer.isBuffer(origem) ? origem : readFileSync(origem));
  const texto = (nome) => ler(nome)?.toString('utf8') ?? null;

  const workbook = texto('xl/workbook.xml');
  if (!workbook) throw new Error('Arquivo inválido: não parece uma planilha .xlsx.');

  const destinos = {};
  for (const m of (texto('xl/_rels/workbook.xml.rels') ?? '').matchAll(/<Relationship\b([^>]*?)\/?>/g)) {
    const id = /\bId="([^"]*)"/.exec(m[1])?.[1];
    const alvo = /\bTarget="([^"]*)"/.exec(m[1])?.[1];
    if (id && alvo) destinos[id] = alvo.startsWith('/') ? alvo.slice(1) : `xl/${alvo}`;
  }

  const abas = [];
  for (const m of workbook.matchAll(/<sheet\b([^>]*?)\/?>/g)) {
    const nome = /\bname="([^"]*)"/.exec(m[1])?.[1];
    const rid = /\br:id="([^"]*)"/.exec(m[1])?.[1];
    if (nome && rid && destinos[rid]) abas.push({ nome: decodificar(nome), arquivo: destinos[rid] });
  }

  const strings = lerStringsCompartilhadas(texto('xl/sharedStrings.xml'));

  return {
    nomesDasAbas: abas.map((a) => a.nome),
    // Retorna a matriz de células da aba (tolerante a acentos e maiúsculas no nome).
    linhas(nomeDaAba) {
      const alvo = chave(nomeDaAba);
      const aba =
        abas.find((a) => a.nome === nomeDaAba) ??
        abas.find((a) => chave(a.nome) === alvo) ??
        abas.find((a) => chave(a.nome).startsWith(alvo.split(' ')[0]));
      if (!aba) {
        throw new Error(
          `A aba "${nomeDaAba}" não foi encontrada na planilha. Abas existentes: ${abas.map((a) => a.nome).join(', ')}.`,
        );
      }
      const xml = texto(aba.arquivo);
      if (!xml) throw new Error(`Não foi possível ler a aba "${aba.nome}".`);
      return lerLinhas(xml, strings);
    },
  };
}

// Número de série do Excel -> 'AAAA-MM-DD'
export const serialParaISO = (n) => new Date(Math.round((n - 25569) * 86400000)).toISOString().slice(0, 10);
