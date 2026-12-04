const ScheduleFigures = (() => {
  function glyph(task, geometry, cy, progress, summary = false) {
    const type = ScheduleElements.typeOf(task), x = geometry.x, width = geometry.width;
    if (ScheduleElements.isPoint(task)) {
      const shape = type === 'control'
        ? `<rect x="${x-9}" y="${cy-9}" width="18" height="18" rx="5"/>`
        : `<path d="M${x} ${cy-10}l10 10-10 10-10-10Z"/>`;
      const symbol = type === 'decision' ? '?' : type === 'control' ? '✓' : '';
      return `<g class="schedule-marker marker-${type}">${shape}<text x="${x}" y="${cy+4}" text-anchor="middle">${symbol}</text></g>`;
    }
    if (type === 'phase' || summary) return `<g class="schedule-phase"><path d="M${x} ${cy+7}v-14h${width}v14l-7-7H${x+7}Z"/><text x="${x+8}" y="${cy-11}">${progress}%</text></g>`;
    const clip = 'bar-'+task.id;
    return `<defs><clipPath id="${clip}"><rect x="${x}" y="${cy-9}" width="${width}" height="18" rx="3"/></clipPath></defs><rect x="${x}" y="${cy-9}" width="${width}" height="18" rx="3" class="project-bar-base"/><rect x="${x}" y="${cy-9}" width="${width*progress/100}" height="18" class="project-bar-fill" clip-path="url(#${clip})"/>${width>35?`<text x="${x+6}" y="${cy+3}" clip-path="url(#${clip})">${progress}%</text>`:''}<rect class="schedule-resize" data-resize="${task.id}" x="${x+Math.max(0,width-8)}" y="${cy-10}" width="8" height="20" rx="2"/>`;
  }
  function dependencies(list, geometry, rowMap, allTasks) {
    const byId = new Map(geometry.map(item => [item.id,item]));
    return list.flatMap(task => (task.dependencies || []).map(dependency => {
      const previous=byId.get(dependency.taskId), current=byId.get(task.id);
      if (!previous || !current) return '';
      const from=previous.x+previous.width, to=current.x, y1=rowMap[previous.id].y+20, y2=rowMap[current.id].y+20, elbow=Math.max(from+10,to-10);
      const label=String(dependency.outcome || '').slice(0,40);
      return `<path d="M${from} ${y1}H${elbow}V${y2}H${to}" class="project-dependency schedule-dependency"/>${label?`<text x="${elbow+4}" y="${(y1+y2)/2}" class="schedule-dependency-label">${safe(label)}</text>`:''}`;
    })).join('');
  }
  return { glyph, dependencies };
})();
