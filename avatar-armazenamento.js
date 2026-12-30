// Armazenamento da personalização do avatar na tabela public.avatares do Supabase
// (uma linha por aluno; cada aluno só lê e grava a própria linha). Guarda só os
// identificadores das peças e as cores escolhidas, nunca as imagens.
// A personalização acompanha o aluno em qualquer aparelho e é lida também pela página EXPLORE.
// O parâmetro "login" foi mantido para não alterar quem chama; a linha é a do usuário logado.
var ArmazenamentoAvatar = (function () {
  function usuarioLogado() {
    return sbAluno.auth.getSession().then(function (r) {
      var sessao = r.data && r.data.session;
      if (!sessao) throw new Error('sem sessão');
      return sessao.user.id;
    });
  }

  // Devolve uma Promise com a configuração salva, ou null se o aluno nunca salvou (ou se a leitura falhar).
  function carregar(login) {
    return usuarioLogado().then(function (id) {
      return sbAluno.from('avatares').select('selecao, acessorios, cores').eq('usuario_id', id).maybeSingle();
    }).then(function (r) {
      if (r.error) throw r.error;
      return r.data;
    }).catch(function (e) {
      console.warn('Avatar: não foi possível carregar.', e);
      return null;
    });
  }

  // Devolve uma Promise que se resolve quando a configuração estiver gravada.
  function salvar(login, configuracao) {
    return usuarioLogado().then(function (id) {
      return sbAluno.from('avatares').upsert({
        usuario_id: id,
        selecao: configuracao.selecao,
        acessorios: configuracao.acessorios,
        cores: configuracao.cores
      });
    }).then(function (r) {
      if (r.error) throw r.error;
    });
  }

  // AVATAR SHOP: saldo, itens à venda e itens comprados (função minha_loja do banco).
  // Devolve null se a leitura falhar.
  function loja() {
    return sbAluno.rpc('minha_loja').then(function (r) {
      if (r.error) throw r.error;
      return r.data;
    }).catch(function (e) {
      console.warn('Loja: não foi possível carregar.', e);
      return null;
    });
  }

  // Compra feita no banco (função comprar_item): confere o saldo, desconta e entrega o item
  // numa única transação. Devolve { ok, saldo, erro }.
  function comprar(idItem) {
    return sbAluno.rpc('comprar_item', { p_item: idItem }).then(function (r) {
      if (r.error) throw r.error;
      return r.data;
    });
  }

  return { carregar: carregar, salvar: salvar, loja: loja, comprar: comprar };
})();
