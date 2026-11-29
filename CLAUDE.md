# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Visão geral

VetCare: site público e painel de clínica veterinária. HTML, CSS e JavaScript puro (módulos ES, sem bundler) sobre Firebase (Auth, Firestore, Cloud Functions v2, Analytics, Hosting). Projeto `vetcare-67c41`, região `southamerica-east1`. Interface e mensagens em português (pt-BR).

## Comandos

Não há build, lint nem scripts npm. Requer Node 20+ e Firebase CLI.

```powershell
npm install
```
```powershell
npm install --prefix functions
```

Testes (somente emuladores; `tests/firebase-emulator.test.mjs` é o único arquivo, com um único `test()`):

```powershell
npx --yes --package firebase-tools firebase emulators:exec --project vetcare-67c41 --only auth,firestore,functions "node tests/firebase-emulator.test.mjs"
```

Desenvolvimento manual com emuladores:

```powershell
firebase emulators:start --project vetcare-67c41 --only auth,firestore,functions
```
```powershell
npx http-server . -p 5501
```

Abrir `http://localhost:5501/?emulator=true`. Não sirva o site na porta 8080 (exemplo do README) com os emuladores ligados: é a porta do emulador do Firestore. Sem `?emulator=true`, a página usa o projeto Firebase real.

Deploy (somente quando o usuário pedir):

```powershell
firebase deploy --only firestore:rules,functions
```
```powershell
firebase deploy --only hosting
```

`bootstrapFirstAdmin` depende do secret `VETCARE_BOOTSTRAP_KEY` (`firebase functions:secrets:set`).

## Arquitetura

- `index.html` → `assets/js/bootstrap.js` (trata falha de carregamento) → `assets/js/app.js`.
- `assets/js/app.js` concentra toda a aplicação: roteamento por hash, páginas públicas, login/cadastro, painel e CRUD no Firestore. Renderiza com template strings em `root.innerHTML` e religa os eventos após cada render. Estado em variáveis do módulo (`currentUser`, `profile`, `records`); após gravar: `fetchAll()` e `renderPage()`.
- `assets/js/effects.js` e `assets/css/effects.css`: animações (troca de página com View Transitions, revelação ao rolar, pegadas, inclinação dos cartões, comemoração). Toda tela é desenhada por `show(rota, paint)`, que só anima quando a rota muda e devolve uma promessa (aguarde-a antes de mexer no DOM novo). Respeite `prefers-reduced-motion`.
- `assets/js/firebase.js`: inicialização e conexão aos emuladores.
- `functions/index.js` (CommonJS): callables `registerClinicUser`, `bootstrapFirstAdmin`, `createClinicUser`, `updateClinicUser` e triggers que propagam o nome do tutor.
- `firestore.rules`: controle de acesso real; o que não está listado é negado.

### Perfis e acesso

- Três perfis: `client`, `staff`, `admin`. Perfil em `usuarios/{uid}` (`uid`, `nome`, `email`, `perfil`, `active`, `dataCriacao`); no `app.js` vira `profile.name` / `profile.role`.
- `admin` exige `perfil: 'admin'` **e** o custom claim `admin`; divergência invalida o perfil (em `loadProfile` e nas rules).
- `client` só acessa a tela de solicitação (`bookingRequests` próprios). `staff`/`admin` operam o painel; a área Usuários é só de admin.
- No login sem perfil válido, `openAuthenticatedSession` chama `registerClinicUser` e, se falhar, tenta criar o perfil `client` direto no Firestore (as rules permitem apenas esse create). Os documentos em `documentacao/` e o README ainda dizem que o cliente não grava perfis; vale o que está nas rules.
- `users/{uid}` é coleção legada, migrada pela callable.
- Sessão encerra após 30 minutos de inatividade.

### Dados

- A interface usa `tutors`, `pets`, `appointments`, `bookingRequests` e `usuarios`. `tutores`/`agendamentos` (campos em português) são aliases com regras e trigger próprios.
- Nomes relacionados são copiados (`tutorName`, `petName`). A trigger `syncTutorName` propaga o nome do tutor; renomear um pet não atualiza as consultas.
- Integridade na exclusão (tutor com pet, pet com consulta) é checada só no cliente.
- O CPF do tutor não é armazenado de propósito; exigiria criptografia em Cloud Functions.

## Cuidados ao alterar

- Veterinários: os IDs estão duplicados em `app.js` (`veterinarians`) e em `firestore.rules` (`vetId in [...]`).
- Campos de `bookingRequests`: o formulário, a lista `hasOnly` das rules e o teste precisam concordar.
- Escape todo dado inserido em HTML com `safe()`.
- Em logs, registre só metadados técnicos (etapa, código); nunca e-mail, senha, CPF, UID ou conteúdo de documentos.
- O navegador importa o Firebase SDK 10.14.1 por URL da gstatic (repetida em `firebase.js` e `app.js`); o pacote npm `firebase` da raiz (13.x) serve só aos testes.
- `app.js` e `style.css` são muito compactos (linhas enormes): busque por nome de função/seletor, limite a largura da saída e faça edições pontuais, sem reformatar.
- O Hosting publica a raiz (`"public": "."`): arquivos novos na raiz vão ao ar, salvo se incluídos em `hosting.ignore` no `firebase.json` (este `CLAUDE.md` ainda não está lá).
