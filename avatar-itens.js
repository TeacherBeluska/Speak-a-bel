// Catálogo das peças do avatar.
// Para acrescentar uma peça: copie o PNG (512 x 512, fundo transparente) para
// imagens/avatar/<pasta>/ e acrescente uma linha na lista "itens" da categoria.
//   id      = nome do arquivo sem ".png"
//   (peças com nome terminado em "-COR" recebem automaticamente a paleta de cores;
//    "-COR2" e "-COR3": só a parte azul-acinzentada clara muda de cor. O PNG da peça guarda só essa parte
//    e o PNG "<id>-FIXO" (mesma pasta) guarda as cores fixas do desenho, desenhadas por cima sem tingir)
//   clarear = só nas peças "-COR": quanto clarear o cinza antes de aplicar a cor (1 = nada),
//             para todas as peças ficarem com a cor viva; sem o campo, usa 1.25.
//   recorte = área ocupada pela peça [x inicial, y inicial, x final, y final], usada só na miniatura;
//             sem recorte, a miniatura mostra o quadro inteiro.
//   frente  = só em HAIR: cabelo desenhado com a franja junto. O PNG da peça fica atrás do corpo e o PNG
//             "frente" (mesma pasta) é desenhado na camada da franja; "retira" lista as categorias que saem
//             quando a peça é vestida (ex.: a franja avulsa, que ficaria por cima).
// A ordem das categorias aqui é a ordem dos botões na barra lateral.
// obrigatoria: true = sempre há uma peça ativa (sem o quadrado com X para retirar).
var CATEGORIAS = [
  {
    id: "SKIN",
    obrigatoria: true,
    pasta: "CORPO",
    grupoDeCor: "SKIN",
    itens: [
      { id: "corpo_pele1", recorte: [149, 78, 343, 473] },
      { id: "corpo_pele2", recorte: [149, 78, 343, 473] },
      { id: "corpo_pele3", recorte: [149, 78, 343, 473] },
      { id: "corpo_pele4", recorte: [149, 78, 343, 473] },
      { id: "corpo_pele5", recorte: [149, 78, 343, 473] },
      { id: "corpo_pele6", recorte: [149, 78, 343, 473] }
    ]
  },
  {
    id: "HAIR",
    pasta: "CABELO",
    grupoDeCor: "cabelo",
    itens: [
      { id: "cabelo_partedebaixo1-COR", recorte: [159, 42, 318, 154], clarear: 1.23 },
      { id: "cabelo_partedebaixo2-COR", recorte: [154, 67, 337, 307], clarear: 1.23 },
      { id: "cabelo_partedebaixo3-COR", recorte: [172, 51, 323, 158], clarear: 1.79 },
      { id: "cabelo_partedebaixo4-COR", recorte: [163, 62, 325, 163], clarear: 1.23 },
      { id: "cabelo_partedebaixo5-COR", recorte: [155, 51, 338, 232], clarear: 1.23 },
      { id: "cabelo_partedebaixo6-COR", recorte: [127, 51, 347, 291], clarear: 1.23 },
      { id: "cabelo_partedebaixo7-COR", recorte: [127, 51, 341, 260], clarear: 1.23 },
      { id: "cabelo_partedebaixo8-COR", recorte: [149, 42, 341, 228], clarear: 1.23 },
      { id: "cabelo_partedebaixo9-COR", recorte: [173, 51, 320, 151], clarear: 1.31 },
      { id: "cabelo_partedebaixo10-COR", recorte: [156, 65, 339, 282], clarear: 1.23 },
      { id: "cabelo_partedebaixo11-COR", recorte: [283, 64, 395, 234], clarear: 1.23 }
    ]
  },
  {
    id: "TOP HAIR",
    pasta: "FRANJA",
    grupoDeCor: "cabelo",
    itens: [
      { id: "cabelo_franja1-COR", recorte: [177, 74, 319, 168], clarear: 1.32 },
      { id: "cabelo_franja2-COR", recorte: [175, 74, 318, 162], clarear: 1.24 },
      { id: "cabelo_franja3-COR", recorte: [173, 72, 315, 155], clarear: 1.31 },
      { id: "cabelo_franja4-COR", recorte: [178, 65, 315, 141], clarear: 1.44 },
      { id: "cabelo_franja5-COR", recorte: [174, 69, 317, 162], clarear: 1.21 },
      { id: "cabelo_franja6-COR", recorte: [173, 73, 318, 148], clarear: 1.13 },
      { id: "cabelo_franja7-COR", recorte: [181, 75, 309, 122], clarear: 1.63 },
      { id: "cabelo_franja8-COR", recorte: [160, 75, 316, 151], clarear: 1.13 },
      { id: "cabelo_franja9-COR", recorte: [175, 72, 315, 163], clarear: 1.17 }
    ]
  },
  {
    id: "EYES",
    obrigatoria: true,
    pasta: "OLHOS",
    grupoDeCor: "EYES",
    itens: [
      { id: "olhos_abertos1", recorte: [194, 145, 295, 191] },
      { id: "olhos_abertos2", recorte: [196, 145, 293, 186] },
      { id: "olhos_abertos3", recorte: [192, 144, 290, 182] },
      { id: "olhos_abertos4", recorte: [191, 139, 290, 182] },
      { id: "olhos_azuis1", recorte: [196, 143, 288, 183] },
      { id: "olhos_azuis2", recorte: [196, 144, 286, 189] },
      { id: "olhos_cerrados1", recorte: [187, 156, 303, 178] },
      { id: "olhos_cerrados2", recorte: [183, 156, 307, 175] },
      { id: "olhos_verdes1", recorte: [196, 143, 288, 183] },
      { id: "olhos_verdes2", recorte: [196, 144, 286, 189] }
    ]
  },
  {
    id: "EYEBROWS",
    pasta: "SOBRANCELHA",
    grupoDeCor: "EYEBROWS",
    itens: [
      { id: "sobrancelha1", recorte: [206, 129, 286, 143] },
      { id: "sobrancelha2", recorte: [208, 118, 288, 150] },
      { id: "sobrancelha3", recorte: [209, 124, 282, 148] },
      { id: "sobrancelha4", recorte: [207, 121, 282, 152] },
      { id: "sobrancelha5", recorte: [201, 126, 290, 142] }
    ]
  },
  {
    id: "MOUTH",
    obrigatoria: true,
    pasta: "BOCA",
    grupoDeCor: "MOUTH",
    itens: [
      { id: "boca1", recorte: [234, 184, 281, 207] },
      { id: "boca2", recorte: [225, 187, 269, 207] },
      { id: "boca3", recorte: [229, 177, 283, 216] },
      { id: "boca4", recorte: [217, 184, 272, 204] },
      { id: "boca5", recorte: [228, 197, 256, 206] },
      { id: "boca6", recorte: [218, 180, 274, 207] },
      { id: "boca7", recorte: [232, 190, 256, 204] }
    ]
  },
  {
    id: "ACCESSORIES",
    pasta: "ACESSORIO",
    grupoDeCor: "ACCESSORIES",
    maximo: 2,
    itens: [
      { id: "acessorio1", recorte: [177, 135, 309, 198] },
      { id: "acessorio2", recorte: [217, 81, 302, 201] },
      { id: "acessorio3-COR", recorte: [169, 132, 319, 197], clarear: 1.09 },
      { id: "acessorio4", recorte: [173, 147, 315, 188] },
      { id: "acessorio5", recorte: [173, 139, 313, 192] }
    ]
  },
  {
    id: "SHIRTS",
    pasta: "CAMISAS",
    grupoDeCor: "SHIRTS",
    itens: [
      { id: "camisa1-COR", recorte: [168, 223, 327, 314], clarear: 1.09 },
      { id: "camisa2-COR", recorte: [177, 221, 322, 369], clarear: 1.09 },
      { id: "camisa3-COR", recorte: [180, 228, 321, 301], clarear: 1.09 },
      { id: "camisa4", recorte: [180, 228, 320, 301] }
    ]
  },
  {
    id: "PANTS",
    pasta: "PARTE DE BAIXO",
    grupoDeCor: "PANTS",
    itens: [
      { id: "calça1-COR", recorte: [197, 292, 310, 448], clarear: 1.41 },
      { id: "calça2-COR", recorte: [203, 295, 297, 367], clarear: 1.31 },
      { id: "calça3-COR", recorte: [205, 291, 294, 364], clarear: 1.09 }
    ]
  },
  {
    // Trajes inteiros (vendidos na AVATAR SHOP): vestir um traje retira a camisa e a calça,
    // e vestir uma camisa ou uma calça retira o traje (campo "substitui").
    id: "OUTFITS",
    pasta: "TRAJE",
    grupoDeCor: "OUTFITS",
    substitui: ["SHIRTS", "PANTS"],
    itens: []
  },
  {
    id: "SHOES",
    pasta: "SAPATO",
    grupoDeCor: "SHOES",
    itens: [
      { id: "sapato1", recorte: [170, 441, 327, 472] },
      { id: "sapato2-COR", recorte: [170, 409, 332, 472], clarear: 1.09 },
      { id: "sapato3", recorte: [166, 429, 331, 472] }
    ]
  },
  {
    id: "HATS",
    pasta: "CHAPEU",
    grupoDeCor: "HATS",
    itens: [
      { id: "chapeu1-COR", recorte: [143, 51, 313, 141], clarear: 1.48 }
    ]
  }
];

