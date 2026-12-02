# Sistema de Gestão de Eventos Acadêmicos

API REST desenvolvida com Python e FastAPI para gerenciamento de eventos acadêmicos, incluindo usuários, categorias, eventos, inscrições, certificados e organizadores. O sistema utiliza autenticação JWT, controle de acesso por perfis, regras de negócio e persistência em PostgreSQL.

## Equipe e responsabilidades

- **Rafael Moisés Ferreira Santiago** — Responsável principal pela construção e desenvolvimento do projeto, incluindo criação dos endpoints, implementação e análise das rotas, desenvolvimento das funcionalidades da API, implementação do hash seguro de senhas, autenticação e segurança com JWT, controle de permissões e demais funcionalidades do sistema.

- **Elizeu da Silva Joaquin** — Auxiliou no desenvolvimento e na construção das funcionalidades do projeto, ficando também responsável pela realização de testes manuais e automatizados para verificar o funcionamento da API.

- **Mayk Dias de Oliveira Magalhães** — Responsável pelo desenvolvimento do front-end do projeto.

- **Anderson Trindade** — Colaborou com ideias, sugestões de ajustes e propostas de melhorias para o projeto.

- **José Rennan** — Colaborou com ideias, sugestões de ajustes e propostas de melhorias para o projeto.

## Objetivo

Centralizar o gerenciamento de eventos acadêmicos, permitindo o cadastro e a consulta de eventos, o gerenciamento de inscrições e certificados e o controle de acesso de participantes, organizadores e administradores.

O projeto busca garantir integridade dos dados, segurança na autenticação e aplicação de regras de negócio durante as operações da API.

## Tecnologias utilizadas

- Python 3.12
- FastAPI
- PostgreSQL
- SQLAlchemy
- Pydantic
- Uvicorn
- Psycopg
- PyJWT
- Argon2
- Python-dotenv
- Pytest
- HTTPX
- Docker
- Docker Compose

## Funcionalidades

### Gerenciamento

- Cadastro, consulta, atualização e exclusão de eventos.
- Gerenciamento de categorias.
- Cadastro e gerenciamento de usuários.
- Gerenciamento de organizadores.
- Controle de inscrições em eventos.
- Confirmação e cancelamento de inscrições.
- Emissão, consulta e gerenciamento de certificados.

### Autenticação e segurança

- Cadastro público de usuários participantes.
- Login por e-mail e senha.
- Armazenamento de senhas utilizando hash Argon2.
- Geração e validação de tokens JWT.
- Expiração configurável dos tokens.
- Proteção de rotas por autenticação.
- Identificação do usuário autenticado pelo endpoint `GET /me`.
- Respostas HTTP 401 para falhas de autenticação.
- Respostas HTTP 403 para operações sem permissão.
- Configuração de informações sensíveis por variáveis de ambiente.

## Perfis de acesso e permissões

O sistema possui três perfis principais:

### Administrador

- Gerenciar usuários.
- Gerenciar categorias.
- Gerenciar eventos.
- Gerenciar organizadores.
- Consultar e administrar inscrições.
- Gerenciar certificados.
- Acessar operações administrativas do sistema.

### Organizador

- Cadastrar eventos vinculados à própria conta.
- Consultar eventos.
- Atualizar e excluir os próprios eventos, respeitando as regras de negócio.
- Gerenciar inscrições dos próprios eventos.
- Confirmar inscrições dos próprios eventos.
- Emitir e gerenciar certificados relacionados aos próprios eventos.
- Gerenciar seu próprio registro de organizador, respeitando as permissões implementadas.

### Participante

- Consultar eventos e categorias.
- Realizar inscrições em eventos.
- Consultar e gerenciar suas próprias inscrições.
- Consultar seus próprios certificados.
- Consultar seus próprios dados autenticados.

### Resumo da matriz de permissões

| Recurso | Administrador | Organizador | Participante |
|---|---|---|---|
| Usuários | Gerenciamento administrativo | Acesso conforme autorização | Dados próprios |
| Eventos | Gerenciamento geral | Próprios eventos | Consulta |
| Categorias | Gerenciamento | Consulta | Consulta |
| Organizadores | Gerenciamento geral | Próprio registro | Consulta |
| Inscrições | Gerenciamento geral | Inscrições dos próprios eventos | Próprias inscrições |
| Certificados | Gerenciamento geral | Certificados dos próprios eventos | Próprios certificados |

As permissões são aplicadas nas rotas da API e complementadas por verificações de propriedade dos recursos.

## Regras de negócio

O sistema implementa regras para garantir a consistência dos dados e o funcionamento correto dos processos acadêmicos:

