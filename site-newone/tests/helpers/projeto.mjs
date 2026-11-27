// Cria uma pasta de projeto temporária (planilha .xlsx, site.config.json e texto editorial) para testar o painel sem rede.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { config, textoEditorial } from './fixtures.mjs';
import { criarXlsx, inline, vazia } from './xlsx.mjs';

const COLUNAS = ['ID', 'Produto candidato', 'Categoria', 'Problema que resolve', 'Termo de busca', 'Link afiliado ML', 'Link afiliado Shopee', 'Status'];
const LETRAS = 'ABCDEFGH';

export const PRODUTOS = [
  { id: 'CR001', nome: 'Organizador ajustável para pia', categoria: 'Organização', status: 'Publicado', ml: 'https://meli.la/AAA111' },
  { id: 'CR002', nome: 'Escorredor compacto', categoria: 'Cozinha', status: 'A pesquisar' },
  { id: 'CR003', nome: 'Prateleira adesiva para banheiro', categoria: 'Organização', status: 'A pesquisar', shopee: 'https://s.shopee.com.br/AbCdEf' },
];

/** Devolve a pasta criada. `editorial` troca o texto das páginas (padrão: texto completo para todos os produtos). */
export function criarProjeto({ produtos = PRODUTOS, editorial } = {}) {
  const raiz = mkdtempSync(join(tmpdir(), 'projeto-'));
  mkdirSync(join(raiz, 'dados'));
  mkdirSync(join(raiz, 'conteudo'));

  const celula = (valor, ref) => (valor ? inline(ref, valor) : vazia(ref));
  const linhas = [
    COLUNAS.map((titulo, c) => inline(`${LETRAS[c]}1`, titulo)),
    ...produtos.map((p, i) =>
      [p.id, p.nome, p.categoria, 'Resolve um problema da casa', p.nome, p.ml ?? '', p.shopee ?? '', p.status ?? 'A pesquisar'].map((v, c) => celula(v, `${LETRAS[c]}${i + 2}`)),
    ),
  ];
  writeFileSync(join(raiz, 'dados', 'catalogo.xlsx'), criarXlsx([{ nome: 'Catálogo 30', linhas }]));
  writeFileSync(join(raiz, 'site.config.json'), JSON.stringify(config));
  writeFileSync(join(raiz, 'conteudo', 'produtos.json'), JSON.stringify(editorial ?? Object.fromEntries(produtos.map((p) => [p.id, textoEditorial()]))));
  return raiz;
}

/** Leitor de anúncios falso: devolve sempre a mesma foto e guarda o que foi pedido em `.chamadas`. */
export function leitorFalso(resposta = {}) {
  const leitor = async (alvo) => {
    leitor.chamadas.push(alvo);
    return typeof resposta === 'function'
      ? resposta(alvo)
      : { titulo: 'Organizador Ajustável Para Debaixo Pia', imagem: 'https://http2.mlstatic.com/D_NQ_NP_111-MLB222_012026-O.webp', imagemGrande: null, ...resposta };
  };
  leitor.chamadas = [];
  return leitor;
}
