const ScheduleHierarchy = (() => {
  // Derived display codes: IDs, dates and dependency references remain unchanged.
  function build(list, areas, getDates) {
    const byId = new Map(list.map(task => [task.id, task]));
    const index = new Map(list.map((task, position) => [task.id, position]));
    const starts = new Map(list.map(task => [task.id, getDates(task).start]));
    const children = new Map();
    const roots = [];
    for (const task of list) {
      const parent = byId.get(ScheduleElements.parentOf(task));
      const validParent = parent && parent.id !== task.id && ScheduleElements.canContain(parent) && parent.area === task.area;
      if (!validParent) { roots.push(task); continue; }
      if (!children.has(parent.id)) children.set(parent.id, []);
      children.get(parent.id).push(task);
    }
    const chronological = (a, b) => starts.get(a.id)-starts.get(b.id) || index.get(a.id)-index.get(b.id);
    const result = [];
    const visited = new Set();
    function append(task, code, depth) {
      if(visited.has(task.id)) return;
      visited.add(task.id); result.push({task,code,depth});
      (children.get(task.id) || []).slice().sort(chronological).forEach((child,index)=>append(child,`${code}.${index+1}`,depth+1));
    }
    let number = 0;
    for (const area of areas) {
      const ordered = roots.filter(task => task.area === area).sort(chronological);
      for (const task of ordered) {
        const code = String(++number);
        append(task,code,0);
      }
      // Keep malformed legacy cycles visible; the editor rejects saving them.
      list.filter(task=>task.area===area && !visited.has(task.id)).sort(chronological).forEach(task=>{if(!visited.has(task.id))append(task,String(++number),0);});
    }
    return result;
  }
  return { build };
})();
