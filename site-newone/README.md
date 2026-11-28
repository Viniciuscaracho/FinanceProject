# Casa Resolvida — site (MVP)

Vitrine editorial de produtos úteis para casa: o visitante entende o problema, vê a solução e segue para a loja parceira (Mercado Livre ou Shopee) por um link de afiliado. Não há carrinho, login nem pagamento.

É um site estático gerado por Node, **sem dependências** (Node 20 ou mais novo). O catálogo vem da planilha [dados/catalogo.xlsx](dados/catalogo.xlsx), e os links de afiliado e das fotos podem ser colados no [painel de links](#painel-de-links).

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run painel` | Abre o [painel de links](#painel-de-links) no navegador (no Windows, dois cliques em [abrir-painel.cmd](abrir-painel.cmd)). |
| `npm start` | Pré-visualização em http://localhost:4173 e painel em http://localhost:4173/painel/. Mostra rascunhos e recompila sozinha quando você salva a planilha, os textos ou o código. |
| `npm run anuncios` | Lê o título e a foto de cada link de afiliado e grava [dados/anuncios.json](dados/anuncios.json). Precisa de internet. Use `-- --forcar` para reler tudo ou `-- --id CR001` para um produto. O painel já faz isso ao colar um link. |
| `npm run pins` | Gera o kit de Pins para o Pinterest em [dados/pins.md](dados/pins.md) (veja a seção "Pins no Pinterest"). |
| `npm run build` | Gera `dist/` só com os produtos **Publicado**. Não acessa a internet e **falha** se houver link inválido ou texto faltando. |
| `npm test` | Testes automáticos. |

## Painel de links

Uma página que roda só no seu computador: você cola os links e o site se atualiza, sem mexer na planilha.

- **Abrir:** dois cliques em [abrir-painel.cmd](abrir-painel.cmd) ou `npm run painel`. O navegador abre em http://localhost:4173/painel/. Para encerrar, feche a janela preta (ou Ctrl+C). Se o painel já estiver aberto, a segunda tentativa só leva você até ele.
- **Link de afiliado:** cole em *Link de afiliado do Mercado Livre* (ou da Shopee). Ao colar, o painel confere o link, lê o título e a foto do anúncio e mostra a foto no cartão. Link errado é recusado com o motivo e nada é gravado. Para tirar um link, apague o campo.
- **Link da foto (opcional):** em *Foto: usar outro link*, cole o link de outro anúncio do Mercado Livre ou o endereço direto de uma imagem (`mlstatic.com`). Serve quando a foto do link de afiliado não é boa ou quando o produto só tem link da Shopee.
- **Publicado / Rascunho:** a chave de cada cartão. O painel só deixa publicar com link válido e com o texto da página já escrito em [conteudo/produtos.json](conteudo/produtos.json).
- **Atualizar fotos** lê o que está sem foto ou com link novo; **Reler foto**, em cada cartão, força a leitura daquele produto.
- **Gerar site para publicar** roda o `npm run build` e mostra o resultado. A pasta `dist/` é a que vai para a hospedagem.
- Cartões com **Pede atenção** têm um aviso, por exemplo quando a foto do anúncio parece ser de outro produto. Use os filtros e a busca no topo para achá-los.

O que você coloca no painel fica em [dados/links.json](dados/links.json) e **vale mais do que a planilha**: depois que um campo é gravado no painel, mudar o mesmo campo na planilha não tem efeito. Nome, categoria, palavras de busca e preço continuam vindo da planilha, e o texto da página vem de conteudo/produtos.json. Para apagar o que o painel gravou e voltar a usar a planilha, apague o `dados/links.json`.

**Produto novo** ainda precisa de uma linha na planilha e do texto em conteudo/produtos.json; depois disso, é só colar o link no painel.

O painel só responde neste computador (`127.0.0.1`) e exige uma chave nova a cada vez que é aberto. Não o publique na internet nem o deixe aberto em rede compartilhada.

## Rotina para publicar um produto

1. Abra o painel, ache o produto e cole o link de afiliado (gerado no painel do programa de afiliados). Confira a foto que aparece e resolva os avisos do cartão: se a foto for de outro produto, cole o link certo.
2. Escreva ou revise o texto da página em [conteudo/produtos.json](conteudo/produtos.json), seguindo as seções do documento do MVP: o problema, a solução, o que observar antes de comprar, para quem pode valer a pena e pontos de atenção.
3. Ligue a chave **Publicado** do cartão.
4. Use **Ver o site** para olhar e **Gerar site para publicar** (ou `npm run build`) para gerar a versão final.

Para trocar o produto de uma linha, cole o novo link no painel: a foto antiga é descartada sozinha.

Quem prefere a planilha pode continuar usando: preencha **Link afiliado ML** / **Link afiliado Shopee** e **Status** (aba **Catálogo 30**) e rode `npm run anuncios` para ler as fotos. Só lembre que o painel tem prioridade nos campos que ele já gravou.

## Especial de Natal

O menu e a home levam à página `/natal-em-casa/`. Na home, a faixa sazonal e o banner ilustrado destacam a campanha; quatro cartões de inspiração também levam ao catálogo, sem filtrar produtos. A home exibe ainda 6 produtos em destaque, botões para as categorias de Natal e um acesso às categorias de produtos para casa. O catálogo completo reúne 100 tipos de produto em [conteudo/produtos-natal.json](conteudo/produtos-natal.json), importados do CSV de curadoria. Cada item é uma ideia de pesquisa, não um anúncio individual validado. Antes de promover um anúncio, confira vendedor, avaliações, preço, prazo, estoque e especificações.

As imagens em `imagemUrl` vêm da prévia pública do anúncio associada ao link afiliado e são carregadas do CDN do Mercado Livre; quando não há foto específica ou o anúncio não corresponde ao item, a página mostra um espaço reservado em vez de uma imagem inadequada. As imagens dos anúncios pertencem aos vendedores.

Os links afiliados `meli.la` podem abrir primeiro o Perfil Social Casa Resolvida; nesse caso, a pessoa ainda precisa tocar em “Ir para produto”. Itens com `linkEmRevisao: true` usam temporariamente a busca direta do Mercado Livre, sem comissão, até o anúncio afiliado ser conferido. A landing informa esses casos e recomenda conferir origem e data estimada de entrega. A lista do catálogo da OLLED em `conteudo/produtos-loja.json` não é exibida na home, que recomenda os produtos editoriais relacionados às situações descritas.

## Regras que o build aplica

- O link de afiliado precisa ser `https`, de um domínio oficial do parceiro (`meli.la`, `mercadolivre.com.br`, `s.shopee.com.br`…) e do produto. São recusados link de busca ou listagem, página inicial, encurtadores externos e link de um parceiro na coluna do outro. Se o painel gerar um domínio novo, adicione-o em `dominiosExtras` no [site.config.json](site.config.json).
- Produto `Publicado` precisa de pelo menos um link válido e de todo o texto editorial. Em rascunho, esses problemas viram só aviso.
- Toda página com botão de afiliado traz o aviso de comissão perto do botão, e os botões abrem em nova aba com `rel="sponsored nofollow noopener"`.
- Preço só aparece se a coluna **Preço conferido** tiver valor e data, por exemplo `38,90 em 25/11/2026`, e a data tiver até 14 dias (`precos.maxIdadeDias`).

## Fotos

- Por padrão, o card e a página usam a **foto do anúncio**, lida ao colar o link no painel (ou por `npm run anuncios`) e carregada do servidor do Mercado Livre, com o crédito "Foto do anúncio no Mercado Livre". Se a foto não carregar, o site mostra uma ilustração no lugar.
- Para usar uma **foto própria**, salve-a como `conteudo/imagens/CR001.webp` (também `.jpg`, `.png` ou `.avif`, de preferência com menos de 300 KB). A foto própria tem prioridade sobre a do anúncio.
- As fotos de anúncios pertencem aos vendedores e o programa de afiliados não detalha esse uso. Se quiser eliminar qualquer dúvida, use fotos próprias.
- O importador só lê o Mercado Livre. Produto só com link da Shopee precisa de foto própria ou do *link da foto* (Mercado Livre) no painel.
- Se aparecer erro de certificado ao rodar `npm run anuncios` (comum em rede corporativa), o próprio comando usa o `curl` do sistema.

## Medição de visitas e cliques

Configure `analytics` no [site.config.json](site.config.json) com `plausible`, `umami` ou `ga4`. O clique em cada botão de afiliado envia o evento `clique_afiliado` com `parceiro`, `produto_id`, `produto`, `categoria` e `posicao`. A posição pode ser `meio` (botão dentro do texto, no celular), `caixa` (caixa "Onde comprar") ou `catalogo` (seção da loja OLLED na home), o que permite comparar qual converte mais. Com o GA4 o site pede autorização de cookies antes de medir.

## Pins no Pinterest

`npm run pins` grava [dados/pins.md](dados/pins.md) com, para cada produto publicado: título, descrição, link, palavras-chave, texto alternativo, o quadro sugerido e um prompt para gerar no Gemini a imagem vertical (2:3) a partir da foto do anúncio. O Pin aponta para a **página do produto no site**, que traz o texto completo e o aviso de afiliado. O link vai com UTM (`utm_source=pinterest`), então o Pinterest aparece como origem nos relatórios de visitas.

- Defina `url` no [site.config.json](site.config.json) (ou rode `npm run pins -- --url https://seu-dominio`) e gere o kit de novo antes de publicar. Sem isso, os links usam um endereço de exemplo.
- O nome de cada quadro vem de `quadro` na categoria, no site.config.json.
- A imagem gerada por IA precisa continuar fiel ao produto. O Pinterest permite links de afiliado, mas pede conteúdo original, divulgação clara e uso moderado: poucos Pins por dia.

## Antes de colocar no ar

1. Preencha `url` (ex.: `https://casaresolvida.com.br`) e `contato.email` no [site.config.json](site.config.json).
2. Configure a medição (`analytics`).
3. Revise [conteudo/paginas/privacidade.md](conteudo/paginas/privacidade.md) e troque `revisado: nao` por `revisado: sim`.
4. Clique em **Atualizar fotos** no painel (ou rode `npm run anuncios`), rode `npm run build` e leia os avisos que aparecem.
5. Abra os botões de cada produto no celular e confirme que levam à página certa.
6. Publique a pasta `dist/` em uma hospedagem estática com HTTPS (Cloudflare Pages, Netlify, GitHub Pages…). O arquivo `_headers` já traz cabeçalhos de segurança e cache para Netlify e Cloudflare Pages.

### Publicar no Cloudflare Pages com Git

No Cloudflare, crie um projeto em **Workers & Pages → Create application → Pages → Connect to Git** e conecte `Viniciuscaracho/FinanceProject`. Use a branch `stage` como branch de produção e configure:

| Configuração | Valor |
| --- | --- |
| Diretório raiz | `site-newone` |
| Preset | `None` |
| Comando de build | `npm run build` |
| Diretório de saída | `dist` |
| Versão do Node.js | `20` (definida em `.nvmrc`) |

Depois que o primeiro deploy passar, abra **Custom domains** no projeto Pages e adicione `casaresolvida.orbinutri.com.br`. A cada push na branch `stage`, o Pages recompila o site e publica a nova versão. O build bloqueia a publicação se houver problemas nos produtos marcados como publicados.

## Estrutura

```
dados/catalogo.xlsx       planilha: fonte do catálogo (nome, categoria, preço e links iniciais)
dados/links.json          links e status colados no painel (têm prioridade sobre a planilha)
dados/anuncios.json       título e foto de cada anúncio (gerado pelo painel e por npm run anuncios)
dados/pins.md             kit de Pins para o Pinterest (gerado por npm run pins)
conteudo/produtos.json    texto da página de cada produto
conteudo/produtos-natal.json  100 pesquisas, links afiliados e status de revisão da campanha sazonal
conteudo/paginas/*.md     Sobre, Transparência, Privacidade e Contato
conteudo/imagens/         fotos próprias (CR001.webp...)
src/assets/og-*.svg       fontes das imagens de compartilhamento
site.config.json          nome, categorias, parceiros, medição
abrir-painel.cmd          atalho para abrir o painel no Windows
src/                      gerador do site e servidor local (src/painel/ é a tela do painel)
tests/                    testes
dist/  preview/           saídas geradas (não edite)
```
