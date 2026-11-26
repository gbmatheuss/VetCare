# VetCare

Painel responsivo para gestão de uma clínica veterinária, com Firebase Authentication, Cloud Firestore, Cloud Functions e Firebase Analytics. O projeto usa HTML, CSS e JavaScript em módulos ES.

## Requisitos

- Node.js 20 ou superior e Firebase CLI atual.
- Projeto Firebase `vetcare-67c41` com Authentication (provedor E-mail/senha), Cloud Firestore, Functions e Hosting habilitados.
- Plano Firebase com Cloud Functions disponível. A implantação das Functions pode exigir faturamento habilitado no projeto.

## Executar localmente

1. No Firebase Console, habilite **Authentication → E-mail/senha** e crie o banco Firestore em `southamerica-east1`.
2. Instale a CLI: `npm install -g firebase-tools`, depois execute `firebase login` e `firebase use vetcare-67c41`.
3. Configure uma chave longa e aleatória para a ativação inicial da administração: `firebase functions:secrets:set VETCARE_BOOTSTRAP_KEY`.
4. Publique regras e funções: `firebase deploy --only firestore:rules,functions`.
5. Inicie o servidor a partir da pasta do projeto, por exemplo `npx http-server . -p 8080`, e abra `http://localhost:8080`. Use **Criar conta** na tela de acesso ou crie a conta inicial em **Authentication → Users → Add user**.
6. Entre com essa conta. No painel, escolha **Configurar administrador** e informe a chave usada no passo 3. A função confere a chave e promove somente a primeira conta; a chave nunca é salva no navegador.
7. O administrador pode convidar e editar usuários pela área **Usuários**. Senhas temporárias devem ter pelo menos 6 caracteres e podem combinar letras, números e símbolos.

Para publicar o site: `firebase deploy --only hosting`.

## Testes locais

Instale as dependências da pasta `functions` com `npm install --prefix functions` e execute os testes isolados dos serviços reais:

```powershell
npx --yes --package firebase-tools firebase emulators:exec --project vetcare-67c41 --only auth,firestore,functions "node tests/firebase-emulator.test.mjs"
```

O teste cobre criação e recuperação de perfil, formato e UID do documento, login/logout, senha incorreta, acesso autorizado aos dados da clínica e bloqueio de leitura/gravação indevidas. Ele usa somente os emuladores locais.

Para testar a interface manualmente com os emuladores, inicie-os com `firebase emulators:start --project vetcare-67c41 --only auth,firestore,functions`, sirva a pasta do projeto e abra a página com `?emulator=true` (por exemplo, `http://localhost:8080/?emulator=true`).

## Funcionalidades

- Login e criação de conta com Firebase Authentication, incluindo confirmação de senha e validação de e-mail.
- Painel com totais e próximos atendimentos.
- Cadastro, pesquisa, edição e exclusão de tutores e pets; seleção do tutor obrigatório no cadastro do pet.
- Cadastro, edição, pesquisa e exclusão de consultas com pet, tutor, data, hora, motivo e status.
- Administração de usuários (somente perfil admin), por callable Cloud Functions com Firebase Admin SDK.
- Regras do Firestore que exigem perfil ativo e restringem a administração de contas a administradores.
- Layout adaptável, animações de entrada durante scroll, movimento decorativo e transições de modal.
- Analytics inicializado apenas quando o navegador declara suporte.

## Estrutura

```text
assets/css/style.css       estilos e animações responsivas
assets/js/app.js           interface, formulários e operações Firestore
assets/js/firebase.js      inicialização do Firebase e Analytics condicional
functions/index.js         promoção inicial e administração de usuários
firestore.rules            regras de acesso do banco
firebase.json              configuração de deploy
```

## Dados e acesso

As coleções usadas são `usuarios`, `tutors`, `pets` e `appointments`. O documento de `usuarios` usa o UID do Authentication como ID e os campos `uid`, `nome`, `email`, `perfil` e `dataCriacao`. Perfis antigos em `users/{uid}` podem ser regularizados sem recriar a conta; a callable migra os campos usando o Admin SDK e mantém o privilégio administrativo somente quando confirmado pelo custom claim. Pets e agendamentos guardam os identificadores relacionados para manter as fichas conectadas. As regras de acesso ficam em `firestore.rules` e devem ser implantadas antes do uso.

O formulário de tutor evita guardar CPF nesta versão. Se esse campo for necessário, implemente criptografia e busca protegida em Cloud Functions antes de coletar esse dado.

## Segurança e limites desta entrega

- Mantenha a chave `VETCARE_BOOTSTRAP_KEY` apenas no Secret Manager das Functions e use-a uma vez para configurar o primeiro administrador.
- As regras protegem os documentos; a equipe ativa pode ler e operar os registros da clínica. Dados entre clínicas diferentes não estão isolados nesta versão.
- As imagens decorativas vêm do Unsplash e dependem de conexão com a internet.
- Implantação no projeto e criação da primeira conta exigem acesso ao Firebase Console/CLI do proprietário do projeto; não foram executadas nesta pasta.