// Ordem das camadas, de baixo para cima. Cada camada mostra uma categoria;
// ACCESSORIES tem duas camadas (os dois acessórios que podem ser usados juntos).
var CAMADAS = [
  { categoria: "HAIR" },
  { categoria: "SKIN" },
  { categoria: "PANTS" },
  { categoria: "SHIRTS" },
  { categoria: "OUTFITS" },
  { categoria: "SHOES" },
  { categoria: "MOUTH" },
  { categoria: "EYES" },
  { categoria: "EYEBROWS" },
  { categoria: "ACCESSORIES", posicao: 0 },
  { categoria: "ACCESSORIES", posicao: 1 },
  { categoria: "HAIR", frente: true },
  { categoria: "TOP HAIR" },
  { categoria: "HATS" }
];

// Paletas. O cabelo de trás (HAIR) e a franja (TOP HAIR) usam a mesma cor ("cabelo").
var PALETA_CABELO = ["#1f1a17", "#3b2618", "#6b3e1f", "#a0612b", "#e3b55b", "#f2dc8f",
                     "#c4542b", "#ff7ac2", "#9b6bd6", "#4fb3ff", "#47c78a", "#ffffff"];
var PALETA_ROUPA  = ["#ff5a5a", "#ff9f43", "#ffd24a", "#47c78a", "#4fb3ff", "#4a78d0",
                     "#9b6bd6", "#ff8fb1", "#ffffff", "#8a8a8a", "#3a3a3a", "#a0612b"];

