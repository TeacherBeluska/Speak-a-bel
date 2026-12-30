// Conexão do site dos alunos com o Supabase (usa as constantes de admin/supabase-config.js).
// A sessão fica em sessionStorage: fechar o navegador encerra o login, o que é mais seguro
// em computadores compartilhados da escola.
var sbAluno = supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
  auth: { storage: window.sessionStorage, persistSession: true }
});
