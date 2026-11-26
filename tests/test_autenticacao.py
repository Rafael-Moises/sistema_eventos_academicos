
from app.models.db_models import UsuarioDB, EventoDB, OrganizadorDB
from app.core.security import hash_password


def obter_token(client, email, senha):
    resposta = client.post(
        "/auth/login",
        json={
            "email": email,
            "senha": senha
        }
    )
    return resposta.json()["access_token"]


def dados_evento(titulo="Evento de Teste"):
    return {
        "titulo": titulo,
        "descricao": "Evento utilizado nos testes automatizados",
        "data": "2026-12-15",
        "horario": "15:00",
        "local": "Auditório",
        "categoria_id": 1,
        "organizador_id": 1,
        "vagas": 30
    }


def test_cadastrar_usuario_com_sucesso(client):
    resposta = client.post(
        "/auth/register",
        json={
            "nome": "Novo Participante",
            "email": "novo@example.com",
            "senha": "Senha123!"
        }
    )

    assert resposta.status_code == 201
    assert resposta.json()["usuario"]["tipo"] == "Participante"


def test_impedir_cadastro_com_email_existente(client):
    resposta = client.post(
        "/auth/register",
        json={
            "nome": "Participante Duplicado",
            "email": "participante@example.com",
            "senha": "Senha123!"
        }
    )

    assert resposta.status_code == 409


def test_login_com_credenciais_validas(client):
    resposta = client.post(
        "/auth/login",
        json={
            "email": "participante@example.com",
            "senha": "Senha123!"
        }
    )

    assert resposta.status_code == 200
    assert "access_token" in resposta.json()
    assert resposta.json()["token_type"] == "bearer"


def test_login_com_senha_incorreta(client):
    resposta = client.post(
        "/auth/login",
        json={
            "email": "participante@example.com",
            "senha": "SenhaErrada123!"
        }
    )

    assert resposta.status_code == 401


def test_bloquear_acesso_sem_token(client):
    resposta = client.post(
        "/eventos",
        json=dados_evento("Evento sem autenticação")
    )

    assert resposta.status_code == 401


def test_bloquear_acesso_com_token_invalido(client):
    resposta = client.post(
        "/eventos",
        headers={
            "Authorization": "Bearer token-invalido"
        },
        json=dados_evento("Evento com token inválido")
    )

    assert resposta.status_code == 401


def test_participante_nao_pode_criar_evento(client):
    token = obter_token(
        client,
        "participante@example.com",
        "Senha123!"
    )

    resposta = client.post(
        "/eventos",
        headers={
            "Authorization": f"Bearer {token}"
        },
        json=dados_evento("Evento não autorizado")
    )

    assert resposta.status_code == 403


def test_organizador_nao_pode_criar_inscricao(client):
    token = obter_token(
        client,
        "admin.teste@example.com",
        "Admin123!"
    )

    resposta = client.post(
        "/inscricoes",
        headers={
            "Authorization": f"Bearer {token}"
        },
        json={
            "usuario_id": 1,
            "evento_id": 1,
            "status": "Pendente"
        }
    )

    assert resposta.status_code == 403


def test_participante_nao_pode_listar_todos_os_usuarios(client):
    token = obter_token(
        client,
        "participante@example.com",
        "Senha123!"
    )

    resposta = client.get(
        "/usuarios",
        headers={
            "Authorization": f"Bearer {token}"
        }
    )

    assert resposta.status_code == 403


def test_organizador_nao_pode_listar_usuarios(client):
    token = obter_token(
        client,
        "admin.teste@example.com",
        "Admin123!"
    )

    resposta = client.get(
        "/usuarios",
        headers={
            "Authorization": f"Bearer {token}"
        }
    )

    assert resposta.status_code == 403


def test_administrador_pode_listar_usuarios(client):
    token = obter_token(
        client,
        "administrador@example.com",
        "Administrador123!"
    )

    resposta = client.get(
        "/usuarios",
        headers={
            "Authorization": f"Bearer {token}"
        }
    )

    assert resposta.status_code == 200
    assert isinstance(resposta.json(), list)


def test_participante_pode_consultar_proprio_usuario(client, db_session):
    participante = db_session.query(UsuarioDB).filter(
        UsuarioDB.email == "participante@example.com"
    ).first()

    token = obter_token(
        client,
        "participante@example.com",
        "Senha123!"
    )

    resposta = client.get(
        f"/usuarios/{participante.id}",
        headers={
            "Authorization": f"Bearer {token}"
        }
    )

    assert resposta.status_code == 200


def test_participante_nao_pode_consultar_outro_usuario(client, db_session):
    outro_usuario = db_session.query(UsuarioDB).filter(
        UsuarioDB.email == "admin.teste@example.com"
    ).first()

    token = obter_token(
        client,
        "participante@example.com",
        "Senha123!"
    )

    resposta = client.get(
        f"/usuarios/{outro_usuario.id}",
        headers={
            "Authorization": f"Bearer {token}"
        }
    )

    assert resposta.status_code == 403


def test_listagem_de_eventos_sem_login(client):
    resposta = client.get("/eventos")

    assert resposta.status_code == 200


def test_listagem_de_categorias_sem_login(client):
    resposta = client.get("/categorias")

    assert resposta.status_code == 200


def test_administrador_pode_criar_evento(client):
    token = obter_token(
        client,
        "administrador@example.com",
        "Administrador123!"
    )

    resposta = client.post(
        "/eventos",
        headers={
            "Authorization": f"Bearer {token}"
        },
        json=dados_evento("Evento criado pelo administrador")
    )

    assert resposta.status_code == 201


def test_administrador_pode_atualizar_evento(client):
    token = obter_token(
        client,
        "administrador@example.com",
        "Administrador123!"
    )

    resposta = client.put(
        "/eventos/1",
        headers={
            "Authorization": f"Bearer {token}"
        },
        json=dados_evento("Evento atualizado pelo administrador")
    )

    assert resposta.status_code == 200


def test_administrador_pode_excluir_evento(client):
    token = obter_token(
        client,
        "administrador@example.com",
        "Administrador123!"
    )

    criacao = client.post(
        "/eventos",
        headers={
            "Authorization": f"Bearer {token}"
        },
        json=dados_evento("Evento para exclusão")
    )

    assert criacao.status_code == 201

    evento_id = criacao.json()["evento"]["id"]

    resposta = client.delete(
        f"/eventos/{evento_id}",
        headers={
            "Authorization": f"Bearer {token}"
        }
    )

    assert resposta.status_code == 200


def test_organizador_nao_pode_alterar_ou_excluir_evento_de_outro(
    client,
    db_session
):
    outro_organizador = OrganizadorDB(
        nome="Outro Organizador",
        email="outro.organizador@example.com",
        tipo="Organizador"
    )

    db_session.add(outro_organizador)
    db_session.commit()
    db_session.refresh(outro_organizador)

    outro_usuario = UsuarioDB(
        nome="Usuário Organizador",
        email="outro.organizador@example.com",
        tipo="Organizador",
        senha_hash=hash_password("Outro123!")
    )

    db_session.add(outro_usuario)
    db_session.commit()

    token = obter_token(
        client,
        "outro.organizador@example.com",
        "Outro123!"
    )

    headers = {
        "Authorization": f"Bearer {token}"
    }

    resposta_atualizar = client.put(
        "/eventos/1",
        headers=headers,
        json=dados_evento("Tentativa de alteração")
    )

    resposta_excluir = client.delete(
        "/eventos/1",
        headers=headers
    )

    assert resposta_atualizar.status_code == 403
    assert resposta_excluir.status_code == 403