1. O e-mail dos usuários deve ser único.
2. O e-mail dos organizadores deve ser único.
3. Os nomes das categorias devem ser únicos.
4. Eventos devem possuir pelo menos uma vaga.
5. Eventos não podem possuir data passada.
6. Um usuário não pode se inscrever duas vezes no mesmo evento.
7. Inscrições ativas não podem ultrapassar o número de vagas disponíveis.
8. Inscrições canceladas não ocupam vagas.
9. Novas inscrições devem iniciar com status pendente.
10. Certificados só podem ser emitidos para inscrições confirmadas.
11. Uma inscrição não pode possuir mais de um certificado.
12. O código do certificado deve ser único.
13. Eventos com inscrições não podem ser excluídos.
14. Inscrições com certificados não podem ser excluídas.
15. Participantes só podem gerenciar suas próprias inscrições.
16. Organizadores só podem administrar os próprios eventos e os recursos relacionados.
17. A data de emissão de um certificado não pode ser futura.
18. Não é permitido excluir o próprio usuário administrador.

## Banco de dados

O projeto utiliza PostgreSQL como banco de dados relacional e SQLAlchemy para o mapeamento objeto-relacional (ORM).

Principais tabelas:

- `usuarios`
- `eventos`
- `categorias`
- `inscricoes`
- `certificados`
- `organizadores`

As entidades possuem relacionamentos estabelecidos por chaves estrangeiras e restrições de integridade, garantindo a consistência entre os registros.

## Endpoints principais

A API disponibiliza operações para os principais recursos do sistema.

| Método | Endpoint | Descrição |
|---|---|---|
| POST | `/auth/register` | Cadastro público de participante |
| POST | `/auth/login` | Login e geração de token JWT |
| GET | `/me` | Consulta dos dados do usuário autenticado |
| GET | `/usuarios` | Listagem administrativa de usuários |
| POST | `/usuarios` | Cadastro administrativo de usuário |
| GET | `/eventos` | Listagem de eventos |
| POST | `/eventos` | Cadastro de evento |
| GET | `/eventos/{evento_id}` | Consulta de evento |
| PUT | `/eventos/{evento_id}` | Atualização de evento |
| DELETE | `/eventos/{evento_id}` | Exclusão de evento |
| GET | `/categorias` | Listagem de categorias |
| POST | `/categorias` | Cadastro de categoria |
| GET | `/inscricoes` | Listagem de inscrições conforme perfil |
| POST | `/inscricoes` | Realização de inscrição |
| GET | `/certificados` | Consulta de certificados conforme perfil |
| POST | `/certificados` | Emissão de certificado |
| GET | `/organizadores` | Consulta de organizadores |
| POST | `/organizadores` | Cadastro de organizador |

A documentação Swagger apresenta os demais endpoints, parâmetros, modelos de dados e respostas disponíveis.

## Autenticação da API

A autenticação utiliza JWT (JSON Web Token).

Para acessar as rotas protegidas:

1. Realize o login pelo endpoint `POST /auth/login`.
2. Informe o e-mail e a senha cadastrados.
3. Receba o token de acesso.
4. Utilize o token no cabeçalho das requisições protegidas.

Formato do cabeçalho:

`Authorization: Bearer SEU_TOKEN`

Os tokens possuem prazo de validade configurável. As rotas protegidas verificam a autenticidade do token e as permissões do perfil do usuário.

## Testes automatizados

O projeto utiliza Pytest e HTTPX para verificar o funcionamento da API, suas regras de negócio e os controles de segurança.

A última execução registrada da suíte apresentou **51 testes automatizados aprovados**.

Os testes abrangem:

- Cadastro e autenticação.
- Validação de credenciais.
- Proteção de rotas.
- Controle de permissões.
- Operações CRUD.
- Inscrições em eventos.
- Validação de regras de negócio.
- Emissão e gerenciamento de certificados.
- Restrições de acesso entre usuários.
- Verificação de propriedade dos recursos.

Os testes utilizam banco SQLite em memória, isolado do banco PostgreSQL utilizado no ambiente de desenvolvimento e produção.

### Executar os testes

Na raiz do projeto, com o ambiente virtual configurado:

```bash
PYTHONPATH=. ./venv/bin/pytest -v
```

## Como executar o projeto localmente

### 1. Clonar o repositório

```bash
git clone https://github.com/Rafael-Moises/sistema_eventos_academicos.git
cd sistema_eventos_academicos
```

### 2. Criar o ambiente virtual

```bash
python3 -m venv venv
source venv/bin/activate
```

### 3. Instalar as dependências

```bash
python -m pip install -r requirements.txt
```

### 4. Criar o banco PostgreSQL

Crie um banco de dados PostgreSQL chamado:

`eventos_academicos`

Configure também um usuário com permissões de acesso ao banco.

### 5. Configurar as variáveis de ambiente

Crie um arquivo `.env` na raiz do projeto.

Exemplo:

```env
DATABASE_URL=postgresql+psycopg://usuario:senha@localhost:5432/eventos_academicos

JWT_SECRET_KEY=SUBSTITUA_POR_UMA_CHAVE_SEGURA
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

SQL_ECHO=false
```

