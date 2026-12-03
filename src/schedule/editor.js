const ScheduleEditor = (() => {
  let editingId = null, editing = false;
  let removedSnapshot = null, removedAfter = null;
  const dialog = document.createElement('dialog');
  dialog.id = 'schedule-editor'; dialog.className = 'schedule-editor';
  dialog.setAttribute('aria-labelledby','schedule-editor-title');
  dialog.innerHTML = `
    <header><div><small>PLAN ESTRATÉGICO</small><h2 id="schedule-editor-title">Añadir elemento</h2></div><button type="button" data-close aria-label="Cerrar editor del cronograma">×</button></header>
    <form id="schedule-element-form">
      <div class="form-grid"><label>Tipo de elemento<select name="type">${Object.entries(ScheduleElements.types).map(([key,value])=>`<option value="${key}">${value.name}</option>`).join('')}</select></label><label>Área<select name="area">${areas.map(value=>`<option>${value}</option>`).join('')}</select></label></div>
      <label>Nombre<input name="title" required maxlength="120" placeholder="Ej. Aprobación del prototipo"></label>
      <div class="form-grid"><label>Responsable<input name="owner" maxlength="100" placeholder="Nombre del responsable"></label><label>Fase<select name="phaseId"><option value="">Sin fase</option></select></label></div>
      <div class="form-grid"><label>Fecha de inicio<input name="startDate" type="date" min="2025-12-01" max="2026-07-31" required></label><label data-end-field>Fecha de fin (incluida)<input name="endDate" type="date" min="2025-12-01" max="2026-07-31" required></label></div>
      <p class="schedule-help" data-date-help></p>
      <div class="form-grid"><label>Estado<select name="status"><option value="pending">Pendiente</option><option value="progress">En curso</option><option value="done">Completado</option></select></label><label>Prioridad<select name="priority"><option value="1">Alta</option><option value="2" selected>Media</option><option value="3">Baja</option></select></label></div>
      <label class="schedule-check"><input name="deliverable" type="checkbox"> Incluir en entregables</label>
      <fieldset><legend>Depende de</legend><p class="schedule-help">El elemento comienza al finalizar sus predecesoras. Para decisiones, puedes indicar la condición de salida.</p><div class="schedule-dependencies"></div></fieldset>
      <p class="schedule-error" role="alert"></p><div class="schedule-form-actions"><button type="button" class="button secondary" data-delete hidden>Eliminar elemento</button><button type="button" class="button secondary" data-close>Cancelar</button><button type="submit" class="button primary">Guardar elemento</button></div>
    </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form'), fields = form.elements;
  form.querySelectorAll('label').forEach(label=>{
    const input=label.querySelector('input,select');
    if(input) input.setAttribute('aria-label',label.firstChild.textContent.trim());
  });
  dialog.querySelectorAll('[data-close]').forEach(button=>button.onclick=()=>dialog.close());
  function phases(value = '') {
    fields.phaseId.innerHTML = '<option value="">Sin fase</option>'+tasks.filter(task=>ScheduleElements.typeOf(task)==='phase' && task.area===fields.area.value && task.id!==editingId).map(task=>`<option value="${task.id}">${safe(task.title)}</option>`).join('');
    fields.phaseId.value = value;
  }
  function typeChanged() {
    const type=fields.type.value, point=ScheduleElements.types[type].point;
    const task=tasks.find(task=>task.id===editingId);
    const summary=type==='phase' && task && ScheduleElements.childrenOf(task,tasks).length>0;
    form.querySelector('[data-end-field]').hidden=point;
    fields.endDate.required=!point; fields.endDate.disabled=point || summary;
    fields.startDate.disabled=summary;
    fields.phaseId.disabled=type==='phase';
    fields.deliverable.disabled=type==='phase';
    form.querySelector('[data-date-help]').textContent=summary?'Las fechas y el avance se calculan a partir de los elementos de esta fase.':point?'Este elemento ocurre en una fecha puntual y no tiene duración.':'La duración se calcula en días calendario. Puedes ajustar después la barra en el cronograma.';
  }
  function open({id=null,delivery=false}={}) {
    const task=tasks.find(task=>task.id===Number(id)); editingId=task?.id || null;
    form.reset(); form.querySelector('.schedule-error').textContent=''; form.querySelector('[data-delete]').hidden=!task;
    fields.type.value=task?ScheduleElements.typeOf(task):'activity';
    fields.area.value=task?.area || (area==='all'?'Calidad':area);
    fields.title.value=task?.title || '';
    fields.owner.value=task?.owner || owners[fields.area.value];
    fields.status.value=task?.status || 'pending'; fields.priority.value=task?.priority || 2;
    fields.deliverable.checked=task?.deliverable || delivery;
    const dates=task?taskDates(task):{start:PLAN_START,end:PLAN_START+DAY_MS};
    fields.startDate.value=dateISO(dates.start); fields.endDate.value=dateISO(dates.end-DAY_MS);
    phases(String(task?.phaseId || '')); typeChanged();
    dialog.querySelector('h2').textContent=task?'Editar elemento':delivery?'Añadir entregable':'Añadir elemento';
    form.querySelector('.schedule-dependencies').innerHTML=tasks.filter(item=>item.id!==editingId).map(item=>{
      const dependency=task?.dependencies?.find(dep=>dep.taskId===item.id), decision=ScheduleElements.typeOf(item)==='decision';
      return `<div class="schedule-dependency-option"><label class="schedule-check"><input type="checkbox" name="dependency" value="${item.id}" ${dependency?'checked':''}> ${safe(item.title)} <small>${ScheduleElements.types[ScheduleElements.typeOf(item)].name}</small></label>${decision?`<input data-outcome="${item.id}" aria-label="Condición de ${safe(item.title)}" placeholder="Ej. Aprobado / Requiere ajustes" maxlength="40" value="${safe(dependency?.outcome || '')}">`:''}</div>`;
    }).join('') || '<p class="schedule-help">Todavía no hay otros elementos.</p>';
    dialog.showModal(); fields.title.focus();
  }
  fields.type.onchange=typeChanged;
  fields.area.onchange=()=>{phases(); if(!editingId) fields.owner.value=owners[fields.area.value];};
  form.onsubmit=event=>{
    event.preventDefault();
    try {
      const old=tasks.find(task=>task.id===editingId), point=ScheduleElements.types[fields.type.value].point;
      const start=Date.parse(fields.startDate.value), end=point?start+DAY_MS:Date.parse(fields.endDate.value)+DAY_MS;
      const candidate={...old,id:old?.id || Date.now(),type:fields.type.value,title:fields.title.value.trim(),area:fields.area.value,owner:fields.owner.value.trim(),status:fields.status.value,priority:Number(fields.priority.value),deliverable:fields.type.value!=='phase' && fields.deliverable.checked,start:positionAt(start),duration:point?0:positionAt(end)-positionAt(start),phaseId:fields.type.value!=='phase' && fields.phaseId.value?Number(fields.phaseId.value):null,dependencies:Array.from(form.querySelectorAll('[name="dependency"]:checked')).map(input=>({taskId:Number(input.value),outcome:form.querySelector(`[data-outcome="${input.value}"]`)?.value.trim() || ''}))};
      ScheduleElements.assertValid(candidate,tasks,(item,list)=>datesForSchedule(item,list),{start:PLAN_START,end:PLAN_END});
      const next=old?tasks.map(task=>task.id===old.id?candidate:task):[...tasks,candidate];
      localStorage.setItem('orbita-tasks-v1',JSON.stringify(next)); tasks=next;
      render(); dialog.close(); toast(old?'Elemento actualizado':'Elemento añadido al cronograma');
    } catch(error) { form.querySelector('.schedule-error').textContent=error.message; }
  };
  const restore=document.createElement('button'); restore.type='button'; restore.className='button secondary'; restore.textContent='Deshacer eliminación'; restore.hidden=true;
  restore.onclick=()=>{
    if(JSON.stringify(tasks)!==removedAfter){restore.hidden=true;toast('El plan cambió después de eliminar. No se sobrescribieron los cambios.');return;}
    try{localStorage.setItem('orbita-tasks-v1',JSON.stringify(removedSnapshot));tasks=removedSnapshot;restore.hidden=true;render();toast('Elemento recuperado');}catch(error){toast('No se pudo recuperar el elemento.');}
  };
  form.querySelector('[data-delete]').onclick=()=>{
    try{
      const next=tasks.filter(task=>task.id!==editingId).map(task=>({...task,phaseId:task.phaseId===editingId?null:task.phaseId,dependencies:task.dependencies?.filter(dependency=>dependency.taskId!==editingId)}));
      localStorage.setItem('orbita-tasks-v1',JSON.stringify(next));removedSnapshot=structuredClone(tasks);tasks=next;removedAfter=JSON.stringify(tasks);restore.hidden=false;render();dialog.close();toast('Elemento retirado. Puedes deshacer la eliminación.');
    }catch(error){form.querySelector('.schedule-error').textContent='No se pudo guardar la eliminación.';}
  };
  function toggleEditing() {
    editing=!editing; document.querySelector('.timeline-panel').classList.toggle('schedule-editing',editing);
    document.getElementById('schedule-edit-toggle').textContent=editing?'✓ Edición activada':'Editar cronograma';
    document.getElementById('schedule-edit-toggle').setAttribute('aria-pressed',String(editing));
  }
  const controls=document.querySelector('.timeline-controls');
  const edit=document.createElement('button'); edit.type='button'; edit.id='schedule-edit-toggle'; edit.className='button secondary'; edit.textContent='Editar cronograma'; edit.setAttribute('aria-pressed','false'); edit.onclick=toggleEditing;
  const add=document.createElement('button'); add.type='button'; add.className='button primary'; add.textContent='+ Añadir elemento'; add.onclick=()=>open();
  controls.append(edit,add,restore);
  const legend=document.createElement('span'); legend.textContent='▬ Actividad · ◆ Hito · ◇ Decisión · ✓ Control · ▰ Fase. Activa edición para arrastrar o abrir con doble clic.';
  document.querySelector('.project-note').append(legend);
  document.getElementById('new').innerHTML='+ Añadir elemento';
  document.getElementById('gantt').addEventListener('dblclick',event=>{const target=event.target.closest('[data-task]'); if(editing && target) open({id:target.dataset.task});});
  document.getElementById('gantt').addEventListener('click',event=>{const button=event.target.closest('[data-edit-schedule]'); if(button) open({id:button.dataset.editSchedule});});
  return {open,get editing(){return editing;}};
})();
