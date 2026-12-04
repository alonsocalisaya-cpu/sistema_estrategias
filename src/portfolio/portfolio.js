import {syncDateFields} from '../ui/date-fields.js';
const $=selector=>document.querySelector(selector);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statuses={planificacion:'Planificación',en_curso:'En curso',en_riesgo:'En riesgo',finalizado:'Finalizado'};
const date=value=>new Date(value+'T00:00:00Z');
const format=value=>new Intl.DateTimeFormat('es-PE',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(date(value));
let projects=[];
function render() {
  const active=projects.filter(p=>p.estado!=='finalizado');
  $('#active-count').textContent=active.length;$('#running-count').textContent=projects.filter(p=>p.estado==='en_curso').length;$('#risk-count').textContent=projects.filter(p=>p.estado==='en_riesgo').length;
  const milestones=projects.filter(p=>p.proximo_hito).sort((a,b)=>a.proximo_hito.fecha.localeCompare(b.proximo_hito.fecha));$('#milestone-count').textContent=milestones.length;
  $('#milestones').innerHTML=milestones.length?milestones.map(p=>`<div class="item"><strong>${escape(p.proximo_hito.nombre)}</strong><span>${escape(p.nombre)} · ${format(p.proximo_hito.fecha)}</span></div>`).join(''):'<p class="empty">Aún no hay hitos próximos registrados.</p>';
  const risks=projects.filter(p=>p.estado==='en_riesgo');$('#alerts').innerHTML=risks.length?risks.map(p=>`<div class="item"><strong>${escape(p.nombre)}</strong><span>Proyecto marcado en riesgo</span></div>`).join(''):'<p class="empty">No hay alertas de proyectos en riesgo.</p>';
  if(!projects.length){$('#chart').innerHTML='<p class="empty">Aún no tienes proyectos. Crea el primero para visualizarlo aquí.</p>';return;}
  const starts=projects.map(p=>date(p.fecha_inicio).getTime()),ends=projects.map(p=>date(p.fecha_fin).getTime());
  const min=new Date(Math.min(...starts)),max=new Date(Math.max(...ends));const begin=Date.UTC(min.getUTCFullYear(),min.getUTCMonth(),1),end=Date.UTC(max.getUTCFullYear(),max.getUTCMonth()+1,1),span=end-begin;
  let months='';for(let y=min.getUTCFullYear(),m=min.getUTCMonth();Date.UTC(y,m,1)<end;m++){const x=(Date.UTC(y,m,1)-begin)/span*100;months+=`<span style="left:${Math.min(95,x+2)}%">${new Intl.DateTimeFormat('es-PE',{month:'short',year:'2-digit',timeZone:'UTC'}).format(new Date(Date.UTC(y,m,1)))}</span>`;}
  const now=Date.now(),today=(now-begin)/span*100;
  $('#chart').innerHTML=`<div class="chart-scroll"><div class="timeline"><div class="timeline-head"><span>Proyecto</span><span>Estado</span><div class="months">${months}</div></div>${projects.map(p=>{const left=(date(p.fecha_inicio)-begin)/span*100,width=Math.max(.4,(date(p.fecha_fin)-date(p.fecha_inicio)+86400000)/span*100);return `<div class="project-row"><div class="project-name"><a href="/project?id=${encodeURIComponent(p.id)}">${escape(p.nombre)} ↗</a><small>${escape(p.responsable||'Sin responsable')} · ${format(p.fecha_inicio)} — ${format(p.fecha_fin)}</small></div><div><span class="badge ${escape(p.estado)}">${escape(statuses[p.estado]||p.estado)}</span></div><div class="track"><div class="bar" style="left:${left}%;width:${width}%" title="Avance ${p.avance}%"><span style="width:${p.avance}%"></span></div>${today>=0&&today<=100?`<div class="today" style="left:${today}%" title="Hoy"></div>`:''}</div></div>`;}).join('')}</div></div>`;
}
async function load(){try{const response=await fetch('/api/projects');if(!response.ok)throw Error();projects=await response.json();$('#notice').textContent='Datos guardados en PostgreSQL local.';render();}catch{$('#notice').textContent='No se pudo conectar con la base de datos local. Revisa que PostgreSQL esté activo.';}}
const dialog=$('#create-dialog'),form=$('#create-form');$('#open-create').onclick=()=>{form.reset();$('#form-error').textContent='';dialog.showModal();syncDateFields(form);};dialog.querySelector('.close').onclick=()=>dialog.close();dialog.querySelector('.cancel').onclick=()=>dialog.close();
form.onsubmit=async event=>{event.preventDefault();const button=form.querySelector('[type=submit]');button.disabled=true;try{const data=Object.fromEntries(new FormData(form));const response=await fetch('/api/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await response.json();if(!response.ok)throw Error(result.error);dialog.close();await load();}catch(error){$('#form-error').textContent=error.message||'No se pudo guardar el proyecto.';}finally{button.disabled=false;}};
load();