Descrição das variáveis:

- `DATABASE_URL`: endereço de conexão com PostgreSQL.
- `JWT_SECRET_KEY`: chave utilizada para assinatura dos tokens.
- `JWT_ALGORITHM`: algoritmo de assinatura do JWT.
- `ACCESS_TOKEN_EXPIRE_MINUTES`: tempo de validade do token em minutos.
- `SQL_ECHO`: ativa ou desativa a exibição das consultas SQL no terminal.

**Importante:** não compartilhe o arquivo `.env` nem envie credenciais reais ao GitHub. Utilize o arquivo `.env.example` para documentar as variáveis necessárias.

### 6. Executar a aplicação

```bash
./venv/bin/uvicorn app.main:app --reload
```

### 7. Acessar a documentação local

Swagger:

http://127.0.0.1:8000/docs

## Execução em produção

A API está publicada na plataforma Railway, utilizando HTTPS e banco de dados PostgreSQL.

**Endereço público da API:**

https://sistemaeventosacademicos-production.up.railway.app

**Documentação Swagger em produção:**

https://sistemaeventosacademicos-production.up.railway.app/docs

O ambiente de produção utiliza variáveis de ambiente para configuração da conexão com o banco de dados e da chave de assinatura dos tokens JWT.

## Estrutura do projeto

```text
sistema_eventos_academicos/
│
├── app/
│   ├── api/
│   │   └── v1/
│   │       └── routers/
│   │           ├── api.py
│   │           ├── auth.py
│   │           ├── categorias.py
│   │           ├── certificados.py
│   │           ├── eventos.py
│   │           ├── inscricoes.py
│   │           ├── organizadores.py
│   │           └── usuarios.py
│   │
│   ├── core/
│   │   ├── config.py
│   │   ├── deps.py
│   │   ├── permissions.py
│   │   └── security.py
│   │
│   ├── database/
│   │   └── database.py
│   │
│   ├── models/
│   │   └── db_models.py
│   │
│   ├── schemas/
│   │   └── model.py
│   │
│   └── main.py
│
├── tests/
│   ├── conftest.py
│   ├── test_autenticacao.py
│   └── test_regras_negocio.py
│
├── docs/
├── requirements.txt
├── .env.example
├── .gitignore
└── README.md
```

### Organização da arquitetura

- `app/api/v1/routers/`: rotas e operações dos recursos da API.
- `app/core/`: configurações, dependências, segurança e permissões.
- `app/database/`: conexão e configuração do banco de dados.
- `app/models/`: modelos e entidades persistidas.
- `app/schemas/`: schemas e validação dos dados.
- `tests/`: testes automatizados da aplicação.
- `docs/`: documentação complementar do projeto.

## Documentação interativa

A API utiliza Swagger UI, disponibilizado pelo FastAPI.

**Ambiente local:**

http://127.0.0.1:8000/docs

**Ambiente de produção:**

https://sistemaeventosacademicos-production.up.railway.app/docs

A documentação permite consultar os endpoints, visualizar os schemas, verificar parâmetros e testar as operações da API.

## Execução com Docker

O projeto possui configuração para execução utilizando Docker e Docker Compose, com a API FastAPI e o banco de dados PostgreSQL em containers separados.

### Pré-requisitos

- Docker instalado.
- Docker Compose disponível.

### Configuração

1. Crie o arquivo `.env` a partir do `.env.example`.
2. Configure a senha do PostgreSQL (`POSTGRES_PASSWORD`).
3. Configure uma chave segura para `JWT_SECRET_KEY`.
4. Confira as demais variáveis de ambiente.

### Inicialização

Na raiz do projeto, execute:

```bash
sudo docker compose up -d --build
```

O Docker Compose inicia o PostgreSQL e a API, aguardando o banco ficar saudável antes de iniciar a aplicação.

### Verificar os containers

```bash
sudo docker compose ps
```

### Consultar os logs

```bash
sudo docker compose logs -f app
```

### Acessar a API

http://127.0.0.1:8000/docs

### Parar os containers

```bash
sudo docker compose down
```

Os dados do PostgreSQL são armazenados em volume persistente do Docker e permanecem disponíveis após parar os containers. Não utilize `docker compose down -v` se desejar preservar esses dados.

## Considerações finais

O Sistema de Gestão de Eventos Acadêmicos foi desenvolvido como projeto acadêmico da graduação em Análise e Desenvolvimento de Sistemas, com foco na construção de uma API REST organizada, segura e integrada a um banco de dados relacional.

O desenvolvimento contempla autenticação, autorização por perfis, persistência de dados, regras de negócio, testes automatizados, documentação e publicação em ambiente de produção.

---

Projeto acadêmico desenvolvido como parte das atividades da graduação em Análise e Desenvolvimento de Sistemas.