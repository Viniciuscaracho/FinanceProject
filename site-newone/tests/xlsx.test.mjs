import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirPlanilha } from '../src/xlsx.mjs';
import { compartilhada, criarXlsx, inline, numero, vazia } from './helpers/xlsx.mjs';

test('lê strings inline, números, células vazias e lacunas entre colunas', () => {
  const arquivo = criarXlsx([
    {
      nome: 'Catálogo 30',
      linhas: [
        [inline('A1', 'ID'), inline('B1', 'Nome'), inline('D1', 'Preço')],
        [inline('A2', 'CR001'), vazia('B2'), numero('D2', '38.9')],
      ],
    },
  ]);
  const linhas = abrirPlanilha(arquivo).linhas('Catálogo 30');
  assert.deepEqual(linhas[0], ['ID', 'Nome', null, 'Preço']);
  assert.deepEqual(linhas[1], ['CR001', null, null, 38.9]);
});

test('lê strings compartilhadas e decodifica entidades XML', () => {
  const arquivo = criarXlsx(
    [{ nome: 'Dados', linhas: [[compartilhada('A1', 0), compartilhada('B1', 1), inline('C1', 'Pre&#231;o &amp; frete')]] }],
    ['Cozinha &lt;ótima&gt;', 'Tom &amp; Jerry'],
  );
  assert.deepEqual(abrirPlanilha(arquivo).linhas('Dados')[0], ['Cozinha <ótima>', 'Tom & Jerry', 'Preço & frete']);
});

test('encontra a aba mesmo sem acento ou com outra caixa e informa as abas existentes quando não acha', () => {
  const arquivo = criarXlsx([
    { nome: 'Catálogo 30', linhas: [[inline('A1', 'x')]] },
    { nome: 'Fontes', linhas: [[inline('A1', 'y')]] },
  ]);
  const planilha = abrirPlanilha(arquivo);
  assert.equal(planilha.linhas('catalogo 30')[0][0], 'x');
  assert.throws(() => planilha.linhas('Inexistente'), /Abas existentes: Catálogo 30, Fontes/);
});

test('rejeita arquivos que não são .xlsx', () => {
  assert.throws(() => abrirPlanilha(Buffer.from('isto não é um zip, só texto qualquer com mais de vinte e dois bytes')), /não parece uma planilha/);
});