// Avatar padrão: usado só quando o aluno ainda não salvou nenhuma personalização.
// Peças marcadas com "PADRÃO" no título, no design AVATARES do Canva (a etiqueta não entra no nome do arquivo).
// SKIN e EYEBROWS não têm etiqueta: corpo_pele1 e sobrancelha1, escolhidas por Bel.
var AVATAR_PADRAO = {
  selecao: {
    "SKIN": "corpo_pele1",
    "HAIR": "cabelo_partedebaixo8-COR",
    "TOP HAIR": "cabelo_franja3-COR",
    "EYES": "olhos_abertos2",
    "EYEBROWS": "sobrancelha1",
    "MOUTH": "boca6",
    "SHIRTS": "camisa4",
    "PANTS": "calça1-COR",
    "OUTFITS": null,
    "SHOES": "sapato3",
    "HATS": null
  },
  acessorios: [],
  cores: {
    "cabelo": "#6b3e1f",
    "ACCESSORIES": "#ff8fb1",
    "SHIRTS": "#ff8fb1",
    "PANTS": "#4a78d0",
    "OUTFITS": "#4fb3ff",
    "SHOES": "#ff5a5a",
    "HATS": "#ffd24a"
  }
};

// Endereço da pasta do site (onde está este arquivo): as imagens com caminho relativo partem daqui,
// inclusive quando o arquivo é usado pelo painel (pasta admin).
var BASE_SITE = document.currentScript ? new URL('.', document.currentScript.src).href : '';
function enderecoImagem(caminho) {
  return caminho ? (/^https?:/.test(caminho) ? caminho : new URL(caminho, BASE_SITE).href) : null;
}

