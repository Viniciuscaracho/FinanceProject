import { crc32 } from 'node:zlib';

// Monta um .xlsx mínimo em memória (zip sem compressão) para testar o leitor sem depender de arquivos reais.
function zip(arquivos) {
  const locais = [];
  const centrais = [];
  let deslocamento = 0;
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    const nomeBuf = Buffer.from(nome);
    const dados = Buffer.from(conteudo);
    const crc = crc32(dados);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(dados.length, 18);
    local.writeUInt32LE(dados.length, 22);
    local.writeUInt16LE(nomeBuf.length, 26);
    locais.push(local, nomeBuf, dados);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(dados.length, 20);
    central.writeUInt32LE(dados.length, 24);
    central.writeUInt16LE(nomeBuf.length, 28);
    central.writeUInt32LE(deslocamento, 42);
    centrais.push(central, nomeBuf);

    deslocamento += 30 + nomeBuf.length + dados.length;
  }
  const diretorio = Buffer.concat(centrais);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0);
  fim.writeUInt16LE(Object.keys(arquivos).length, 8);
  fim.writeUInt16LE(Object.keys(arquivos).length, 10);
  fim.writeUInt32LE(diretorio.length, 12);
  fim.writeUInt32LE(deslocamento, 16);
  return Buffer.concat([...locais, diretorio, fim]);
}

const planilha = (linhas) =>
  `<worksheet><sheetData>${linhas.map((celulas, i) => `<row r="${i + 1}">${celulas.join('')}</row>`).join('')}</sheetData></worksheet>`;

export const inline = (ref, texto) => `<c r="${ref}" t="inlineStr"><is><t>${texto}</t></is></c>`;
export const compartilhada = (ref, indice) => `<c r="${ref}" t="s"><v>${indice}</v></c>`;
export const numero = (ref, valor) => `<c r="${ref}"><v>${valor}</v></c>`;
export const vazia = (ref) => `<c r="${ref}" t="inlineStr"></c>`;

/** abas: [{ nome, linhas: [[celulaXml, ...], ...] }]; textos: strings compartilhadas. */
export function criarXlsx(abas, textos = []) {
  const arquivos = {
    'xl/workbook.xml': `<workbook><sheets>${abas.map((a, i) => `<sheet name="${a.nome}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships>${abas.map((a, i) => `<Relationship Id="rId${i + 1}" Target="/xl/worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`,
  };
  abas.forEach((a, i) => {
    arquivos[`xl/worksheets/sheet${i + 1}.xml`] = planilha(a.linhas);
  });
  if (textos.length) arquivos['xl/sharedStrings.xml'] = `<sst>${textos.map((t) => `<si><t>${t}</t></si>`).join('')}</sst>`;
  return zip(arquivos);
}
