
from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.deps import get_db
from app.core.permissions import exigir_perfis
from app.models.db_models import (
    CertificadoDB,
    InscricaoDB,
    EventoDB,
    UsuarioDB,
    OrganizadorDB
)
from app.schemas.model import Certificado


router = APIRouter(tags=["Certificados"])


def converter_data(valor):
    if isinstance(valor, datetime):
        return valor.date()

    if isinstance(valor, date):
        return valor

    return date.fromisoformat(str(valor)[:10])


def verificar_data_emissao(data_emissao):
    data = converter_data(data_emissao)

    if data > date.today():
        raise HTTPException(
            status_code=400,
            detail="A data de emissão do certificado não pode ser futura."
        )


def verificar_acesso_certificado(certificado, usuario, db):
    perfil = (usuario.tipo or "").strip().casefold()

    if perfil == "administrador":
        return

    inscricao = db.query(InscricaoDB).filter(
        InscricaoDB.id == certificado.inscricao_id
    ).first()

    if inscricao is None:
        raise HTTPException(
            status_code=404,
            detail="Inscrição vinculada não encontrada."
        )

    if perfil == "participante":
        if inscricao.usuario_id != usuario.id:
            raise HTTPException(
                status_code=403,
                detail="Você só pode consultar seus próprios certificados."
            )
        return

    if perfil == "organizador":
        evento = db.query(EventoDB).filter(
            EventoDB.id == inscricao.evento_id
        ).first()

        organizador = db.query(OrganizadorDB).filter(
            OrganizadorDB.id == evento.organizador_id
        ).first() if evento else None

        if (
            organizador is None
            or (organizador.email or "").strip().casefold()
            != (usuario.email or "").strip().casefold()
        ):
            raise HTTPException(
                status_code=403,
                detail="Você só pode acessar certificados dos seus eventos."
            )
        return

    raise HTTPException(
        status_code=403,
        detail="Perfil sem permissão para acessar certificados."
    )


@router.get("/certificados")
def listar_certificados(
    db: Session = Depends(get_db),
    usuario_atual: UsuarioDB = Depends(
        exigir_perfis("Administrador", "Organizador", "Participante")
    )
):
    perfil = (usuario_atual.tipo or "").strip().casefold()

    if perfil == "administrador":
        return db.query(CertificadoDB).all()

    if perfil == "participante":
        inscricoes = db.query(InscricaoDB).filter(
            InscricaoDB.usuario_id == usuario_atual.id
        ).all()

        ids_inscricoes = [item.id for item in inscricoes]

        if not ids_inscricoes:
            return []

        return db.query(CertificadoDB).filter(
            CertificadoDB.inscricao_id.in_(ids_inscricoes)
        ).all()

    eventos = db.query(EventoDB).join(
        OrganizadorDB,
        EventoDB.organizador_id == OrganizadorDB.id
    ).filter(
        OrganizadorDB.email.ilike(usuario_atual.email)
    ).all()

    ids_eventos = [evento.id for evento in eventos]

    if not ids_eventos:
        return []

    inscricoes = db.query(InscricaoDB).filter(
        InscricaoDB.evento_id.in_(ids_eventos)
    ).all()

    ids_inscricoes = [item.id for item in inscricoes]

    if not ids_inscricoes:
        return []

    return db.query(CertificadoDB).filter(
        CertificadoDB.inscricao_id.in_(ids_inscricoes)
    ).all()


@router.get("/certificados/{certificado_id}")
def buscar_certificado(
    certificado_id: int,
    db: Session = Depends(get_db),
    usuario_atual: UsuarioDB = Depends(
        exigir_perfis("Administrador", "Organizador", "Participante")
    )
):
    certificado = db.query(CertificadoDB).filter(
        CertificadoDB.id == certificado_id
    ).first()

    if certificado is None:
        raise HTTPException(
            status_code=404,
            detail="Certificado não encontrado."
        )

    verificar_acesso_certificado(certificado, usuario_atual, db)

    return certificado


