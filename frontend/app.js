const API = "https://sistemaeventosacademicos-production.up.railway.app";
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
let token = localStorage.getItem("ea_token") || "";
let currentUser = null, events = [], categories = [], registrations = [], organizers = [], users = [];
const role = () => (currentUser?.tipo || "").toLowerCase();
const isAdmin = () => role() === "administrador";
const isOrganizer = () => role() === "organizador";
const isParticipant = () => role() === "participante";
const esc = (v="") => String(v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dateBR = v => { if(!v) return "Data a definir"; const [y,m,d]=String(v).slice(0,10).split("-"); return `${d}/${m}/${y}`; };
function toast(msg, bad=false){const el=$("#toast");el.textContent=msg;el.className="toast show"+(bad?" error":"");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.className="toast",3600);}
async function api(path, options={}){
  const headers={"Content-Type":"application/json",...(options.headers||{})};
  if(token) headers.Authorization=`Bearer ${token}`;
  const res=await fetch(API+path,{...options,headers});
  const raw=await res.text(); let data=null; try{data=raw?JSON.parse(raw):null}catch{data=raw}
  if(!res.ok){if(res.status===401 && token){logout(false);showAuth();}const detail=data?.detail||data?.mensagem||`Erro HTTP ${res.status}`;throw new Error(typeof detail==="string"?detail:JSON.stringify(detail));}
  return data;
}
function showAuth(){ $("#authView").hidden=false;$("#appView").hidden=true; }
function showApp(){ $("#authView").hidden=true;$("#appView").hidden=false; }
function logout(notify=true){token="";currentUser=null;localStorage.removeItem("ea_token");if(notify)toast("Você saiu do sistema.");showAuth();}
function setAuthTab(tab){$$(".auth-tab").forEach(b=>b.classList.toggle("active",b.dataset.auth===tab));$("#loginForm").hidden=tab!=="login";$("#registerForm").hidden=tab!=="register";}
$$(".auth-tab").forEach(b=>b.addEventListener("click",()=>setAuthTab(b.dataset.auth)));
$("#formLogin").addEventListener("submit",async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));try{const r=await api("/auth/login",{method:"POST",body:JSON.stringify(d)});token=r.access_token;localStorage.setItem("ea_token",token);await startApp();toast("Login realizado com sucesso!");}catch(err){toast(err.message,true);}});
$("#formRegister").addEventListener("submit",async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));try{await api("/auth/register",{method:"POST",body:JSON.stringify(d)});toast("Conta criada! Faça login para continuar.");e.currentTarget.reset();setAuthTab("login");$("#formLogin [name=email]").value=d.email;}catch(err){toast(err.message,true);}});
$("#logoutBtn").addEventListener("click",()=>logout());
async function startApp(){
  currentUser=await api("/me");
  $("#userName").textContent=currentUser.nome;$("#welcomeName").textContent=currentUser.nome.split(" ")[0];
  $("#userRole").textContent=currentUser.tipo;$("#avatar").textContent=currentUser.nome.trim().charAt(0).toUpperCase();
  $$(".admin-only").forEach(el=>el.hidden=!isAdmin());
  $$(".admin-organizer-only").forEach(el=>el.hidden=!(isAdmin()||isOrganizer()));
  $("#registrationHeading").textContent=isAdmin()?"Todas as inscrições":isOrganizer()?"Inscrições dos meus eventos":"Minhas inscrições";
  showApp();
  await refreshData();
  if(isOrganizer() && !organizers.some(o=>o.email?.toLowerCase()===currentUser.email.toLowerCase())){
    $("#organizerName").value=currentUser.nome;$("#organizerEmail").value=currentUser.email;$("#organizerDialog").showModal();
  }
}
async function refreshData(){
  const jobs=[api("/eventos"),api("/categorias")];
  if(token){jobs.push(api("/inscricoes"));jobs.push(api("/organizadores"));}
  const result=await Promise.all(jobs);
  events=result[0]||[];categories=result[1]||[];registrations=result[2]||[];organizers=result[3]||[];
  if(isAdmin()){try{users=await api("/usuarios");}catch{users=[];}}
  renderAll();
}
function categoryName(id){return categories.find(c=>c.id===id)?.nome||"Geral";}
function organizerName(id){return organizers.find(o=>o.id===id)?.nome||"Organizador";}
function eventById(id){return events.find(e=>e.id===id);}
function renderAll(){renderStats();renderEventCards();renderRegistrations();renderCategories();fillFilters();renderFeatured();}
function renderStats(){
  $("#statEvents").textContent=events.length;
  $("#statRegistrations").textContent=registrations.length;
  $("#statConfirmed").textContent=registrations.filter(r=>r.status==="Confirmada").length;
}
function card(e){
  const mine=registrations.some(r=>r.evento_id===e.id && r.usuario_id===currentUser?.id);
  const day=e.data?String(e.data).slice(8,10):"—",month=e.data?String(e.data).slice(5,7):"";
  const action=isParticipant()?(mine?'<button class="btn btn-disabled" disabled>Inscrito</button>':`<button class="btn btn-primary" data-enroll="${e.id}">Inscrever-se <span>→</span></button>`):"";
  return `<article class="event-card"><div class="event-cover cover-${(e.id||1)%4}"><span class="cover-tag">${esc(categoryName(e.categoria_id))}</span><div class="date-tile"><b>${esc(day)}</b><small>${esc(month)}</small></div><span class="cover-symbol">${["✦","◈","✧","◎"][(e.id||1)%4]}</span></div><div class="event-info"><div class="event-meta"><span>◷ ${esc(e.horario||"")}</span><span>♧ ${Number(e.vagas)||0} vagas</span></div><h3>${esc(e.titulo)}</h3><p>${esc(e.descricao||"")}</p><div class="event-location">⌖ ${esc(e.local)}</div><div class="event-bottom"><span class="organizer-name">${esc(organizerName(e.organizador_id))}</span>${action}</div></div></article>`;
}
function renderEventCards(){
  const q=($("#eventSearch")?.value||"").toLowerCase(),cat=$("#categoryFilter")?.value||"";
  const list=events.filter(e=>(!cat||String(e.categoria_id)===cat)&&[e.titulo,e.descricao,e.local].join(" ").toLowerCase().includes(q)).sort((a,b)=>String(a.data).localeCompare(String(b.data)));
  $("#allEvents").innerHTML=list.length?list.map(card).join(""):'<div class="empty-state">Nenhum evento encontrado com esses filtros.</div>';
  $("#allEvents").querySelectorAll("[data-enroll]").forEach(b=>b.addEventListener("click",()=>enroll(Number(b.dataset.enroll))));
}
function renderFeatured(){
  const upcoming=events.filter(e=>e.data>=new Date().toISOString().slice(0,10)).sort((a,b)=>a.data.localeCompare(b.data)).slice(0,3);
  $("#featuredEvents").innerHTML=upcoming.length?upcoming.map(card).join(""):'<div class="empty-state">Ainda não há eventos futuros cadastrados.</div>';
  $("#featuredEvents").querySelectorAll("[data-enroll]").forEach(b=>b.addEventListener("click",()=>enroll(Number(b.dataset.enroll))));
}
async function enroll(eventId){
  try{await api("/inscricoes",{method:"POST",body:JSON.stringify({usuario_id:currentUser.id,evento_id:eventId,status:"Pendente"})});toast("Inscrição realizada! Ela está pendente de confirmação.");await refreshData();}
  catch(err){toast(err.message,true);}
}
function renderRegistrations(){
  const rows=registrations.map(r=>{
    const ev=eventById(r.evento_id);const person=users.find(u=>u.id===r.usuario_id);
    const statusClass=r.status==="Confirmada"?"success":r.status==="Cancelada"?"muted":"warning";
    let action="";
    if((isAdmin()||isOrganizer())&&r.status==="Pendente")action=`<button class="table-action" data-confirm="${r.id}">Confirmar</button>`;
    else if((isParticipant()&&r.status==="Pendente")|| (isAdmin()&&r.status==="Pendente"))action=`<button class="table-action danger-text" data-cancel="${r.id}">Cancelar</button>`;
    return `<tr><td><b>${esc(ev?.titulo||"Evento #"+r.evento_id)}</b><small>${esc(ev?dateBR(ev.data):"")}</small></td><td>${esc(person?.nome||(r.usuario_id===currentUser.id?currentUser.nome:"Usuário #"+r.usuario_id))}</td><td><span class="status ${statusClass}">${esc(r.status)}</span></td><td>${action||"—"}</td></tr>`;
  });
  $("#registrationRows").innerHTML=rows.length?rows.join(""):'<tr><td colspan="4" class="empty-cell">Nenhuma inscrição encontrada.</td></tr>';
  $$("[data-confirm]").forEach(b=>b.addEventListener("click",()=>confirmRegistration(Number(b.dataset.confirm))));
  $$("[data-cancel]").forEach(b=>b.addEventListener("click",()=>cancelRegistration(Number(b.dataset.cancel))));
}
async function confirmRegistration(id){try{await api(`/inscricoes/${id}/confirmar`,{method:"PATCH"});toast("Inscrição confirmada.");await refreshData();}catch(e){toast(e.message,true);}}
async function cancelRegistration(id){const r=registrations.find(x=>x.id===id);if(!r)return;if(!confirm("Deseja cancelar esta inscrição?"))return;try{await api(`/inscricoes/${id}`,{method:"PUT",body:JSON.stringify({...r,status:"Cancelada"})});toast("Inscrição cancelada.");await refreshData();}catch(e){toast(e.message,true);}}
function fillFilters(){
  const opts=categories.map(c=>`<option value="${c.id}">${esc(c.nome)}</option>`).join("");
  $("#categoryFilter").innerHTML='<option value="">Todas as categorias</option>'+opts;
  $("#eventCategory").innerHTML=opts;
  const orgs=isOrganizer()?organizers.filter(o=>o.email?.toLowerCase()===currentUser.email.toLowerCase()):organizers;
  $("#eventOrganizer").innerHTML=orgs.map(o=>`<option value="${o.id}">${esc(o.nome)} — #${o.id}</option>`).join("");
  $("#organizerField").hidden=isOrganizer();
}
function renderCategories(){
  $("#categoryRows").innerHTML=categories.length?categories.map(c=>`<tr><td>${c.id}</td><td><b>${esc(c.nome)}</b></td><td><button class="table-action danger-text" data-delcat="${c.id}">Excluir</button></td></tr>`).join(""):'<tr><td colspan="3" class="empty-cell">Nenhuma categoria cadastrada.</td></tr>';
  $$("[data-delcat]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("Excluir esta categoria?"))return;try{await api(`/categorias/${b.dataset.delcat}`,{method:"DELETE"});toast("Categoria excluída.");await refreshData();}catch(e){toast(e.message,true);}}));
}
$("#eventSearch").addEventListener("input",renderEventCards);$("#categoryFilter").addEventListener("change",renderEventCards);
$("#newEventBtn").addEventListener("click",async()=>{
  if(!categories.length){toast("Cadastre uma categoria antes de criar um evento.",true);return;}
  if(isOrganizer()&&!organizers.some(o=>o.email?.toLowerCase()===currentUser.email.toLowerCase())){$("#organizerDialog").showModal();return;}
  fillFilters();$("#eventDialog").showModal();
});
$("#eventForm").addEventListener("submit",async e=>{
  e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));f.categoria_id=Number(f.categoria_id);f.organizador_id=Number(f.organizador_id);f.vagas=Number(f.vagas);
  if(isOrganizer()){const mine=organizers.find(o=>o.email?.toLowerCase()===currentUser.email.toLowerCase());if(!mine){toast("Cadastre seu perfil de organizador primeiro.",true);return;}f.organizador_id=mine.id;}
  try{await api("/eventos",{method:"POST",body:JSON.stringify(f)});$("#eventDialog").close();e.currentTarget.reset();toast("Evento cadastrado com sucesso!");await refreshData();}catch(err){toast(err.message,true);}
});
$("#categoryForm").addEventListener("submit",async e=>{e.preventDefault();const nome=new FormData(e.currentTarget).get("nome");try{await api("/categorias",{method:"POST",body:JSON.stringify({nome})});e.currentTarget.reset();toast("Categoria adicionada.");await refreshData();}catch(err){toast(err.message,true);}});
$("#organizerForm").addEventListener("submit",async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));f.tipo="Organizador";try{await api("/organizadores",{method:"POST",body:JSON.stringify(f)});$("#organizerDialog").close();toast("Perfil de organizador criado.");await refreshData();}catch(err){toast(err.message,true);}});
$$("[data-close]").forEach(b=>b.addEventListener("click",()=>$("#"+b.dataset.close).close()));
function go(page){
  $$(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${page}`));
  $$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  const titles={dashboard:"Visão geral",events:"Eventos",registrations:"Inscrições",categories:"Categorias"};
  $("#pageTitle").textContent=titles[page]||"Painel";$("#crumb").textContent=(titles[page]||"Painel").toUpperCase();
}
$("#mainNav").addEventListener("click",e=>{const b=e.target.closest("[data-page]");if(b)go(b.dataset.page);});
$$("[data-goto]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.goto)));
async function init(){
  if(!token){showAuth();return;}
  try{await startApp();}catch(e){logout(false);showAuth();toast("Faça login para continuar.",true);}
}
init();
