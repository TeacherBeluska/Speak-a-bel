// Funções comuns às páginas do Content Management (conteudo.html e nivel.html).
// Usa o cliente "sb" e a função esc() de admin-comum.js.

// Séries com conteúdo no painel (o 1º ano fica de fora por enquanto).
var SERIES_CONTEUDO = [2, 3, 4, 5];
var TIPOS_IMAGEM = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
var LIMITE_IMAGEM = 5 * 1024 * 1024; // 5 MB, mesmo limite do bucket "conteudo"

// Endereço da imagem: arquivos do site (pasta SITE/imagens/conteudo) ou do Supabase Storage.
function urlMidia(m) {
  return m.origem === 'storage'
    ? SUPABASE_URL + '/storage/v1/object/public/conteudo/' + m.caminho
    : '../' + m.caminho;
}

function numeroNivel(n) { return 'LEVEL ' + String(n).padStart(2, '0'); }

// Situação de publicação de um nível, com a classe da etiqueta.
function situacaoNivel(n) {
  if (n.arquivado) return { texto: 'Arquivado', classe: 'desligado' };
  if (!n.ativo) return { texto: 'Desativado', classe: 'desligado' };
  if (!n.versao) return { texto: 'Não publicado', classe: 'pendente' };
  if (n.pendente) return { texto: 'Publicado (v' + n.versao + ') · rascunho com alterações', classe: 'pendente' };
  return { texto: 'Publicado (v' + n.versao + ')', classe: 'ok' };
}

async function carregarMidias() {
  var r = await sb.rpc('admin_midias');
  if (r.error) throw r.error;
  return r.data;
}

// Envia uma imagem ao Storage. O nome do arquivo é gerado (evita colisão); o nome legível fica na tabela midias.
async function enviarArquivo(arquivo) {
  var ext = TIPOS_IMAGEM[arquivo.type];
  if (!ext) throw new Error('Formato não aceito em "' + arquivo.name + '". Use PNG, JPG ou WEBP.');
  if (arquivo.size > LIMITE_IMAGEM) throw new Error('"' + arquivo.name + '" tem mais de 5 MB.');
  var caminho = 'img/' + crypto.randomUUID() + '.' + ext;
  var r = await sb.storage.from('conteudo').upload(caminho, arquivo, { contentType: arquivo.type, cacheControl: '31536000' });
  if (r.error) throw new Error('Não foi possível enviar "' + arquivo.name + '".');
  return { caminho: caminho, tipo: arquivo.type, bytes: arquivo.size };
}

// Envia e cadastra na biblioteca; devolve o registro de midias.
async function cadastrarImagem(arquivo) {
  var a = await enviarArquivo(arquivo);
  var nome = (arquivo.name.replace(/\.[^.]+$/, '').trim() || 'imagem').slice(0, 120);
  var r = await sb.from('midias').insert({ origem: 'storage', caminho: a.caminho, nome: nome, tipo: a.tipo, bytes: a.bytes })
    .select('id, origem, caminho, nome, tipo, bytes, criado_em').single();
  if (r.error) {
    await sb.storage.from('conteudo').remove([a.caminho]);
    throw new Error('Não foi possível cadastrar "' + arquivo.name + '".');
  }
  r.data.usos_rascunho = 0; r.data.em_versoes = false;
  return r.data;
}

// Janela de escolha de imagem: biblioteca com miniaturas, busca e envio de arquivo novo.
// Devolve uma Promise com o registro escolhido, null para "sem imagem" ou undefined se cancelar.
function escolherImagem(midias) {
  return new Promise(function (resolver) {
    var dlg = document.getElementById('dlg-imagem');
    dlg.innerHTML = '<div class="formulario seletor">' +
      '<h2>Escolher imagem</h2>' +
      '<div class="linha-ferramentas"><input type="search" placeholder="Buscar pelo nome" data-busca>' +
      '<label class="botao-arquivo">Upload<input type="file" accept="image/png,image/jpeg,image/webp" data-envio hidden></label></div>' +
      '<p class="erro" data-erro></p><div class="galeria" data-galeria></div>' +
      '<div class="botoes"><button type="button" class="secundario" data-sem>Sem imagem</button>' +
      '<button type="button" class="secundario" data-cancelar>Cancelar</button></div></div>';
    var galeria = dlg.querySelector('[data-galeria]');
    function desenhar() {
      var t = dlg.querySelector('[data-busca]').value.trim().toLowerCase();
      var lista = midias.filter(function (m) { return !t || m.nome.toLowerCase().indexOf(t) >= 0; });
      galeria.innerHTML = lista.length ? lista.map(function (m) {
        return '<button type="button" class="miniatura-escolha" data-id="' + m.id + '" title="' + esc(m.nome) + '">' +
          '<img loading="lazy" src="' + esc(urlMidia(m)) + '" alt=""><span>' + esc(m.nome) + '</span></button>';
      }).join('') : '<p class="vazio">Nenhuma imagem encontrada.</p>';
    }
    function fechar(valor) { dlg.close(); resolver(valor); }
    dlg.querySelector('[data-busca]').oninput = desenhar;
    galeria.onclick = function (e) {
      var b = e.target.closest('[data-id]');
      if (b) fechar(midias.find(function (m) { return m.id === Number(b.dataset.id); }));
    };
    dlg.querySelector('[data-envio]').onchange = async function (e) {
      var arq = e.target.files[0];
      if (!arq) return;
      try { var m = await cadastrarImagem(arq); midias.unshift(m); fechar(m); }
      catch (err) { dlg.querySelector('[data-erro]').textContent = err.message; }
    };
    dlg.querySelector('[data-sem]').onclick = function () { fechar(null); };
    dlg.querySelector('[data-cancelar]').onclick = function () { fechar(undefined); };
    dlg.oncancel = function (e) { e.preventDefault(); fechar(undefined); };
    desenhar();
    dlg.showModal();
    dlg.querySelector('[data-busca]').focus();
  });
}
