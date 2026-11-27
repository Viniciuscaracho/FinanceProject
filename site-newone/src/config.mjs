import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const PADRAO = {
  url: '',
  basePath: '',
  contato: { email: '' },
  redes: { instagram: '', pinterest: '', tiktok: '' },
  analytics: { provedor: 'nenhum', id: '', dominio: '', script: '' },
  precos: { maxIdadeDias: 14 },
  planilha: { arquivo: 'dados/catalogo.xlsx', aba: 'Catálogo 30' },
};

export function carregarConfig(raiz) {
  const arquivo = join(raiz, 'site.config.json');
  let bruto;
  try {
    bruto = JSON.parse(readFileSync(arquivo, 'utf8'));
  } catch (e) {
    throw new Error(`Não foi possível ler site.config.json: ${e.message}`);
  }

  const cfg = {
    ...PADRAO,
    ...bruto,
    contato: { ...PADRAO.contato, ...bruto.contato },
    redes: { ...PADRAO.redes, ...bruto.redes },
    analytics: { ...PADRAO.analytics, ...bruto.analytics },
    precos: { ...PADRAO.precos, ...bruto.precos },
    planilha: { ...PADRAO.planilha, ...bruto.planilha },
  };

  cfg.url = String(cfg.url ?? '').trim().replace(/\/+$/, '');
  if (cfg.url && !/^https:\/\/[^/\s]+$/.test(cfg.url)) {
    throw new Error('site.config.json: "url" deve ser o endereço do site com https://, sem barra no final (ex.: https://casaresolvida.com.br).');
  }
  cfg.basePath = String(cfg.basePath ?? '').trim().replace(/\/+$/, '');
  if (cfg.basePath && !cfg.basePath.startsWith('/')) cfg.basePath = `/${cfg.basePath}`;

  if (!Array.isArray(cfg.categorias) || !cfg.categorias.length) {
    throw new Error('site.config.json: defina ao menos uma categoria em "categorias".');
  }
  for (const id of ['mercadolivre', 'shopee']) {
    if (!cfg.parceiros?.[id]?.nome || !cfg.parceiros?.[id]?.botao) {
      throw new Error(`site.config.json: o parceiro "${id}" precisa de "nome" e "botao".`);
    }
  }
  return cfg;
}
