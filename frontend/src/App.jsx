
import { useEffect, useMemo, useState } from "react";

const API = (
  import.meta.env.VITE_API_URL ||
  "https://sistemaeventosacademicos-production.up.railway.app"
).replace(/\/$/, "");

const emptyEvent = {
  titulo: "",
  descricao: "",
  data: "",
  horario: "",
  local: "",
  categoria_id: "",
  organizador_id: "",
  vagas: 1
};

const emptyCategory = { nome: "" };
const emptyOrganizer = { nome: "", email: "", tipo: "Organizador" };
const emptyCertificate = {
  inscricao_id: "",
  codigo: "",
  data_emissao: new Date().toISOString().slice(0, 10)
};

const normalize = (value) =>
  String(value || "").trim().toLowerCase();

const moneyDate = (value) => {
  if (!value) return "Data a definir";
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("pt-BR");
};

const getError = (data, status) => {
  const detail = data?.detail || data?.mensagem || `Erro HTTP ${status}`;
  return typeof detail === "string" ? detail : JSON.stringify(detail);
};

const getList = (data) =>
  Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];

const isCancelled = (status) =>
  ["cancelada", "cancelado"].includes(normalize(status));

const isConfirmed = (status) =>
  ["confirmada", "confirmado"].includes(normalize(status));

