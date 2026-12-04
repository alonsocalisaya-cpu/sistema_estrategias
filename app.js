const initial=[
{id:1,title:'Diagnóstico integral',area:'Calidad',start:0,duration:1,status:'done',deliverable:true},
{id:2,title:'Protocolos internos',area:'Calidad',start:1,duration:2,status:'progress',deliverable:true},
{id:3,title:'Documentación',area:'Calidad',start:3,duration:2,status:'pending',deliverable:false},
{id:4,title:'Feedback de calidad',area:'Calidad',start:5,duration:1,status:'pending',deliverable:false},
{id:5,title:'Diseño de solución',area:'Digital',start:1,duration:1,status:'done',deliverable:true},
{id:6,title:'Prototipo funcional',area:'Digital',start:2,duration:1.5,status:'progress',deliverable:true},
{id:7,title:'Desarrollo',area:'Digital',start:3.5,duration:1.5,status:'pending',deliverable:false},
{id:8,title:'Feedback y soporte',area:'Digital',start:5,duration:2.5,status:'pending',deliverable:true},
{id:9,title:'Identidad de marca',area:'Marketing',start:1,duration:1,status:'done',deliverable:true},
{id:10,title:'Perfiles y audiencias',area:'Marketing',start:2,duration:1,status:'progress',deliverable:true},
{id:11,title:'Campañas digitales',area:'Marketing',start:3,duration:2,status:'pending',deliverable:true},
{id:12,title:'Informe de resultados',area:'Marketing',start:6,duration:1,status:'pending',deliverable:false}];
let tasks;
if(window.ORBITA_PROJECT) {
  const data=window.ORBITA_PROJECT;
  tasks=data.elements.map(e=>({id:Number(e.id),type:e.tipo,title:e.nombre,area:e.area,owner:e.responsable,status:e.estado,priority:e.prioridad,deliverable:e.es_entregable,parentId:e.superior_id?Number(e.superior_id):null,start:positionAt(Date.parse(e.inicio)),duration:['milestone','decision','control'].includes(e.tipo)?0:positionAt(Date.parse(e.fin)+DAY_MS)-positionAt(Date.parse(e.inicio)),dependencies:data.dependencies.filter(d=>d.elemento_id===e.id).map(d=>({taskId:Number(d.predecesor_id),outcome:d.condicion}))}));
} else {try{tasks=JSON.parse(localStorage.getItem('orbita-tasks-v1'))||initial}catch{tasks=initial}}
tasks.forEach(t=>{if(![1,2,3].includes(Number(t.priority)))t.priority=t.status==='progress'?1:2});
const areas=window.ORBITA_PROJECT ? ['Sin área',...window.ORBITA_PROJECT.areas.map(item=>item.nombre)] : ['Calidad','Digital','Marketing'];
const classes=window.ORBITA_PROJECT ? Object.fromEntries(areas.map(name=>[name,''])) : {Calidad:'quality',Digital:'digital',Marketing:'marketing'};
const owners=window.ORBITA_PROJECT ? Object.fromEntries(areas.map(name=>[name,''])) : {Calidad:'María Rojas',Digital:'Diego López',Marketing:'Carla Vega'};
const areaColors=Object.fromEntries((window.ORBITA_PROJECT?.areas || []).map(item=>[item.nombre,item.color]));
function areaColor(name){const value=areaColors[name];return /^#[0-9a-f]{6}$/i.test(value||'')?value:'#93a2b6';}
const months=['Dic','Ene','Feb','Mar','Abr','May','Jun','Jul'];
let area='all',status='all',view='overview',sortAscending=false;const taskProgress=t=>ScheduleElements.progress(t,tasks);const $=s=>document.querySelector(s);const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const label=s=>({done:'Completado',progress:'En curso',pending:'Pendiente'}[s]);
async function saveSchedule(list){
  if(!window.ORBITA_PROJECT){localStorage.setItem('orbita-tasks-v1',JSON.stringify(list));return;}
  const payload=list.map((t,order)=>{const rawStart=monthDate(t.start),rawEnd=ScheduleElements.isPoint(t)?rawStart:monthDate(t.start+t.duration)-DAY_MS;return {id:t.id,type:ScheduleElements.typeOf(t),title:t.title,area:t.area,owner:t.owner||'',status:t.status,priority:Number(t.priority)||2,deliverable:!!t.deliverable,parentId:ScheduleElements.parentOf(t),startDate:dateISO(rawStart),endDate:dateISO(rawEnd),dependencies:t.dependencies||[],order};});
  const response=await fetch('/api/projects/'+encodeURIComponent(window.ORBITA_PROJECT.project.id)+'/schedule',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  if(!response.ok)throw Error('No se pudo guardar el cronograma. Revisa la conexión.');
}
async function persist(){try{await saveSchedule(tasks)}catch(error){toast(error.message);throw error}}function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3000)}
function laneLayout(list){const ends=[-1,-1],positions={};list.slice().sort((a,b)=>a.start-b.start).forEach((t,i)=>{let row=i%2;if(ends[row]>t.start){row=ends.findIndex(end=>end<=t.start);if(row<0)row=ends.length}ends[row]=t.start+t.duration;positions[t.id]=row});return {positions,height:Math.max(106,ends.length*38+27)}}
function renderSummary() {
  const filtered = tasks.filter(task => ScheduleElements.typeOf(task) !== 'phase' && !ScheduleElements.isSummary(task,tasks) && (area === 'all' || task.area === area));
  const deliveries = filtered.filter(task => task.deliverable);
  const progress = Math.round(filtered.reduce((sum, task) => sum + taskProgress(task), 0) / (filtered.length || 1));
  $('#side-progress').textContent = progress + '%';
  $('.mini-track span').style.width = progress + '%';
  $('#nav-count').textContent = deliveries.length;
  $('#delivery-count').textContent = deliveries.length;
}
function setView(v) {
  view = v;
  const panelId = v === 'deliverables' ? 'timeline' : ['documentation', 'records'].includes(v) ? 'resource-hub' : v;
  $('.dashboard').classList.toggle('focused', v !== 'overview');
  document.querySelectorAll('.dashboard > .panel').forEach(panel => panel.classList.toggle('visible', panel.id === panelId));
  document.querySelectorAll('[data-nav]').forEach(button => button.classList.toggle('active', button.dataset.nav === v));
  document.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('selected', button.dataset.view === v));
  $('.breadcrumb b').textContent = ({ overview: 'Vista general', timeline: 'Cronograma', deliverables: 'Entregables', flow: 'Flujograma', team: 'Equipo', documentation: 'Documentación', records: 'Registros' })[v];
  if (v === 'timeline' || v === 'deliverables') setScheduleTab(v === 'deliverables' ? 'deliverables' : 'calendar');
  else renderProject();
  if (v === 'documentation' || v === 'records') document.dispatchEvent(new CustomEvent('resources:select-tab', { detail: v }));
  if (v !== 'overview') document.getElementById(panelId).scrollIntoView({ behavior: 'smooth', block: 'start' });
}
document.querySelectorAll('[data-nav],[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.nav||b.dataset.view));$('#area').onchange=e=>{area=e.target.value;render()};document.querySelectorAll('[data-status]').forEach(button => button.onclick = () => { status = button.dataset.status; renderBacklog(); });
document.querySelectorAll('dialog .close').forEach(b=>b.onclick=()=>b.closest('dialog').close());document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d)d.close()}));function openActivity(delivery=false){ScheduleEditor.open({delivery});}
$("#new").onclick=()=>openActivity();
$('#export').onclick=()=>{const hierarchy=ScheduleHierarchy.build(tasks,areas,taskDates);const outline=new Map(hierarchy.map(entry=>[entry.task.id,entry.code]));const rows=[['Código','Elemento','Tipo','Área','Responsable','Inicio','Fin','Duración (días)','Estado','Entregable','Elemento superior','Predecesoras'],...hierarchy.map(entry=>entry.task).filter(t=>area==='all'||t.area===area).map(t=>{const dates=taskDates(t);return [outline.get(t.id),t.title,ScheduleElements.types[ScheduleElements.typeOf(t)].name,t.area,t.owner || owners[t.area],dateISO(dates.start),dateISO(dates.end-DAY_MS),ScheduleElements.isPoint(t)?0:(dates.end-dates.start)/DAY_MS,label(t.status),t.deliverable?'Sí':'No',tasks.find(item=>item.id===ScheduleElements.parentOf(t))?.title || '',(t.dependencies || []).map(dependency=>(tasks.find(item=>item.id===dependency.taskId)?.title || '')+(dependency.outcome?' ('+dependency.outcome+')':'')).join(', ')]})];const csv='\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));const link=document.createElement('a');link.href=url;link.download='orbita-plan-estrategico.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Plan exportado')};$('#notification').onclick=()=>toast(window.ORBITA_PROJECT?'Proyecto conectado a la base local.':'Datos de ejemplo · Los cambios se guardan en este navegador.');
if(window.ORBITA_PROJECT){
 const p=window.ORBITA_PROJECT.project;
 const scheduleControls=document.querySelector('.timeline-controls');
 const areaFilter=document.getElementById('area');
 areaFilter.classList.add('schedule-area-filter');
 areaFilter.innerHTML='<option value="all">Todas las áreas</option>'+areas.map(name=>`<option value="${safe(name)}">${safe(name)}</option>`).join('');
 document.querySelector('.timeline-panel .legend').innerHTML=areas.map(name=>`<span><i class="dot" style="background:${areaColor(name)}"></i>${safe(name)}</span>`).join('');
 scheduleControls.prepend(areaFilter);
 scheduleControls.append(document.getElementById('new'));
 document.querySelector('.toolbar').remove();
 document.querySelector('.page-heading h1').textContent=p.nombre;
 document.querySelector('.page-heading p').textContent=p.descripcion || 'Organiza el cronograma y el flujograma de este proyecto.';
 document.querySelector('.side-project > div').textContent=p.nombre;
 document.querySelector('.side-project > small').textContent='Proyecto activo';
 document.querySelector('.header-right').childNodes[1].textContent=' Base de datos local ';
 document.querySelector('.timeline-panel .tag').textContent='Proyecto';
 document.querySelector('.project-note span:last-child').textContent='┆ Referencia: hoy';
 document.querySelector('.studio-note').textContent='Figuras, decisiones y conectores editables. El flujograma se guarda en este proyecto.';
 document.querySelectorAll('[data-nav="team"],[data-nav="documentation"],[data-nav="records"]').forEach(el=>el.remove()); document.querySelectorAll('#team,#resource-hub').forEach(el=>el.hidden=true);
 const link=document.createElement('a');link.href='/';link.textContent='← Volver a mis proyectos';link.style.cssText='display:block;margin:14px 18px;color:inherit;font-size:12px';document.querySelector('#sidebar nav').after(link);
}
render();

const sidebarToggle = $('#sidebar-toggle');
const compactScreen = window.matchMedia('(max-width: 1050px)');
let sidebarPreference = localStorage.getItem('orbita-sidebar');

function updateSidebar() {
  const collapsed = sidebarPreference === null ? compactScreen.matches : sidebarPreference === 'collapsed';
  const action = collapsed ? 'Expandir menú lateral' : 'Contraer menú lateral';
  document.body.dataset.sidebar = collapsed ? 'collapsed' : 'expanded';
  sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
  sidebarToggle.setAttribute('aria-label', action);
  sidebarToggle.title = action;
  renderProject();

}

sidebarToggle.addEventListener('click', () => {
  sidebarPreference = document.body.dataset.sidebar === 'collapsed' ? 'expanded' : 'collapsed';
  localStorage.setItem('orbita-sidebar', sidebarPreference);
  updateSidebar();
});

compactScreen.addEventListener('change', updateSidebar);
updateSidebar();
