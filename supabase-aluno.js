// Conexão do site dos alunos com o Supabase (usa as constantes de admin/supabase-config.js).
// Sessão (decisão de Bel, 2026-12-31: as crianças usam os próprios aparelhos): com REMEMBER ME marcado no login
// ("lembrar_sessao" no localStorage), a sessão fica guardada no aparelho e continua depois de fechar o navegador;
// sem ele, fica em sessionStorage e termina ao fechar o navegador. Sair pelo X do menu apaga as duas.
var armazenamentoAluno = {
  getItem: function (k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch (e) { return sessionStorage.getItem(k); } },
  setItem: function (k, v) {
    var lembrar = false;
    try { lembrar = !!localStorage.getItem('lembrar_sessao'); } catch (e) {}
    if (lembrar) { localStorage.setItem(k, v); sessionStorage.removeItem(k); }
    else { sessionStorage.setItem(k, v); try { localStorage.removeItem(k); } catch (e) {} }
  },
  removeItem: function (k) { try { localStorage.removeItem(k); } catch (e) {} sessionStorage.removeItem(k); }
};
var sbAluno = supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
  auth: { storage: armazenamentoAluno, persistSession: true }
});
