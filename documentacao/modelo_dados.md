# Modelo de dados VetCare

```mermaid
erDiagram
  USUARIOS {
    string uid PK
    string nome
    string email
    string perfil
    timestamp dataCriacao
    boolean active
  }
  TUTORS {
    string id PK
    string name
    string email
    string phone
    string address
  }
  PETS {
    string id PK
    string name
    string species
    string breed
    string tutorId FK
    string tutorName
  }
  APPOINTMENTS {
    string id PK
    string petId FK
    string petName
    string tutorId FK
    string tutorName
    timestamp startsAt
    string reason
    string status
  }
  USUARIOS ||--o{ TUTORS : registra
  TUTORS ||--o{ PETS : responsavel
  PETS ||--o{ APPOINTMENTS : recebe
```

As relações são referências por ID em documentos do Firestore, não chaves estrangeiras nativas. `createdBy` registra o UID que criou cada tutor ou pet. Os nomes relacionados são cópias para facilitar a leitura; ao editar o nome de tutor/pet, atualize também os documentos relacionados se for necessário manter todos os nomes sincronizados.

O ID do documento em `usuarios` é sempre igual ao UID da conta no Firebase Authentication. O registro e a regularização são feitos por Cloud Functions; o cliente não pode alterar diretamente o campo de perfil.