// Peças padrão (deste arquivo): o nome do arquivo define as regras.
//   "-COR" = cor na peça inteira; "-COR2"/"-COR3" = cor só na parte cinza (PNG "<id>-FIXO" com o resto);
//   "TOP" = sempre por cima; "frente" = parte da frente do cabelo.
CATEGORIAS.forEach(function (c) {
  c.itens.forEach(function (item) {
    var base = 'imagens/avatar/' + c.pasta + '/';
    item.cor = /-COR[23]$/.test(item.id) ? 'parcial' : /-COR$/.test(item.id) ? 'inteira' : 'fixa';
    item.topo = /TOP/.test(item.id);
    item.imagem = enderecoImagem(base + item.id + '.png');
    if (item.cor === 'parcial') item.fixa = enderecoImagem(base + item.id + '-FIXO.png');
    if (item.frente) item.imagemFrente = enderecoImagem(base + item.frente + '.png');
  });
});

// Itens da AVATAR SHOP (e de recompensa): vêm do banco (tabela loja_itens), cadastrados no painel (Shop).
// CATALOGO_LOJA é uma Promise: true quando os itens já foram acrescentados às categorias, false se a leitura falhou.
// Quem desenha o avatar ou monta a vitrine espera por ela.
var CATALOGO_LOJA = (function () {
  var cliente = window.sbAluno || window.sb;
  if (!cliente) return Promise.resolve(false);
  return cliente.from('loja_itens')
    .select('id, categoria, nome, premium, exclusivo, excluido, imagem, imagem_fixa, imagem_frente, cor, topo, franja, clarear, recorte, etiqueta, ordem')
    .order('ordem').order('id')
    .then(function (r) {
      if (r.error) throw r.error;
      r.data.forEach(function (d) {
        var c = CATEGORIAS.filter(function (x) { return x.id === d.categoria; })[0];
        if (!c) return;
        c.itens.push({
          id: d.id, loja: true, nome: d.nome, premium: d.premium, exclusivo: d.exclusivo, excluido: d.excluido,
          etiqueta: d.etiqueta, cor: d.cor, topo: d.topo, clarear: Number(d.clarear), recorte: d.recorte,
          imagem: enderecoImagem(d.imagem), fixa: enderecoImagem(d.imagem_fixa),
          imagemFrente: enderecoImagem(d.imagem_frente), frente: d.imagem_frente ? d.id + '#frente' : undefined,
          retira: d.franja ? ['TOP HAIR'] : undefined
        });
      });
      return true;
    })
    .catch(function (e) { console.warn('Catálogo da loja: não foi possível carregar.', e); return false; });
})();

// Regra de Bel: peças TOP (campo "topo") ficam sempre por cima de todas as outras.
// As camadas se repetem no alto da pilha (campo "topo"); as camadas normais não desenham peças TOP.
CAMADAS = CAMADAS.concat(CAMADAS.filter(function (camada) { return !camada.frente; }).map(function (camada) {
  return { categoria: camada.categoria, posicao: camada.posicao, topo: true };
}));