function App() {
  const [token, setToken] = useState(
    localStorage.getItem("ea_token") || ""
  );
  const [user, setUser] = useState(null);

  const [tab, setTab] = useState("inicio");
  const [authTab, setAuthTab] = useState("login");

  const [login, setLogin] = useState({ email: "", senha: "" });
  const [register, setRegister] = useState({
    nome: "",
    email: "",
    senha: ""
  });

  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [users, setUsers] = useState([]);
  const [organizers, setOrganizers] = useState([]);

  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [modal, setModal] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [eventForm, setEventForm] = useState(emptyEvent);
  const [categoryForm, setCategoryForm] = useState(emptyCategory);
  const [organizerForm, setOrganizerForm] = useState(emptyOrganizer);
  const [certificateForm, setCertificateForm] = useState(
    emptyCertificate
  );
  const [userForm, setUserForm] = useState({
    nome: "",
    email: "",
    tipo: "Participante"
  });

  const role = normalize(user?.tipo);
  const admin = role === "administrador";
  const organizer = role === "organizador";
  const participant = role === "participante";

  const organizerRecord = organizers.find(
    (item) => normalize(item.email) === normalize(user?.email)
  );

  const ownEvents = useMemo(() => {
    if (admin) return events;

    if (organizerRecord) {
      return events.filter(
        (event) =>
          String(event.organizador_id) === String(organizerRecord.id)
      );
    }

    return [];
  }, [events, organizerRecord, admin]);

  const visibleRegistrations = useMemo(() => {
    if (admin) return registrations;

    if (organizer) {
      const eventIds = ownEvents.map((event) => String(event.id));
      return registrations.filter((item) =>
        eventIds.includes(String(item.evento_id))
      );
    }

    return registrations;
  }, [registrations, ownEvents, admin, organizer]);

  const filteredEvents = useMemo(() => {
    const source = organizer ? ownEvents : events;

    return source.filter((event) =>
      `${event.titulo || ""} ${event.descricao || ""} ${event.local || ""}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  }, [events, ownEvents, organizer, search]);

  const api = async (path, options = {}, authToken = token) => {
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {})
    };

    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    const response = await fetch(`${API}${path}`, {
      ...options,
      headers
    });

    const raw = await response.text();
    let data = null;

    try {
      data = raw ? JSON.parse(raw) : null;
    } catch {
      data = raw;
    }

    if (!response.ok) {
      throw new Error(getError(data, response.status));
    }

    return data;
  };

  const loadData = async (activeToken, activeUser) => {
    setLoading(true);
    setError("");

    const requests = [
      api("/eventos", {}, activeToken),
      api("/categorias", {}, activeToken),
      api("/inscricoes", {}, activeToken),
      api("/certificados", {}, activeToken)
    ];

    if (
      normalize(activeUser?.tipo) === "administrador" ||
      normalize(activeUser?.tipo) === "organizador"
    ) {
      requests.push(api("/organizadores", {}, activeToken));
    }

    if (normalize(activeUser?.tipo) === "administrador") {
      requests.push(api("/usuarios", {}, activeToken));
    }

    const results = await Promise.allSettled(requests);

    const assign = (result, setter) => {
      if (result.status === "fulfilled") {
        setter(getList(result.value));
      }
    };

    assign(results[0], setEvents);
    assign(results[1], setCategories);
    assign(results[2], setRegistrations);
    assign(results[3], setCertificates);

    let index = 4;

    if (
      normalize(activeUser?.tipo) === "administrador" ||
      normalize(activeUser?.tipo) === "organizador"
    ) {
      assign(results[index], setOrganizers);
      index += 1;
    } else {
      setOrganizers([]);
    }

    if (normalize(activeUser?.tipo) === "administrador") {
      assign(results[index], setUsers);
    } else {
      setUsers([]);
    }

    const failed = results.find(
      (result) => result.status === "rejected"
    );

    if (failed) {
      setError(failed.reason?.message || "Não foi possível carregar todos os dados.");
    }

    setLoading(false);
  };

  useEffect(() => {
    if (!token) {
      setUser(null);
      setEvents([]);
      setCategories([]);
      setRegistrations([]);
      setCertificates([]);
      setUsers([]);
      setOrganizers([]);
      return;
    }

    let active = true;

    const initialize = async () => {
      setLoading(true);

      try {
        const me = await api("/me", {}, token);

        if (!active) return;

        setUser(me);
        setTab("inicio");

        await loadData(token, me);
      } catch {
        if (!active) return;

        localStorage.removeItem("ea_token");
        setToken("");
        setUser(null);
        setError("Sua sessão expirou. Entre novamente.");
      } finally {
        if (active) setLoading(false);
      }
    };

    initialize();

    return () => {
      active = false;
    };
  }, [token]);

  const refresh = async () => {
    if (token && user) {
      await loadData(token, user);
    }
  };

  const logout = () => {
    localStorage.removeItem("ea_token");
    setToken("");
    setUser(null);
    setTab("inicio");
    setModal("");
    setNotice("Você saiu do sistema.");
    setError("");
  };

  const submitLogin = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");

    try {
      const result = await api(
        "/auth/login",
        {
          method: "POST",
          body: JSON.stringify(login)
        },
        ""
      );

      if (!result?.access_token) {
        throw new Error("A API não retornou o token de acesso.");
      }

      localStorage.setItem("ea_token", result.access_token);
      setToken(result.access_token);
      setNotice("Login realizado. Carregando seu painel...");
    } catch (err) {
      setError(err.message);
    }
  };

  const submitRegister = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");

    try {
      await api(
        "/auth/register",
        {
          method: "POST",
          body: JSON.stringify({
            nome: register.nome,
            email: register.email,
            senha: register.senha
          })
        },
        ""
      );

      setNotice("Cadastro realizado. Agora entre com seu e-mail e senha.");
      setAuthTab("login");
      setLogin({ email: register.email, senha: "" });
      setRegister({ nome: "", email: "", senha: "" });
    } catch (err) {
      setError(err.message);
    }
  };

  const runAction = async (action, successMessage) => {
    setError("");
    setNotice("");

    try {
      await action();
      setNotice(successMessage);
      setModal("");
      setEditingId(null);
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  };

  const enroll = async (eventId) => {
    await runAction(
      () =>
        api("/inscricoes", {
          method: "POST",
          body: JSON.stringify({
            usuario_id: user.id,
            evento_id: eventId,
            status: "Pendente"
          })
        }),
      "Inscrição enviada com sucesso."
    );
  };

  const cancelRegistration = async (item) => {
    if (!window.confirm("Deseja realmente cancelar esta inscrição?")) return;

    await runAction(
      () =>
        api(`/inscricoes/${item.id}`, {
          method: "PUT",
          body: JSON.stringify({
            ...item,
            status: "Cancelada"
          })
        }),
      "Inscrição cancelada."
    );
  };

  const confirmRegistration = async (id) => {
    await runAction(
      () =>
        api(`/inscricoes/${id}/confirmar`, {
          method: "PATCH"
        }),
      "Inscrição confirmada."
    );
  };

  const openEvent = (event = null) => {
    setEditingId(event?.id || null);
    setEventForm(
      event
        ? {
            titulo: event.titulo || "",
            descricao: event.descricao || "",
            data: event.data || "",
            horario: event.horario || "",
            local: event.local || "",
            categoria_id: String(event.categoria_id || ""),
            organizador_id: String(event.organizador_id || ""),
            vagas: event.vagas || 1
          }
        : {
            ...emptyEvent,
            organizador_id: organizerRecord
              ? String(organizerRecord.id)
              : ""
          }
    );
    setModal("evento");
  };

  const saveEvent = async (event) => {
    event.preventDefault();

    const organizerId = organizer
      ? organizerRecord?.id
      : Number(eventForm.organizador_id);

    if (!organizerId) {
      setError(
        "Não foi encontrado um cadastro de organizador vinculado ao seu e-mail. Verifique a tabela organizadores."
      );
      return;
    }

    const payload = {
      titulo: eventForm.titulo,
      descricao: eventForm.descricao,
      data: eventForm.data,
      horario: eventForm.horario,
      local: eventForm.local,
      categoria_id: Number(eventForm.categoria_id),
      organizador_id: Number(organizerId),
      vagas: Number(eventForm.vagas)
    };

    await runAction(
      () =>
        api(
          editingId ? `/eventos/${editingId}` : "/eventos",
          {
            method: editingId ? "PUT" : "POST",
            body: JSON.stringify(payload)
          }
        ),
      editingId ? "Evento atualizado." : "Evento cadastrado."
    );
  };

  const deleteEvent = async (event) => {
    if (!window.confirm(`Excluir o evento "${event.titulo}"?`)) return;

    await runAction(
      () =>
        api(`/eventos/${event.id}`, {
          method: "DELETE"
        }),
      "Evento excluído."
    );
  };

  const openCategory = (category = null) => {
    setEditingId(category?.id || null);
    setCategoryForm({ nome: category?.nome || "" });
    setModal("categoria");
  };

  const saveCategory = async (event) => {
    event.preventDefault();

    await runAction(
      () =>
        api(
          editingId ? `/categorias/${editingId}` : "/categorias",
          {
            method: editingId ? "PUT" : "POST",
            body: JSON.stringify(categoryForm)
          }
        ),
      editingId ? "Categoria atualizada." : "Categoria cadastrada."
    );
  };

  const deleteCategory = async (category) => {
    if (!window.confirm(`Excluir a categoria "${category.nome}"?`)) return;

    await runAction(
      () =>
        api(`/categorias/${category.id}`, {
          method: "DELETE"
        }),
      "Categoria excluída."
    );
  };

  const openOrganizer = (item = null) => {
    setEditingId(item?.id || null);
    setOrganizerForm(
      item
        ? {
            nome: item.nome || "",
            email: item.email || "",
            tipo: item.tipo || "Organizador"
          }
        : { ...emptyOrganizer }
    );
    setModal("organizador");
  };

  const saveOrganizer = async (event) => {
    event.preventDefault();

    await runAction(
      () =>
        api(
          editingId
            ? `/organizadores/${editingId}`
            : "/organizadores",
          {
            method: editingId ? "PUT" : "POST",
            body: JSON.stringify(organizerForm)
          }
        ),
      editingId ? "Organizador atualizado." : "Organizador cadastrado."
    );
  };

  const deleteOrganizer = async (item) => {
    if (!window.confirm(`Excluir o organizador "${item.nome}"?`)) return;

    await runAction(
      () =>
        api(`/organizadores/${item.id}`, {
          method: "DELETE"
        }),
      "Organizador excluído."
    );
  };

  const openUser = (item) => {
    setEditingId(item.id);
    setUserForm({
      nome: item.nome || "",
      email: item.email || "",
      tipo: item.tipo || "Participante"
    });
    setModal("usuario");
  };

  const saveUser = async (event) => {
    event.preventDefault();

    await runAction(
      () =>
        api(`/usuarios/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(userForm)
        }),
      "Usuário atualizado."
    );
  };

  const deleteUser = async (item) => {
    if (!window.confirm(`Excluir o usuário "${item.nome}"?`)) return;

    await runAction(
      () =>
        api(`/usuarios/${item.id}`, {
          method: "DELETE"
        }),
      "Usuário excluído."
    );
  };

  const openCertificate = (item = null) => {
    setEditingId(item?.id || null);
    setCertificateForm(
      item
        ? {
            inscricao_id: String(item.inscricao_id || ""),
            codigo: item.codigo || "",
            data_emissao: item.data_emissao || ""
          }
        : { ...emptyCertificate }
    );
    setModal("certificado");
  };

  const saveCertificate = async (event) => {
    event.preventDefault();

    const payload = {
      inscricao_id: Number(certificateForm.inscricao_id),
      codigo: certificateForm.codigo,
      data_emissao: certificateForm.data_emissao
    };

    await runAction(
      () =>
        api(
          editingId
            ? `/certificados/${editingId}`
            : "/certificados",
          {
            method: editingId ? "PUT" : "POST",
            body: JSON.stringify(payload)
          }
        ),
      editingId ? "Certificado atualizado." : "Certificado emitido."
    );
  };

  const deleteCertificate = async (item) => {
    if (!window.confirm("Excluir este certificado?")) return;

    await runAction(
      () =>
        api(`/certificados/${item.id}`, {
          method: "DELETE"
        }),
      "Certificado excluído."
    );
  };

  const eventName = (eventId) =>
    events.find((event) => String(event.id) === String(eventId))?.titulo ||
    `Evento #${eventId}`;

  const userName = (userId) =>
    users.find((item) => String(item.id) === String(userId))?.nome ||
    `Usuário #${userId}`;

  const registrationUserName = (registration) => {
    if (String(registration.usuario_id) === String(user?.id)) {
      return user.nome;
    }

    return userName(registration.usuario_id);
  };

  const certificateRegistration = (certificate) =>
    registrations.find(
      (item) =>
        String(item.id) === String(certificate.inscricao_id)
    );

  const navItems = participant
    ? [
        ["inicio", "⌂", "Visão geral"],
        ["eventos", "▦", "Eventos"],
        ["inscricoes", "▤", "Minhas inscrições"],
        ["certificados", "✧", "Certificados"]
      ]
    : organizer
      ? [
          ["inicio", "⌂", "Visão geral"],
          ["meus_eventos", "▦", "Meus eventos"],
          ["inscricoes", "▤", "Inscrições"],
          ["certificados", "✧", "Certificados"]
        ]
      : [
          ["inicio", "⌂", "Visão geral"],
          ["eventos", "▦", "Eventos"],
          ["inscricoes", "▤", "Inscrições"],
          ["certificados", "✧", "Certificados"],
          ["categorias", "▧", "Categorias"],
          ["organizadores", "♙", "Organizadores"],
          ["usuarios", "♧", "Usuários"]
        ];

  const pageTitle = {
    inicio: "Visão geral",
    eventos: "Explorar eventos",
    meus_eventos: "Gestão dos meus eventos",
    inscricoes: participant ? "Minhas inscrições" : "Gerenciar inscrições",
    certificados: "Certificados",
    categorias: "Categorias",
    organizadores: "Organizadores",
    usuarios: "Usuários"
  };

  if (!token) {
    return (
      <div className="auth-shell">
        <div className="auth-side">
          <div className="brand-mark">EA</div>
          <span className="eyebrow">PLATAFORMA ACADÊMICA</span>
          <h1>
            Conectando pessoas,
            <br />
            <em>ideias e conhecimento.</em>
          </h1>
          <p>
            Descubra eventos, participe de experiências e acompanhe sua
            jornada acadêmica em um só lugar.
          </p>
          <div className="auth-decoration">
            <span>EVENTOS</span>
            <span>CONEXÕES</span>
            <span>APRENDIZADO</span>
          </div>
        </div>

        <div className="auth-main">
          <div className="auth-card">
            <div className="mobile-brand">
              EA <span>Eventos Acadêmicos</span>
            </div>

            <span className="eyebrow red">BEM-VINDO AO PORTAL</span>
            <h2>
              {authTab === "login" ? "Acesse sua conta" : "Crie sua conta"}
            </h2>
            <p className="muted">
              {authTab === "login"
                ? "Entre para acessar seu painel acadêmico."
                : "Cadastre-se para participar dos eventos."}
            </p>

            <div className="auth-tabs">
              <button
                className={authTab === "login" ? "active" : ""}
                onClick={() => {
                  setAuthTab("login");
                  setError("");
                  setNotice("");
                }}
              >
                Entrar
              </button>
              <button
                className={authTab === "register" ? "active" : ""}
                onClick={() => {
                  setAuthTab("register");
                  setError("");
                  setNotice("");
                }}
              >
                Cadastrar
              </button>
            </div>

            {authTab === "login" ? (
              <form onSubmit={submitLogin} className="form">
                <label>
                  E-mail
                  <input
                    type="email"
                    required
                    placeholder="seuemail@exemplo.com"
                    value={login.email}
                    onChange={(event) =>
                      setLogin({ ...login, email: event.target.value })
                    }
                  />
                </label>

                <label>
                  Senha
                  <input
                    type="password"
                    required
                    placeholder="Digite sua senha"
                    value={login.senha}
                    onChange={(event) =>
                      setLogin({ ...login, senha: event.target.value })
                    }
                  />
                </label>

                <button className="primary wide">
                  Entrar no sistema <span>→</span>
                </button>
              </form>
            ) : (
              <form onSubmit={submitRegister} className="form">
                <label>
                  Nome completo
                  <input
                    required
                    value={register.nome}
                    onChange={(event) =>
                      setRegister({ ...register, nome: event.target.value })
                    }
                    placeholder="Seu nome"
                  />
                </label>

                <label>
                  E-mail
                  <input
                    type="email"
                    required
                    value={register.email}
                    onChange={(event) =>
                      setRegister({ ...register, email: event.target.value })
                    }
                    placeholder="seuemail@exemplo.com"
                  />
                </label>

                <label>
                  Senha
                  <input
                    type="password"
                    required
                    minLength="6"
                    value={register.senha}
                    onChange={(event) =>
                      setRegister({ ...register, senha: event.target.value })
                    }
                    placeholder="Crie uma senha"
                  />
                </label>

                <button className="primary wide">
                  Criar cadastro <span>→</span>
                </button>
                <small className="muted">
                  O cadastro público cria uma conta de participante.
                </small>
              </form>
            )}

            {notice && <div className="notice">{notice}</div>}
            {error && <div className="alert">{error}</div>}

            <div className="auth-foot">
              Sistema de Gestão de Eventos Acadêmicos
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <div className="loading">Carregando seu painel...</div>;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="side-brand">
          <div className="brand-mark small">EA</div>
          <div>
            <b>EVENTOS</b>
            <small>ACADÊMICOS</small>
          </div>
        </div>

        <div className="side-label">PAINEL {user.tipo?.toUpperCase()}</div>

        <nav>
          {navItems.map(([id, icon, label]) => (
            <button
              key={id}
              className={tab === id ? "selected" : ""}
              onClick={() => {
                setTab(id);
                setError("");
                setNotice("");
              }}
            >
              <span className="nav-icon">{icon}</span>
              {label}
            </button>
          ))}

          {(admin || organizer) && (
            <button onClick={() => openEvent()}>
              <span className="nav-icon">＋</span>
              Novo evento
            </button>
          )}

          {admin && (
            <button onClick={() => openCategory()}>
              <span className="nav-icon">＋</span>
              Nova categoria
            </button>
          )}
        </nav>

        <div className="side-bottom">
          <div className="help-card">
            <span>✦</span>
            <b>Faça parte</b>
            <p>Conhecimento, participação e organização acadêmica.</p>
          </div>

          <button className="logout" onClick={logout}>
            ↪ Sair da conta
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <span className="eyebrow">PORTAL ACADÊMICO</span>
            <h1>{pageTitle[tab] || "Painel"}</h1>
          </div>

          <div className="profile">
            <div className="avatar">
              {(user.nome || user.email || "U").slice(0, 1).toUpperCase()}
            </div>
            <div>
              <b>{user.nome}</b>
              <small>{user.tipo}</small>
            </div>
          </div>
        </header>

        {notice && (
          <div className="notice global">
            {notice}
            <button onClick={() => setNotice("")}>×</button>
          </div>
        )}

        {error && (
          <div className="alert global">
            {error}
            <button onClick={() => setError("")}>×</button>
          </div>
        )}

        {tab === "inicio" && (
          <>
            <section className="welcome">
              <div>
                <span className="eyebrow light">
                  {admin
                    ? "ADMINISTRAÇÃO DO SISTEMA"
                    : organizer
                      ? "ÁREA DO ORGANIZADOR"
                      : "SEU ESPAÇO DE CONHECIMENTO"}
                </span>
                <h2>
                  Olá, {user.nome?.split(" ")[0] || "bem-vindo"}! 👋
                </h2>
                <p>
                  {admin
                    ? "Gerencie os dados e acompanhe a plataforma acadêmica."
                    : organizer
                      ? "Organize eventos e acompanhe as inscrições dos participantes."
                      : "Encontre oportunidades para aprender, compartilhar e crescer."}
                </p>
                <button
                  className="light-button"
                  onClick={() =>
                    setTab(
                      admin
                        ? "eventos"
                        : organizer
                          ? "meus_eventos"
                          : "eventos"
                    )
                  }
                >
                  {admin
                    ? "Gerenciar eventos"
                    : organizer
                      ? "Meus eventos"
                      : "Explorar eventos"}
                  <span>→</span>
                </button>
              </div>
              <div className="welcome-art">
                ✦<span>✧</span><b>EA</b>
              </div>
            </section>

            <section className="stats">
              <Stat
                label={admin ? "TOTAL DE EVENTOS" : organizer ? "MEUS EVENTOS" : "EVENTOS DISPONÍVEIS"}
                value={admin ? events.length : organizer ? ownEvents.length : events.length}
                icon="▦"
                color="red-bg"
              />
              <Stat
                label={admin ? "INSCRIÇÕES" : organizer ? "INSCRIÇÕES NOS EVENTOS" : "MINHAS INSCRIÇÕES"}
                value={admin || organizer ? visibleRegistrations.length : registrations.length}
                icon="▤"
                color="blue-bg"
              />
              <Stat
                label={admin ? "USUÁRIOS" : organizer ? "CERTIFICADOS" : "MEUS CERTIFICADOS"}
                value={admin ? users.length : certificates.length}
                icon="✧"
                color="gold-bg"
              />
            </section>

            <section className="section-head">
              <div>
                <span className="eyebrow red">
                  {admin ? "ACOMPANHAMENTO" : organizer ? "SEUS EVENTOS" : "FIQUE POR DENTRO"}
                </span>
                <h2>
                  {organizer
                    ? "Eventos sob sua responsabilidade"
                    : "Eventos em destaque"}
                </h2>
              </div>
              <button
                className="text-button"
                onClick={() => setTab(organizer ? "meus_eventos" : "eventos")}
              >
                Ver todos →
              </button>
            </section>

            <EventGrid
              events={(organizer ? ownEvents : events).slice(0, 3)}
              categories={categories}
              registrations={registrations}
              logged={participant}
              onEnroll={enroll}
              canManage={admin || organizer}
              onEdit={openEvent}
              onDelete={deleteEvent}
            />
          </>
        )}

        {(tab === "eventos" || tab === "meus_eventos") && (
          <>
            <section className="section-head">
              <div>
                <span className="eyebrow red">
                  {organizer ? "GESTÃO DE EVENTOS" : "AGENDA ACADÊMICA"}
                </span>
                <h2>
                  {organizer
                    ? "Eventos sob sua responsabilidade"
                    : "Encontre seu próximo evento"}
                </h2>
                <p className="muted">
                  {organizer
                    ? "Cadastre, edite e acompanhe seus eventos."
                    : "Explore as atividades disponíveis na plataforma."}
                </p>
              </div>

              <input
                className="search"
                placeholder="Buscar evento..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </section>

            {(admin || organizer) && (
              <div className="action-bar">
                <button className="primary" onClick={() => openEvent()}>
                  + Cadastrar evento
                </button>
              </div>
            )}

            <EventGrid
              events={tab === "meus_eventos" ? ownEvents : filteredEvents}
              categories={categories}
              registrations={registrations}
              logged={participant}
              onEnroll={enroll}
              canManage={admin || organizer}
              onEdit={openEvent}
              onDelete={deleteEvent}
            />
          </>
        )}

        {tab === "inscricoes" && (
          <>
            <section className="section-head">
              <div>
                <span className="eyebrow red">PARTICIPAÇÃO</span>
                <h2>
                  {participant
                    ? "Minhas inscrições"
                    : "Inscrições dos eventos"}
                </h2>
                <p className="muted">
                  {participant
                    ? "Acompanhe o status das suas participações."
                    : "Consulte e acompanhe as inscrições dos eventos."}
                </p>
              </div>
            </section>

            <div className="table-card">
              <table>
                <thead>
                  <tr>
                    {!participant && <th>PARTICIPANTE</th>}
                    <th>EVENTO</th>
                    <th>STATUS</th>
                    <th>AÇÃO</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRegistrations.map((item) => (
                    <tr key={item.id}>
                      {!participant && (
                        <td>{registrationUserName(item)}</td>
                      )}
                      <td>{eventName(item.evento_id)}</td>
                      <td>
                        <span
                          className={`status ${
                            isCancelled(item.status)
                              ? "cancelada"
                              : isConfirmed(item.status)
                                ? "confirmada"
                                : ""
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="actions-cell">
                        {(admin || organizer) &&
                          !isConfirmed(item.status) &&
                          !isCancelled(item.status) && (
                            <button
                              className="small-button"
                              onClick={() => confirmRegistration(item.id)}
                            >
                              Confirmar
                            </button>
                          )}

                        {(participant || admin) &&
                          !isCancelled(item.status) && (
                            <button
                              className="small-button danger-button"
                              onClick={() => cancelRegistration(item)}
                            >
                              Cancelar
                            </button>
                          )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {!visibleRegistrations.length && (
                <div className="empty">Nenhuma inscrição encontrada.</div>
              )}
            </div>
          </>
        )}

        {tab === "certificados" && (
          <>
            <section className="section-head">
              <div>
                <span className="eyebrow red">CERTIFICAÇÃO</span>
                <h2>Certificados</h2>
                <p className="muted">
                  {participant
                    ? "Consulte seus certificados disponíveis."
                    : "Consulte e gerencie os certificados emitidos."}
                </p>
              </div>

              {(admin || organizer) && (
                <button
                  className="primary"
                  onClick={() => openCertificate()}
                >
                  + Emitir certificado
                </button>
              )}
            </section>

            <div className="table-card">
              <table>
                <thead>
                  <tr>
                    <th>CÓDIGO</th>
                    <th>EVENTO</th>
                    <th>DATA DE EMISSÃO</th>
                    {(admin || organizer) && <th>AÇÃO</th>}
                  </tr>
                </thead>
                <tbody>
                  {certificates.map((item) => {
                    const registration = certificateRegistration(item);
                    return (
                      <tr key={item.id}>
                        <td>{item.codigo}</td>
                        <td>
                          {registration
                            ? eventName(registration.evento_id)
                            : `Inscrição #${item.inscricao_id}`}
                        </td>
                        <td>{moneyDate(item.data_emissao)}</td>
                        {(admin || organizer) && (
                          <td className="actions-cell">
                            <button
                              className="small-button"
                              onClick={() => openCertificate(item)}
                            >
                              Editar
                            </button>
                            <button
                              className="small-button danger-button"
                              onClick={() => deleteCertificate(item)}
                            >
                              Excluir
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {!certificates.length && (
                <div className="empty">Nenhum certificado encontrado.</div>
              )}
            </div>
          </>
        )}

        {tab === "categorias" && admin && (
          <>
            <section className="section-head">
              <div>
                <span className="eyebrow red">CONFIGURAÇÃO</span>
                <h2>Categorias de eventos</h2>
              </div>
              <button className="primary" onClick={() => openCategory()}>
                + Nova categoria
              </button>
            </section>

            <div className="table-card">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>NOME</th>
                    <th>AÇÃO</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((item) => (
                    <tr key={item.id}>
                      <td>{item.id}</td>
                      <td>{item.nome}</td>
                      <td className="actions-cell">
                        <button
                          className="small-button"
                          onClick={() => openCategory(item)}
                        >
                          Editar
                        </button>
                        <button
                          className="small-button danger-button"
                          onClick={() => deleteCategory(item)}
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!categories.length && (
                <div className="empty">Nenhuma categoria cadastrada.</div>
              )}
            </div>
          </>
        )}

        {tab === "organizadores" && admin && (
          <>
            <section className="section-head">
              <div>
                <span className="eyebrow red">GESTÃO DE ACESSO</span>
                <h2>Organizadores</h2>
                <p className="muted">
                  Cadastros que vinculam os usuários aos eventos.
                </p>
              </div>
              <button className="primary" onClick={() => openOrganizer()}>
                + Novo organizador
              </button>
            </section>

            <div className="table-card">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>NOME</th>
                    <th>E-MAIL</th>
                    <th>AÇÃO</th>
                  </tr>
                </thead>
                <tbody>
                  {organizers.map((item) => (
                    <tr key={item.id}>
                      <td>{item.id}</td>
                      <td>{item.nome}</td>
                      <td>{item.email}</td>
                      <td className="actions-cell">
                        <button
                          className="small-button"
                          onClick={() => openOrganizer(item)}
                        >
                          Editar
                        </button>
                        <button
                          className="small-button danger-button"
                          onClick={() => deleteOrganizer(item)}
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!organizers.length && (
                <div className="empty">Nenhum organizador cadastrado.</div>
              )}
            </div>
          </>
        )}

        {tab === "usuarios" && admin && (
          <>
            <section className="section-head">
              <div>
                <span className="eyebrow red">ADMINISTRAÇÃO</span>
                <h2>Usuários do sistema</h2>
                <p className="muted">
                  Gerencie os dados e os perfis de acesso.
                </p>
              </div>
            </section>

            <div className="table-card">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>NOME</th>
                    <th>E-MAIL</th>
                    <th>PERFIL</th>
                    <th>AÇÃO</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((item) => (
                    <tr key={item.id}>
                      <td>{item.id}</td>
                      <td>{item.nome}</td>
                      <td>{item.email}</td>
                      <td>{item.tipo}</td>
                      <td className="actions-cell">
                        <button
                          className="small-button"
                          onClick={() => openUser(item)}
                        >
                          Editar
                        </button>
                        <button
                          className="small-button danger-button"
                          onClick={() => deleteUser(item)}
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!users.length && (
                <div className="empty">Nenhum usuário encontrado.</div>
              )}
            </div>
          </>
        )}

        {loading && (
          <div className="loading">Atualizando informações...</div>
        )}
      </main>

      {modal && (
        <div className="modal-backdrop">
          <form
            className="modal"
            onSubmit={
              modal === "evento"
                ? saveEvent
                : modal === "categoria"
                  ? saveCategory
                  : modal === "organizador"
                    ? saveOrganizer
                    : modal === "usuario"
                      ? saveUser
                      : saveCertificate
            }
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => {
                setModal("");
                setEditingId(null);
                setError("");
              }}
            >
              ×
            </button>

            <span className="eyebrow red">GESTÃO DO SISTEMA</span>

            <h2>
              {modal === "evento"
                ? editingId
                  ? "Editar evento"
                  : "Novo evento"
                : modal === "categoria"
                  ? editingId
                    ? "Editar categoria"
                    : "Nova categoria"
                  : modal === "organizador"
                    ? editingId
                      ? "Editar organizador"
                      : "Novo organizador"
                    : modal === "usuario"
                      ? "Editar usuário"
                      : editingId
                        ? "Editar certificado"
                        : "Emitir certificado"}
            </h2>

            {modal === "evento" && (
              <>
                <Field
                  label="Título"
                  value={eventForm.titulo}
                  onChange={(value) =>
                    setEventForm({ ...eventForm, titulo: value })
                  }
                  required
                />
                <Field
                  label="Descrição"
                  value={eventForm.descricao}
                  onChange={(value) =>
                    setEventForm({ ...eventForm, descricao: value })
                  }
                  required
                  multiline
                />
                <Field
                  label="Data"
                  type="date"
                  value={eventForm.data}
                  onChange={(value) =>
                    setEventForm({ ...eventForm, data: value })
                  }
                  required
                />
                <Field
                  label="Horário"
                  type="time"
                  value={eventForm.horario}
                  onChange={(value) =>
                    setEventForm({ ...eventForm, horario: value })
                  }
                  required
                />
                <Field
                  label="Local"
                  value={eventForm.local}
                  onChange={(value) =>
                    setEventForm({ ...eventForm, local: value })
                  }
                  required
                />

                <label>
                  Categoria
                  <select
                    required
                    value={eventForm.categoria_id}
                    onChange={(event) =>
                      setEventForm({
                        ...eventForm,
                        categoria_id: event.target.value
                      })
                    }
                  >
                    <option value="">Selecione uma categoria</option>
                    {categories.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nome}
                      </option>
                    ))}
                  </select>
                </label>

                {admin && (
                  <label>
                    Organizador responsável
                    <select
                      required
                      value={eventForm.organizador_id}
                      onChange={(event) =>
                        setEventForm({
                          ...eventForm,
                          organizador_id: event.target.value
                        })
                      }
                    >
                      <option value="">Selecione um organizador</option>
                      {organizers.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.nome} — {item.email}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {organizer && (
                  <div className="form-info">
                    Organizador: {organizerRecord?.nome || user.nome}
                  </div>
                )}

                <Field
                  label="Quantidade de vagas"
                  type="number"
                  min="1"
                  value={eventForm.vagas}
                  onChange={(value) =>
                    setEventForm({ ...eventForm, vagas: value })
                  }
                  required
                />
              </>
            )}

            {modal === "categoria" && (
              <Field
                label="Nome da categoria"
                value={categoryForm.nome}
                onChange={(value) => setCategoryForm({ nome: value })}
                required
              />
            )}

            {modal === "organizador" && (
              <>
                <Field
                  label="Nome"
                  value={organizerForm.nome}
                  onChange={(value) =>
                    setOrganizerForm({ ...organizerForm, nome: value })
                  }
                  required
                />
                <Field
                  label="E-mail vinculado ao usuário"
                  type="email"
                  value={organizerForm.email}
                  onChange={(value) =>
                    setOrganizerForm({ ...organizerForm, email: value })
                  }
                  required
                />
                <Field
                  label="Tipo"
                  value={organizerForm.tipo}
                  onChange={(value) =>
                    setOrganizerForm({ ...organizerForm, tipo: value })
                  }
                  required
                />
                <div className="form-info">
                  O e-mail deve ser igual ao e-mail da conta de usuário que
                  terá o perfil de Organizador.
                </div>
              </>
            )}

            {modal === "usuario" && (
              <>
                <Field
                  label="Nome"
                  value={userForm.nome}
                  onChange={(value) =>
                    setUserForm({ ...userForm, nome: value })
                  }
                  required
                />
                <Field
                  label="E-mail"
                  type="email"
                  value={userForm.email}
                  onChange={(value) =>
                    setUserForm({ ...userForm, email: value })
                  }
                  required
                />
                <label>
                  Perfil de acesso
                  <select
                    value={userForm.tipo}
                    onChange={(event) =>
                      setUserForm({ ...userForm, tipo: event.target.value })
                    }
                  >
                    <option value="Participante">Participante</option>
                    <option value="Organizador">Organizador</option>
                    <option value="Administrador">Administrador</option>
                  </select>
                </label>
                <div className="form-info">
                  Esta tela altera nome, e-mail e perfil. A senha não é
                  modificada por esta operação.
                </div>
              </>
            )}

            {modal === "certificado" && (
              <>
                <label>
                  Inscrição confirmada
                  <select
                    required
                    value={certificateForm.inscricao_id}
                    onChange={(event) =>
                      setCertificateForm({
                        ...certificateForm,
                        inscricao_id: event.target.value
                      })
                    }
                  >
                    <option value="">Selecione uma inscrição</option>
                    {visibleRegistrations
                      .filter((item) => isConfirmed(item.status))
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          Inscrição #{item.id} — {eventName(item.evento_id)}
                        </option>
                      ))}
                  </select>
                </label>
                <Field
                  label="Código do certificado"
                  value={certificateForm.codigo}
                  onChange={(value) =>
                    setCertificateForm({
                      ...certificateForm,
                      codigo: value
                    })
                  }
                  required
                />
                <Field
                  label="Data de emissão"
                  type="date"
                  value={certificateForm.data_emissao}
                  onChange={(value) =>
                    setCertificateForm({
                      ...certificateForm,
                      data_emissao: value
                    })
                  }
                  required
                />
                <div className="form-info">
                  A API exige inscrição confirmada e evento já encerrado para
                  emitir o certificado.
                </div>
              </>
            )}

            <button className="primary wide">
              {editingId ? "Salvar alterações" : "Cadastrar"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  min,
  multiline = false
}) {
  return (
    <label>
      {label}
      {multiline ? (
        <textarea
          required={required}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows="3"
        />
      ) : (
        <input
          required={required}
          type={type}
          min={min}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </label>
  );
}

function Stat({ label, value, icon, color }) {
  return (
    <div className="stat">
      <span className={`stat-icon ${color}`}>{icon}</span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

function EventGrid({
  events,
  categories,
  registrations,
  logged,
  onEnroll,
  canManage,
  onEdit,
  onDelete
}) {
  if (!events.length) {
    return (
      <div className="empty">
        Nenhum evento encontrado no momento.
      </div>
    );
  }

  return (
    <div className="event-grid">
      {events.map((event, index) => {
        const registration = registrations.find(
          (item) =>
            String(item.evento_id) === String(event.id)
        );

        const category = categories.find(
          (item) => String(item.id) === String(event.categoria_id)
        );

        return (
          <article className="event-card" key={event.id}>
            <div className={`event-cover cover-${index % 3}`}>
              <span>{category?.nome || "EVENTO ACADÊMICO"}</span>
              <b>
                {String(event.titulo || "EA").slice(0, 2).toUpperCase()}
              </b>
            </div>

            <div className="event-content">
              <div className="event-meta">
                <span>◷ {moneyDate(event.data)}</span>
                <span>⌖ {event.local || "Local a definir"}</span>
              </div>

              <h3>{event.titulo}</h3>
              <p>{event.descricao}</p>

              <div className="event-bottom">
                <small>{event.vagas ?? "—"} vagas</small>

                {logged && !registration && (
                  <button
                    className="small-button"
                    onClick={() => onEnroll(event.id)}
                  >
                    Inscrever-se
                  </button>
                )}

                {logged && registration && (
                  <button className="small-button" disabled>
                    {isCancelled(registration.status)
                      ? "Cancelada"
                      : isConfirmed(registration.status)
                        ? "Confirmado"
                        : "Inscrito"}
                  </button>
                )}

                {canManage && (
                  <div className="event-actions">
                    <button
                      className="small-button"
                      onClick={() => onEdit(event)}
                    >
                      Editar
                    </button>
                    <button
                      className="small-button danger-button"
                      onClick={() => onDelete(event)}
                    >
                      Excluir
                    </button>
                  </div>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export default App;
