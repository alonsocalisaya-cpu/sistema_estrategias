(() => {
  const gantt=document.getElementById('gantt');
  let drag=null;
  const undo=document.createElement('button'); undo.type='button'; undo.className='button secondary'; undo.textContent='Deshacer ajuste'; undo.disabled=true;
  document.querySelector('.timeline-controls').append(undo);
  let previous=null, after=null;
  undo.onclick=()=>{
    if (JSON.stringify(tasks)!==after) { undo.disabled=true; toast('El plan cambió después del ajuste. Edítalo desde su panel.'); return; }
    try { localStorage.setItem('orbita-tasks-v1',JSON.stringify(previous)); tasks=previous; undo.disabled=true; render(); toast('Ajuste deshecho'); }
    catch { toast('No se pudo guardar el cambio.'); }
  };
  const message=document.createElement('span'); message.id='schedule-drag-status'; message.setAttribute('role','status'); document.querySelector('.project-note').append(message);
  function reset() { if (!drag) return; drag=null; message.textContent=''; renderProject(); }
  gantt.addEventListener('pointerdown',event=>{
    if (!ScheduleEditor.editing || event.button!==0) return;
    const group=event.target.closest('.schedule-element'); if(!group) return;
    const task=tasks.find(task=>task.id===Number(group.dataset.task));
    const children=ScheduleElements.typeOf(task)==='phase'?ScheduleElements.childrenOf(task,tasks):[];
    const dates=taskDates(task);
    drag={id:task.id,group,startX:event.clientX,ppd:Number(group.dataset.ppd),dates,resize:!!event.target.closest('[data-resize]'),ids:children.length?children.map(child=>child.id):[task.id],delta:0,moved:false};
    gantt.setPointerCapture(event.pointerId);
  });
  gantt.addEventListener('pointermove',event=>{
    if (!drag) return;
    if (!drag.moved && Math.abs(event.clientX-drag.startX)<4) return;
    drag.moved=true;
    const minimum=drag.resize?Math.ceil((drag.dates.start+DAY_MS-drag.dates.end)/DAY_MS):Math.ceil((PLAN_START-drag.dates.start)/DAY_MS);
    const maximum=Math.floor((PLAN_END-drag.dates.end)/DAY_MS);
    drag.delta=Math.max(minimum,Math.min(maximum,Math.round((event.clientX-drag.startX)/drag.ppd)));
    const dx=drag.delta*drag.ppd;
    if(drag.resize) {
      const width=(drag.dates.end-drag.dates.start)/DAY_MS*drag.ppd+dx;
      drag.group.querySelector('.project-bar-base').setAttribute('width',width);
      drag.group.querySelector('.project-bar-fill').setAttribute('width',width*taskProgress(tasks.find(task=>task.id===drag.id))/100);
    } else {
      for(const id of [...drag.ids,drag.id]) gantt.querySelector(`.schedule-element[data-task="${id}"]`)?.setAttribute('transform',`translate(${dx} 0)`);
    }
    message.textContent=drag.resize?`Fin: ${dateShort(drag.dates.end+drag.delta*DAY_MS-DAY_MS)}`:`Inicio: ${dateShort(drag.dates.start+drag.delta*DAY_MS)}`;
  });
  gantt.addEventListener('pointerup',event=>{
    if (!drag) return;
    const current=drag; drag=null; message.textContent='';
    if(gantt.hasPointerCapture(event.pointerId)) gantt.releasePointerCapture(event.pointerId);
    if(!current.moved || !current.delta) { if(current.moved)renderProject(); return; }
    try {
      const next=tasks.map(task=>{
        if(!current.ids.includes(task.id)) return task;
        const dates=taskDates(task),start=current.resize?dates.start:dates.start+current.delta*DAY_MS,end=dates.end+current.delta*DAY_MS;
        return {...task,start:positionAt(start),duration:ScheduleElements.isPoint(task)?0:positionAt(end)-positionAt(start)};
      });
      for(const id of current.ids) ScheduleElements.assertValid(next.find(task=>task.id===id),next,(task,list)=>datesForSchedule(task,list),{start:PLAN_START,end:PLAN_END});
      localStorage.setItem('orbita-tasks-v1',JSON.stringify(next));
      previous=structuredClone(tasks); tasks=next; after=JSON.stringify(tasks); undo.disabled=false;
      render(); toast('Fechas actualizadas');
    } catch(error) { renderProject(); toast(error.message); }
  });
  gantt.addEventListener('pointercancel',reset);
  document.addEventListener('keydown',event=>{if(event.key==='Escape')reset();});
  window.addEventListener('blur',reset);
})();