@router.post("/certificados", status_code=201)
def emitir_certificado(
    certificado: Certificado,
    db: Session = Depends(get_db),
    usuario_atual: UsuarioDB = Depends(
        exigir_perfis("Administrador", "Organizador")
    )
):
    verificar_data_emissao(certificado.data_emissao)

    inscricao = db.query(InscricaoDB).filter(
        InscricaoDB.id == certificado.inscricao_id
    ).first()

    if inscricao is None:
        raise HTTPException(
            status_code=404,
            detail="Inscrição não encontrada."
        )

    if (usuario_atual.tipo or "").strip().casefold() == "organizador":
        evento = db.query(EventoDB).filter(
            EventoDB.id == inscricao.evento_id
        ).first()

        organizador = db.query(OrganizadorDB).filter(
            OrganizadorDB.id == evento.organizador_id
        ).first() if evento else None

        if (
            organizador is None
            or (organizador.email or "").strip().casefold()
            != (usuario_atual.email or "").strip().casefold()
        ):
            raise HTTPException(
                status_code=403,
                detail="Você só pode emitir certificados para seus próprios eventos."
            )

    if inscricao.status != "Confirmada":
        raise HTTPException(
            status_code=400,
            detail="Só é possível emitir certificado para inscrição confirmada."
        )

    evento = db.query(EventoDB).filter(
        EventoDB.id == inscricao.evento_id
    ).first()

    if evento is None:
        raise HTTPException(
            status_code=404,
            detail="Evento não encontrado."
        )

    data_evento = converter_data(evento.data)

    if data_evento >= date.today():
        raise HTTPException(
            status_code=400,
            detail="Não é possível emitir certificado antes da realização do evento."
        )

    existente = db.query(CertificadoDB).filter(
        CertificadoDB.inscricao_id == certificado.inscricao_id
    ).first()

    if existente:
        raise HTTPException(
            status_code=400,
            detail="Já existe certificado para esta inscrição."
        )

    novo_certificado = CertificadoDB(
        inscricao_id=certificado.inscricao_id,
        codigo=certificado.codigo,
        data_emissao=certificado.data_emissao
    )

    db.add(novo_certificado)
    db.commit()
    db.refresh(novo_certificado)

    return {
        "mensagem": "Certificado emitido com sucesso!",
        "certificado": novo_certificado
    }


@router.put("/certificados/{certificado_id}")
def atualizar_certificado(
    certificado_id: int,
    certificado: Certificado,
    db: Session = Depends(get_db),
    usuario_atual: UsuarioDB = Depends(
        exigir_perfis("Administrador", "Organizador")
    )
):
    verificar_data_emissao(certificado.data_emissao)

    certificado_db = db.query(CertificadoDB).filter(
        CertificadoDB.id == certificado_id
    ).first()

    if certificado_db is None:
        raise HTTPException(
            status_code=404,
            detail="Certificado não encontrado."
        )

    verificar_acesso_certificado(certificado_db, usuario_atual, db)

    if certificado.inscricao_id != certificado_db.inscricao_id:
        raise HTTPException(
            status_code=400,
            detail="Não é permitido transferir certificado para outra inscrição."
        )

    codigo_existente = db.query(CertificadoDB).filter(
        CertificadoDB.codigo == certificado.codigo,
        CertificadoDB.id != certificado_id
    ).first()

    if codigo_existente:
        raise HTTPException(
            status_code=400,
            detail="Este código de certificado já está em uso."
        )

    certificado_db.codigo = certificado.codigo
    certificado_db.data_emissao = certificado.data_emissao

    db.commit()
    db.refresh(certificado_db)

    return {
        "mensagem": "Certificado atualizado com sucesso!",
        "certificado": certificado_db
    }


@router.delete("/certificados/{certificado_id}")
def excluir_certificado(
    certificado_id: int,
    db: Session = Depends(get_db),
    usuario_atual: UsuarioDB = Depends(
        exigir_perfis("Administrador", "Organizador")
    )
):
    certificado = db.query(CertificadoDB).filter(
        CertificadoDB.id == certificado_id
    ).first()

    if certificado is None:
        raise HTTPException(
            status_code=404,
            detail="Certificado não encontrado."
        )

    verificar_acesso_certificado(certificado, usuario_atual, db)

    db.delete(certificado)
    db.commit()

    return {"mensagem": "Certificado excluído com sucesso!"}
