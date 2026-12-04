const ScheduleElements = (() => {
  const types = {
    activity: { name: 'Actividad', icon: '▬', point: false },
    milestone: { name: 'Hito', icon: '◆', point: true },
    decision: { name: 'Decisión', icon: '?', point: true },
    control: { name: 'Control / revisión', icon: '✓', point: true },
    phase: { name: 'Fase', icon: '▰', point: false },
  };
  const typeOf = task => types[task.type] ? task.type : 'activity';
  const isPoint = task => types[typeOf(task)].point;
  const parentOf = task => Object.hasOwn(task,'parentId') ? task.parentId : task.phaseId || null;
  const canContain = task => ['phase','activity'].includes(typeOf(task));
  const childrenOf = (task, list) => list.filter(child => parentOf(child) === task.id && child.id !== task.id);
  const isSummary = (task, list) => childrenOf(task,list).length > 0;
  function descendantsOf(task, list) {
    const children=new Map();
    for(const child of list) {
      const parent=parentOf(child);
      if(!children.has(parent)) children.set(parent,[]);
      children.get(parent).push(child);
    }
    const result=[], seen=new Set([task.id]), pending=[...(children.get(task.id) || [])];
    while(pending.length) {
      const child=pending.pop(); if(seen.has(child.id)) continue;
      seen.add(child.id); result.push(child); pending.push(...(children.get(child.id) || []));
    }
    return result;
  }
  function leavesOf(task,list) {
    const parentIds=new Set(list.map(parentOf));
    return descendantsOf(task,list).filter(child=>!parentIds.has(child.id));
  }
  function dates(task, list, rawDates, day) {
    const leaves=leavesOf(task,list);
    if(leaves.length) {
      const ranges=leaves.map(child=>{const range=rawDates(child);return {start:range.start,end:isPoint(child)?range.start+day:range.end};});
      return {start:Math.min(...ranges.map(range=>range.start)),end:Math.max(...ranges.map(range=>range.end))};
    }
    const range=rawDates(task);
    return {start:range.start,end:isPoint(task)?range.start+day:range.end};
  }
  function progress(task,list) {
    const leaves=leavesOf(task,list), value=item=>item.status==='done'?100:item.status==='progress'?50:0;
    return leaves.length?Math.round(leaves.reduce((sum,child)=>sum+value(child),0)/leaves.length):value(task);
  }
  function assertValid(candidate, list, getDates, range) {
    if (!candidate.title.trim() || candidate.title.length > 120) throw Error('Escribe un nombre de hasta 120 caracteres.');
    if ((candidate.type !== undefined && !types[candidate.type]) || !(globalThis.ORBITA_PROJECT ? ['Sin área',...globalThis.ORBITA_PROJECT.areas.map(item=>item.nombre)] : ['Calidad','Digital','Marketing']).includes(candidate.area)) throw Error('Selecciona un tipo y un área válidos.');
    if (!Number.isFinite(candidate.start) || !Number.isFinite(candidate.duration) || candidate.duration < 0 || (!isPoint(candidate) && candidate.duration <= 0)) throw Error('Revisa las fechas del elemento.');
    const updated = [...list.filter(task => task.id !== candidate.id), candidate];
    const byParentId=new Map(updated.map(task=>[task.id,task]));
    for(const task of updated) {
      const seen=new Set([task.id]); let current=task;
      while(parentOf(current)) {
        const parent=byParentId.get(parentOf(current));
        if(!parent || !canContain(parent) || parent.area!==task.area) throw Error('El elemento superior debe ser una fase o actividad de la misma área.');
        if(seen.has(parent.id)) throw Error('La jerarquía forma un ciclo. No puedes colocar un elemento dentro de sí mismo o de sus descendientes.');
        seen.add(parent.id); current=parent;
      }
      if(isPoint(task) && isSummary(task,updated)) throw Error('Un hito, decisión o control no puede contener subtareas. Reasigna primero sus elementos.');
    }
    const visiting = new Set(), visited = new Set(), byId = new Map(updated.map(task => [task.id, task]));
    function visit(task) {
      if (visiting.has(task.id)) throw Error('Las dependencias forman un ciclo. Revisa las predecesoras.');
      if (visited.has(task.id)) return;
      visiting.add(task.id);
      for (const dependency of task.dependencies || []) {
        const previous = byId.get(dependency.taskId);
        if (!previous || previous.id === task.id) throw Error('Selecciona predecesoras existentes y diferentes del elemento.');
        if (descendantsOf(previous,updated).some(child=>child.id===task.id) || descendantsOf(task,updated).some(child=>child.id===previous.id)) throw Error('No se permiten dependencias entre un resumen y sus propios descendientes.');
        visit(previous);
      }
      visiting.delete(task.id); visited.add(task.id);
    }
    updated.forEach(visit);
    for (const task of updated) {
      const current = getDates(task, updated);
      if (current.start < range.start || current.end > range.end || current.end <= current.start) throw Error('Las fechas deben estar dentro del período visible del proyecto.');
      for (const dependency of task.dependencies || []) {
        const previous = byId.get(dependency.taskId), before = getDates(previous, updated);
        if (current.start < (isPoint(previous) ? before.start : before.end)) throw Error(`«${task.title}» debe empezar después de «${previous.title}». Ajusta las fechas o la dependencia.`);
      }
    }
    return candidate;
  }
  return { types, typeOf, isPoint, parentOf, canContain, childrenOf, descendantsOf, isSummary, dates, progress, assertValid };
})();
