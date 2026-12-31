// Cartas do CARD CLASH: leitura do código da carta, desenho e textos. Usado pela partida (cardclash.js) e pelo painel (admin/eventos.html).
// Carta = número de 0 a 149: elemento = c / 50, cor = (c / 10) % 5, força = c % 10 + 1 (mesma conta do banco, que decide as rodadas).
// Arte em camadas do mesmo tamanho (imagens/multiplayer/cartas): moldura da cor + ilustração do elemento; número e nomes são escritos aqui.
// Para trocar a arte: substituir os arquivos com o mesmo nome e a mesma proporção (IMAGENS/CARD CLASH/GABARITO_proporcoes.png).
var Cartas = (function () {
  var ELEMENTOS = ['rock', 'paper', 'scissors'], CORES = ['red', 'blue', 'green', 'yellow', 'purple'];
  var PASTA = new URL('imagens/multiplayer/cartas/', document.currentScript.src).href;
  function info(c) { return { elemento: ELEMENTOS[Math.floor(c / 50)], cor: CORES[Math.floor(c / 10) % 5], forca: c % 10 + 1 }; }
  function nome(c) { var i = info(c); return (i.cor + ' ' + i.elemento + ' ' + i.forca).toUpperCase(); }
  function html(c, classe) {
    var i = info(c);
    return '<span class="carta ' + (classe || '') + '" role="img" aria-label="' + nome(c) + '"><img src="' + PASTA + 'moldura_' + i.cor + '.webp" alt=""><img src="' + PASTA + 'ilustracao_' + i.elemento + '.webp" alt="">' +
      '<b class="carta-numero">' + i.forca + '</b><span class="carta-nome">' + i.elemento + '</span><span class="carta-cor">' + i.cor + '</span></span>';
  }
  function verso() { return '<span class="carta"><img src="' + PASTA + 'verso.webp" alt=""></span>'; }
  // Lugar vazio de uma trilha; na trilha dos elementos, mostra a silhueta do que falta.
  function vaga(elemento) { return '<span class="carta mini vaga">' + (elemento ? '<img src="' + PASTA + 'ilustracao_' + elemento + '.webp" alt="' + elemento.toUpperCase() + '">' : '') + '</span>'; }
  // Por que a rodada terminou assim (o vencedor vem do banco).
  function motivo(ganhou, perdeu, empate) {
    var g = info(ganhou), p = info(perdeu);
    if (empate) return 'Same element, same number!';
    return g.elemento === p.elemento ? g.forca + ' beats ' + p.forca + '!' : (g.elemento + ' beats ' + p.elemento + '!').toUpperCase();
  }
  // Progresso das duas condições: elementos = última carta de cada elemento; cores = o elemento com mais cores diferentes.
  function trilhas(vitorias) {
    var elementos = [null, null, null], cores = [{}, {}, {}], melhor = 0;
    vitorias.forEach(function (c) { var e = Math.floor(c / 50); elementos[e] = c; cores[e][Math.floor(c / 10)] = c; });
    [1, 2].forEach(function (e) { if (Object.keys(cores[e]).length > Object.keys(cores[melhor]).length) melhor = e; });
    var l = Object.keys(cores[melhor]).map(function (k) { return cores[melhor][k]; }).slice(0, 3);
    while (l.length < 3) l.push(null);
    return { elementos: elementos, cores: l };
  }
  return { ELEMENTOS: ELEMENTOS, PASTA: PASTA, info: info, nome: nome, html: html, verso: verso, vaga: vaga, motivo: motivo, trilhas: trilhas };
})();
