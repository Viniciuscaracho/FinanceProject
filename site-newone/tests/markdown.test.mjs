import test from 'node:test';
import assert from 'node:assert/strict';
import { aplicarVariaveis, markdownParaHtml, separarFrontMatter } from '../src/markdown.mjs';

test('escapa HTML cru e não transforma links com protocolo perigoso', () => {
  const html = markdownParaHtml('Oi <script>alert(1)</script> [clique](javascript:alert(1)) e [ok](https://exemplo.com)');
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /href="javascript:/);
  assert.match(html, /<a href="https:\/\/exemplo\.com" target="_blank" rel="noopener">ok<\/a>/);
});

test('links internos recebem o basePath e e-mails viram mailto', () => {
  const html = markdownParaHtml('[Transparência](/transparencia/) e [e-mail](mailto:oi@exemplo.com.br)', { basePath: '/casa' });
  assert.match(html, /<a href="\/casa\/transparencia\/">Transparência<\/a>/);
  assert.match(html, /<a href="mailto:oi@exemplo\.com\.br">e-mail<\/a>/);
});

test('converte títulos, listas, citações, negrito e itálico', () => {
  const html = markdownParaHtml('## Título\n\n- um\n- **dois**\n\n1. *três*\n\n> citação');
  assert.match(html, /<h2>Título<\/h2>/);
  assert.match(html, /<ul><li>um<\/li><li><strong>dois<\/strong><\/li><\/ul>/);
  assert.match(html, /<ol><li><em>três<\/em><\/li><\/ol>/);
  assert.match(html, /<blockquote><p>citação<\/p><\/blockquote>/);
});

test('lê o cabeçalho das páginas e troca variáveis (as desconhecidas somem)', () => {
  const { meta, corpo } = separarFrontMatter('---\ntitulo: Sobre\ndescricao: Texto: com dois pontos\n---\nOlá, {{nome}}{{inexistente}}!');
  assert.deepEqual(meta, { titulo: 'Sobre', descricao: 'Texto: com dois pontos' });
  assert.equal(aplicarVariaveis(corpo, { nome: 'Casa Resolvida' }), 'Olá, Casa Resolvida!');
});
