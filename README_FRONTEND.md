# Frontend — Sistema de Gestão de Eventos Acadêmicos

Esta pasta contém uma interface web simples e responsiva integrada à API FastAPI existente.

## O que está incluído

- Login e cadastro de participantes.
- Autenticação com o JWT emitido por `POST /auth/login`.
- Consulta de eventos e categorias.
- Inscrição de participantes em eventos.
- Consulta e cancelamento das próprias inscrições.
- Confirmação de inscrições por administradores e organizadores.
- Cadastro de eventos por administradores e organizadores.
- Cadastro de categoria por administradores.
- Cadastro do registro de organizador no primeiro acesso, quando necessário.
- Interface adaptável a computador e celular.

## Instalação no projeto existente

Extraia o conteúdo deste ZIP na raiz do projeto `sistema_eventos_academicos`, mantendo a estrutura:

```text
sistema_eventos_academicos/
├── app/
│   └── main.py             # substituir pelo app/main.py deste pacote
├── frontend/
│   ├── index.html
│   ├── styles.css
│   └── app.js
└── ...
```

O arquivo `app/main.py` deste pacote preserva as configurações e os endpoints originais da API e adiciona a rota `/painel` para servir a interface. Faça uma cópia de segurança do `app/main.py` atual antes de substituí-lo.

## Executar localmente

Na raiz do projeto, com o ambiente virtual e o banco configurados:

```bash
./venv/bin/uvicorn app.main:app --reload
```

Acesse:

- Interface: http://127.0.0.1:8000/painel
- Swagger: http://127.0.0.1:8000/docs

## Publicar no Railway

Depois de integrar os arquivos, teste localmente. Em seguida, faça commit e push para o repositório conectado ao Railway. A plataforma deverá reconstruir a aplicação. Quando o deploy terminar, acesse:

`https://sistemaeventosacademicos-production.up.railway.app/painel`

O frontend utiliza a mesma origem da API (`window.location.origin`), evitando configuração de CORS separada.

## Observações de uso

- O cadastro público cria um usuário com perfil `Participante`, conforme a API.
- Perfis `Administrador` e `Organizador` precisam existir previamente no banco e ter credenciais válidas.
- Para criar eventos, deve existir uma categoria e um registro correspondente na tabela `organizadores`.
- Se o usuário for `Organizador` e ainda não tiver registro na tabela `organizadores`, o painel oferece o cadastro do próprio vínculo.
- A API continua sendo responsável por validar permissões e regras de negócio. Ocultar botões na interface não substitui as validações do backend.
- A interface cobre o fluxo demonstrativo principal. A edição/exclusão de eventos, gerenciamento completo de usuários/organizadores e emissão/consulta de certificados continuam disponíveis pelo Swagger e não foram incluídos nesta primeira versão do painel.
