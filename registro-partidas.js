// Registro das partidas no banco. O navegador envia só as respostas; o banco confere o aluno
// logado e calcula acertos, aproveitamento e pontos. O jogo nunca espera por estas chamadas:
// se a internet falhar, a criança continua jogando e o aviso fica só no console.
var Registro = (function () {
  var SERIE = null, VERSAO = null; // série do aluno e versão publicada do conteúdo (configurar)
  var fila = Promise.resolve();
  var atual = null, ordem = 0;

  function novoId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.from(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }

  // As chamadas saem em fila, na ordem em que aconteceram (início, respostas, conclusão).
  // Devolve uma Promise com a resposta do banco (undefined se a chamada falhar).
  function enviar(funcao, args) {
    fila = fila
      .then(function () { return sbAluno.rpc(funcao, args); })
      .then(function (r) { if (r && r.error) console.warn('Registro:', funcao, r.error.message); else return r && r.data; })
      .catch(function (e) { console.warn('Registro:', funcao, e); });
    return fila;
  }

  // Chamado por niveis.html depois de carregar o conteúdo publicado do nível.
  function configurar(serie, versao) { SERIE = serie; VERSAO = versao; }

  function iniciar(nivel, jogo) {
    atual = novoId(); ordem = 0;
    enviar('iniciar_partida', { p_id: atual, p_serie: SERIE, p_nivel: nivel, p_jogo: jogo, p_versao: VERSAO });
  }
  // tentativasErradas (opcional): erros cometidos antes da resposta, como as letras erradas do Hangman.
  function resposta(pergunta, respostaAluno, respostaCorreta, correta, tentativasErradas) {
    if (!atual) return;
    ordem++;
    enviar('registrar_resposta', {
      p_partida: atual, p_ordem: ordem, p_pergunta: String(pergunta),
      p_resposta_aluno: respostaAluno == null ? null : String(respostaAluno),
      p_resposta_correta: String(respostaCorreta), p_correta: !!correta,
      p_tentativas_erradas: tentativasErradas == null ? null : tentativasErradas
    });
  }
  // Devolve { pontos, moedas, presentes } calculados pelo banco.
  function concluir() { if (!atual) return Promise.resolve(); var id = atual; atual = null; return enviar('concluir_partida', { p_id: id }); }
  function abandonar() { if (!atual) return; enviar('abandonar_partida', { p_id: atual }); atual = null; }

  return { configurar: configurar, iniciar: iniciar, resposta: resposta, concluir: concluir, abandonar: abandonar };
})();
