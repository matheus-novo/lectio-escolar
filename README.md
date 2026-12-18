# Lectio Escolar — Biblioteca Pública Virtual e Repositório Didático

O **Lectio Escolar** é uma plataforma web concebida como **Biblioteca Pública Virtual** e repositório de materiais de apoio para o ensino fundamental e médio da rede pública. O sistema combina o acesso universal a um **Acervo Público de Livros** com a distribuição organizada de materiais didáticos direcionados por **turmas** e **disciplinas**.

---

## Principais Funcionalidades

### Autenticação, Perfis e Segurança (RBAC)
- Autenticação via **JWT Bearer** com expiração configurada (8h) e hash de senhas com **BCrypt**.
- Controle de acesso baseado em três perfis: **`Administrador`**, **`Professor`** e **`Aluno`**.
- Tela de **Meu Perfil** com consulta de dados cadastrais (`Matrícula` ou `Registro Funcional`) e alteração da própria senha.
- Proteção de rotas no front-end e interceptação automática de sessões expiradas (`401`) e acessos restritos (`403`).

### Painel Administrativo
- **Gestão de Usuários:** cadastro, edição, busca, filtros por perfil/status, desativação lógica e **gerador criptográfico de senha inicial** (Web Crypto API, sem caracteres ambíguos, com exibição e cópia rápida).
- **Gestão de Turmas e Enturmação:** cadastro/edição de turmas (ano letivo e turno), desativação lógica, enturmação em lote de alunos ativos e desvinculação individual.
- **Gestão de Disciplinas:** criação/edição de matérias vinculadas a turmas e professores ativos, com filtros por turma, docente e status.

### Painel Docente e Gestão do Acervo
- **Minhas Disciplinas:** visão rápida das disciplinas sob responsabilidade do professor com atalhos diretos para filtrar ou publicar materiais.
- **Upload de Materiais (`multipart/form-data`):** suporte a `.pdf`, `.doc`, `.docx`, `.ppt` e `.pptx` (limite de **30 MB**), drag-and-drop, barra de progresso, campos bibliográficos opcionais (`Autor` e `Ano de Publicação`) para a categoria `Livro` e alternância entre **Acervo Público** ou **Restrito à Disciplina**.
- **Deduplicação via SHA-256:** verificação automática do hash do arquivo no servidor para impedir envios duplicados (`409 Conflict`).
- **Ciclo de Vida do Material:** edição de metadados, arquivamento lógico (com possibilidade de reativação) e exclusão física permanente (banco de dados e arquivo em disco).

### Biblioteca Discente
- **Catálogo em Cards:** atalhos clicáveis para o **Acervo Público da Biblioteca** e para cada disciplina da turma em que o aluno está matriculado.
- **Busca e Filtros Combinados:** pesquisa com debounce por título, descrição ou autor, filtros por escopo (`Todos`, `Minhas Matérias`, `Acervo Público`), matéria e categoria (`Livro`, `Apostila`, `Exercício`, `Slide`, `Outro`), sincronizados na URL.
- **Pré-visualização de PDF em Tela:** leitor modal nativo via streaming autenticado (`Blob URL` + `iframe` com revogação automática de memória) e opção de abrir em nova aba.
- **Download Seguro:** download autenticado via `Blob` preservando o nome original do arquivo para todos os formatos aceitos.

---

## Tecnologias Utilizadas

