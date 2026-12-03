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
  const childrenOf = (phase, list) => list.filter(task => task.phaseId === phase.id && typeOf(task) !== 'phase');
  function dates(task, list, rawDates, day) {
    if (typeOf(task) === 'phase') {
      const children = childrenOf(task, list);
      if (children.length) {
        const ranges = children.map(child => dates(child, list, rawDates, day));
        return { start: Math.min(...ranges.map(range => range.start)), end: Math.max(...ranges.map(range => range.end)) };
      }
    }
    const range = rawDates(task);
    return { start: range.start, end: isPoint(task) ? range.start + day : range.end };
  }
  function progress(task, list) {
    const children = typeOf(task) === 'phase' ? childrenOf(task, list) : [];
    if (children.length) return Math.round(children.reduce((sum, child) => sum + progress(child, list), 0) / children.length);
    return task.status === 'done' ? 100 : task.status === 'progress' ? 50 : 0;
  }
  function assertValid(candidate, list, getDates, range) {
    if (!candidate.title.trim() || candidate.title.length > 120) throw Error('Escribe un nombre de hasta 120 caracteres.');
    if ((candidate.type !== undefined && !types[candidate.type]) || !['Calidad','Digital','Marketing'].includes(candidate.area)) throw Error('Selecciona un tipo y un área válidos.');
    if (!Number.isFinite(candidate.start) || !Number.isFinite(candidate.duration) || candidate.duration < 0 || (!isPoint(candidate) && candidate.duration <= 0)) throw Error('Revisa las fechas del elemento.');
    const updated = [...list.filter(task => task.id !== candidate.id), candidate];
    if (candidate.phaseId) {
      const phase = updated.find(task => task.id === candidate.phaseId);
      if (!phase || typeOf(phase) !== 'phase' || typeOf(candidate) === 'phase' || phase.area !== candidate.area) throw Error('La fase debe pertenecer a la misma área. Una fase no puede contener otra fase.');
    }
    if (typeOf(candidate) === 'phase' && childrenOf(candidate, updated).some(child => child.area !== candidate.area)) throw Error('La fase y sus elementos deben pertenecer a la misma área.');
    const visiting = new Set(), visited = new Set(), byId = new Map(updated.map(task => [task.id, task]));
    function visit(task) {
      if (visiting.has(task.id)) throw Error('Las dependencias forman un ciclo. Revisa las predecesoras.');
      if (visited.has(task.id)) return;
      visiting.add(task.id);
      for (const dependency of task.dependencies || []) {
        const previous = byId.get(dependency.taskId);
        if (!previous || previous.id === task.id) throw Error('Selecciona predecesoras existentes y diferentes del elemento.');
        if (task.phaseId === previous.id) throw Error('Un elemento no puede depender de la fase que lo contiene.');
        visit(previous);
      }
      visiting.delete(task.id); visited.add(task.id);
    }
    updated.forEach(visit);
    for (const task of updated) {
      const current = getDates(task, updated);
      if (current.start < range.start || current.end > range.end || current.end <= current.start) throw Error('Las fechas deben estar entre diciembre de 2025 y julio de 2026.');
      for (const dependency of task.dependencies || []) {
        const previous = byId.get(dependency.taskId), before = getDates(previous, updated);
        if (current.start < (isPoint(previous) ? before.start : before.end)) throw Error(`«${task.title}» debe empezar después de «${previous.title}». Ajusta las fechas o la dependencia.`);
      }
    }
    return candidate;
  }
  return { types, typeOf, isPoint, childrenOf, dates, progress, assertValid };
})();
