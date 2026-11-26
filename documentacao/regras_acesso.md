# Regras de acesso

- Authentication com e-mail e senha controla a sessão.
- Perfis só podem ser gravados por Cloud Functions com Admin SDK; o cliente pode ler o próprio perfil e administradores podem ler a lista da equipe.
- O perfil canônico fica em `usuarios/{uid}` com `uid`, `nome`, `email`, `perfil` e `dataCriacao`. O cliente não grava perfis; a callable de regularização cria ou completa o perfil do próprio usuário sem permitir que escolha `admin`.
- A primeira conta é promovida por `bootstrapFirstAdmin`, protegida pela chave secreta do Secret Manager e por um bloqueio de execução única no Firestore.
- Apenas administradores podem criar ou alterar contas, via Cloud Functions e Firebase Admin SDK.
- As regras exigem perfil ativo para acessar registros da clínica. O perfil próprio pode ser lido pela pessoa autenticada; perfis de equipe ficam disponíveis ao administrador.
- Analytics só inicia quando `isSupported()` retorna verdadeiro.