### Back-end
- **Framework:** ASP.NET Core Web API (.NET 8 / C#)
- **ORM e Banco de Dados:** Entity Framework Core 8 + PostgreSQL (`Npgsql`)
- **Segurança:** JWT Bearer Authentication + `BCrypt.Net-Next`
- **Configuração e Documentação:** `DotNetEnv` e Swagger UI (`Swashbuckle.AspNetCore`)

### Front-end
- **Base:** React 19, TypeScript (tipagem estrita) e Vite 8
- **Estilização e Ícones:** Tailwind CSS 4 e `lucide-react`
- **Roteamento e HTTP:** React Router DOM 7 e Axios (com interceptors)
- **Qualidade de Código:** ESLint

---

## Estrutura do Repositório

```text
lectio-escolar/
├── ddl.sql                                    # Script DDL completo do PostgreSQL
├── README.md
└── src/
    ├── backend/
    │   ├── LectioEscolar.sln
    │   └── LectioEscolar.Api/                 # Web API em .NET 8
    │       ├── Controllers/                   # Usuarios, Turmas, Disciplinas e Materiais
    │       ├── Data/                          # AppDbContext (Fluent API e herança TPH)
    │       ├── Dtos/                          # Contratos de requisição e resposta
    │       ├── Entities/                      # Entidades de domínio
    │       ├── Enums/                         # PerfilUsuario e CategoriaMaterial
    │       ├── Migrations/                    # Migrations do EF Core
    │       ├── Services/                      # IFileStorageService e LocalStorageService
    │       └── Program.cs                     # Configuração de DI, JWT, CORS e Swagger
    └── frontend/                              # Aplicação React + TypeScript + Vite
        └── src/
            ├── assets/                        # Logotipo e ativos estáticos
            ├── components/                    # Layout, modais, UI reutilizável e ProtectedRoute
            ├── contexts/                      # AuthContext
            ├── pages/                         # Telas públicas, admin, docente e aluno
            ├── routes/                        # AppRoutes
            ├── services/                      # Cliente Axios e serviços por domínio
            ├── types/                         # Contratos TypeScript
            └── utils/                         # Formatação e gerador seguro de senhas
```

---

## Endpoints da API

| Módulo | Rota Base | Operações |
| :--- | :--- | :--- |
| **Usuários** | `/api/usuarios` | `POST /login`, `GET /`, `GET /{id}`, `POST /`, `PUT /{id}`, `PATCH /{id}/deactivate`, `PATCH /{id}/change-password` |
| **Turmas** | `/api/turmas` | `GET /`, `GET /{id}`, `POST /`, `PUT /{id}`, `PATCH /{id}/deactivate`, `DELETE /{id}`, `POST /{id}/alunos`, `DELETE /{id}/alunos/{alunoId}` |
| **Disciplinas** | `/api/disciplinas` | `GET /`, `GET /{id}`, `POST /`, `PUT /{id}`, `PATCH /{id}/deactivate` |
| **Materiais** | `/api/materiais` | `GET /`, `GET /{id}`, `GET /{id}/preview`, `GET /{id}/download`, `POST /`, `PUT /{id}`, `PATCH /{id}/deactivate`, `DELETE /{id}` |

---

## Como Executar Localmente

### Pré-requisitos
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js](https://nodejs.org/) (v20+)
- [PostgreSQL](https://www.postgresql.org/)

### 1. Configurar e iniciar o Back-end

Crie o arquivo `src/backend/LectioEscolar.Api/.env` com as variáveis do banco, JWT e armazenamento:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=lectio_escolar_db
DB_USER=postgres
DB_PASS=sua_senha

Jwt__SecretKey=sua_chave_secreta_com_pelo_menos_32_caracteres
Jwt__Issuer=LectioEscolarApi
Jwt__Audience=LectioEscolarFrontend

STORAGE_UPLOAD_PATH=Storage/Uploads
```

Aplique as migrations (ou execute o script [ddl.sql](./ddl.sql) no PostgreSQL) e inicie a API:

```powershell
cd src/backend/LectioEscolar.Api
dotnet ef database update
dotnet run
```

- API disponível em: `http://localhost:5273`
- Documentação Swagger: `http://localhost:5273/swagger`

### 2. Configurar e iniciar o Front-end

Verifique `src/frontend/.env` (use `src/frontend/.env.example` como referência):

```env
VITE_API_URL=http://localhost:5273/api
```

Instale as dependências e inicie o servidor de desenvolvimento:

```powershell
cd src/frontend
npm install
npm run dev
```

- Interface disponível em: `http://localhost:5173`

### Scripts úteis do Front-end

```powershell
npm run lint   # Verificação de lint (ESLint)
npm run build  # Checagem TypeScript (tsc -b) e build de produção (Vite)
```

---

## Documentação Complementar

- [ddl.sql](./ddl.sql): script DDL PostgreSQL completo correspondente ao schema atual do banco de dados.
