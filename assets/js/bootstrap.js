import('./app.js').catch(error => {
  const code = error?.code || 'module-load-failed';
  console.error('[VetCare] Firebase startup failed', { stage: 'module-initialization', code, name: error?.name || 'Error' });
  const root = document.querySelector('#app');
  if (!root) return;
  const message = code === 'auth/invalid-api-key' || code === 'app/no-app'
    ? 'A configuração do Firebase está inválida. Confira o projeto em assets/js/firebase.js.'
    : 'Não foi possível inicializar os módulos do Firebase. Verifique a conexão, a configuração do projeto e o console do navegador.';
  root.innerHTML = `<main class="setup-screen"><div class="brand"><span class="brand-mark">✳</span> vetcare<span class="brand-dot">.</span></div><div class="eyebrow">FALHA DE CONFIGURAÇÃO</div><h1>Não foi possível iniciar o VetCare</h1><p>${message}</p><small>Etapa: inicialização · código: ${String(code).replace(/[&<>"']/g, '')}</small><div class="setup-actions"><button class="btn btn-primary" onclick="location.reload()">Tentar novamente</button></div></main>`;
});
