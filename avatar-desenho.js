// Desenho do avatar, compartilhado pela página "Meu avatar" (avatar.js) e pelo retrato da página EXPLORE.
// Depende de avatar-itens.js (CATEGORIAS, CAMADAS, AVATAR_PADRAO).
var AvatarDesenho = (function () {
  var TAMANHO = 512;           // tamanho dos PNGs das peças
  var porId = {};
  CATEGORIAS.forEach(function (c) { porId[c.id] = c; });

  // Item de qualquer categoria pelo id da peça (inclusive a parte da frente de um cabelo).
  function itemPorPeca(idPeca) {
    for (var k = 0; k < CATEGORIAS.length; k++) {
      var achado = CATEGORIAS[k].itens.filter(function (i) { return i.id === idPeca || i.frente === idPeca; })[0];
      if (achado) return achado;
    }
    return null;
  }
  // Peça que recebe a cor da paleta (campo "cor" do catálogo: inteira ou só a parte cinza).
  function temCor(idPeca) { var item = itemPorPeca(idPeca); return !!item && item.cor !== 'fixa'; }
  function itemDe(categoria, idPeca) {
    return porId[categoria].itens.filter(function (i) { return i.id === idPeca; })[0];
  }
  // Peça desenhada numa camada. Camada "frente": a parte da frente do cabelo de HAIR, se houver.
  // Camada "topo": só peças com TOP no título; as demais camadas nunca desenham peças TOP.
  function pecaDaCamada(camada, selecao, acessorios) {
    var id = camada.categoria === 'ACCESSORIES' ? acessorios[camada.posicao] || null : selecao[camada.categoria] || null;
    if (id && !camada.frente && !!(itemDe(camada.categoria, id) || {}).topo !== !!camada.topo) return null;
    if (camada.categoria === 'ACCESSORIES') return id;
    if (!camada.frente) return id;
    var item = id && itemDe(camada.categoria, id);
    return (item && item.frente) || null;
  }
  // Item do catálogo de uma peça, inclusive da parte da frente de um cabelo (mesmo clarear).
  function itemDaPeca(categoria, idPeca) {
    return porId[categoria].itens.filter(function (i) { return i.id === idPeca || i.frente === idPeca; })[0];
  }
  function existe(categoria, idPeca) { return !!porId[categoria] && !!itemDe(categoria, idPeca); }

  // Itens da AVATAR SHOP: em "Meu avatar" só valem os comprados (lista definida por definirPossuidos).
  // Sem lista (null), todos valem: é o caso do provador da loja.
  var possuidos = null;
  function definirPossuidos(lista) {
    possuidos = {};
    (lista || []).forEach(function (id) { possuidos[id] = true; });
  }
  function disponivel(categoria, idPeca) {
    if (!existe(categoria, idPeca)) return false;
    return !itemDe(categoria, idPeca).loja || !possuidos || !!possuidos[idPeca];
  }

  // Trajes (OUTFITS) e camisa/calça não se usam juntos. Devolve as categorias que devem ficar
  // vazias quando uma peça de "categoria" é vestida.
  // "selecao" (opcional): peças vestidas; uma peça com "retira" que inclua esta categoria também sai
  // (ex.: escolher outra franja tira o cabelo que já vem com franja).
  function categoriasRetiradas(categoria, idPeca, selecao) {
    var item = idPeca && itemDe(categoria, idPeca);
    var extra = ((item && item.retira) || []).slice();
    Object.keys(selecao || {}).forEach(function (k) {
      var vestido = selecao[k] && porId[k] && itemDe(k, selecao[k]);
      if (vestido && vestido.retira && vestido.retira.indexOf(categoria) !== -1) extra.push(k);
    });
    if (porId[categoria].substitui) return porId[categoria].substitui.concat(extra);
    return CATEGORIAS.filter(function (c) {
      return c.substitui && c.substitui.indexOf(categoria) !== -1;
    }).map(function (c) { return c.id; }).concat(extra);
  }

  var cacheImagens = {};
  function carregar(src) {
    return new Promise(function (resolver) {
      var img = new Image();
      img.onload = function () { resolver(img); };
      img.onerror = function () { resolver(null); };
      img.src = src;
    });
  }
  // Endereços no catálogo: "imagem", "imagemFrente" (parte da frente do cabelo) e "fixa"
  // (peças com cor só na parte cinza: a parte fixa vai junto, em img.fixo).
  // Espera o catálogo da loja (CATALOGO_LOJA), que chega do banco.
  function imagem(categoria, idPeca) {
    var chave = categoria + '/' + idPeca;
    if (!cacheImagens[chave]) {
      cacheImagens[chave] = CATALOGO_LOJA.then(function () {
        var item = itemDaPeca(categoria, idPeca);
        if (!item) return null;
        var frente = item.frente === idPeca;
        return Promise.all([carregar(frente ? item.imagemFrente : item.imagem),
                            !frente && item.fixa ? carregar(item.fixa) : null]).then(function (r) {
          if (r[0]) r[0].fixo = r[1];
          return r[0];
        });
      });
    }
    return cacheImagens[chave];
  }

  // Desenha a peça no canvas. Peças "-COR": tons de cinza, clareadas (campo "clarear" do
  // catálogo), multiplicadas pela cor e recortadas pelo contorno da própria peça.
  function desenhar(ctx, img, cor, origem, destino, clarear) {
    var o = origem || [0, 0, TAMANHO, TAMANHO];
    var d = destino || [0, 0, ctx.canvas.width, ctx.canvas.height];
    ctx.save();
    if (cor) ctx.filter = 'grayscale(1) brightness(' + (clarear || 1.25) + ')';
    ctx.drawImage(img, o[0], o[1], o[2], o[3], d[0], d[1], d[2], d[3]);
    ctx.filter = 'none';
    if (cor) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = cor;
      ctx.fillRect(d[0], d[1], d[2], d[3]);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(img, o[0], o[1], o[2], o[3], d[0], d[1], d[2], d[3]);
    }
    // Cores fixas do desenho (peças "-COR2"/"-COR3"), por cima e sem tingir.
    if (img.fixo) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(img.fixo, o[0], o[1], o[2], o[3], d[0], d[1], d[2], d[3]);
    }
    ctx.restore();
  }

  // Configuração salva -> configuração válida, descartando peças que não existem mais no catálogo.
  function normalizar(config) {
    var padrao = JSON.parse(JSON.stringify(AVATAR_PADRAO));
    var selecao = {};
    var salva = (config && config.selecao) || {};
    CATEGORIAS.forEach(function (c) {
      if (c.maximo) return;
      var id = salva[c.id];
      if (id === null && !c.obrigatoria) selecao[c.id] = null;   // peça retirada pela criança
      else selecao[c.id] = disponivel(c.id, id) ? id : padrao.selecao[c.id];
    });
    CATEGORIAS.forEach(function (c) {
      if (c.substitui && selecao[c.id]) c.substitui.forEach(function (k) { selecao[k] = null; });
      var item = selecao[c.id] && itemDe(c.id, selecao[c.id]);
      if (item && item.retira) item.retira.forEach(function (k) { selecao[k] = null; });
    });
    var acessorios = ((config && config.acessorios) || []).filter(function (id) {
      return disponivel('ACCESSORIES', id);
    }).slice(-2);
    return { selecao: selecao, acessorios: acessorios, cores: Object.assign({}, padrao.cores, (config && config.cores) || {}) };
  }

  function corDe(estado, categoria) {
    var paleta = porId[categoria].grupoDeCor === 'cabelo' ? PALETA_CABELO : PALETA_ROUPA;
    return estado.cores[porId[categoria].grupoDeCor] || paleta[0];
  }

  // Retrato: todas as camadas, na ordem de CAMADAS, recortadas em "recorte" [x, y, largura, altura]
  // e desenhadas no canvas inteiro. Cada camada passa por um canvas próprio para a cor não tingir as de baixo.
  function retrato(canvas, config, recorte) {
    return CATALOGO_LOJA.then(function () { return retratoPronto(canvas, config, recorte); });
  }
  function retratoPronto(canvas, config, recorte) {
    var estado = normalizar(config);
    var pecas = CAMADAS.map(function (camada) {
      var id = pecaDaCamada(camada, estado.selecao, estado.acessorios);
      return id ? { categoria: camada.categoria, id: id } : null;
    }).filter(Boolean);
    return Promise.all(pecas.map(function (p) { return imagem(p.categoria, p.id); })).then(function (imgs) {
      var ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var camada = document.createElement('canvas');
      camada.width = canvas.width; camada.height = canvas.height;
      var cctx = camada.getContext('2d');
      pecas.forEach(function (p, i) {
        if (!imgs[i]) return;
        var item = itemDaPeca(p.categoria, p.id);
        cctx.clearRect(0, 0, camada.width, camada.height);
        desenhar(cctx, imgs[i], temCor(p.id) ? corDe(estado, p.categoria) : null, recorte, null, item && item.clarear);
        ctx.drawImage(camada, 0, 0);
      });
    });
  }

  return { imagem: imagem, itemDe: itemDe, desenhar: desenhar, normalizar: normalizar, retrato: retrato,
           definirPossuidos: definirPossuidos, disponivel: disponivel, categoriasRetiradas: categoriasRetiradas,
           pecaDaCamada: pecaDaCamada, itemDaPeca: itemDaPeca, temCor: temCor };
})();
