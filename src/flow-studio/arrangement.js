export function arrangeNodes(nodes, action) {
  if (nodes.length < 2) return [];
  const changes = nodes.map(node => ({ id: node.id, x: node.x, y: node.y, w: node.w, h: node.h }));
  const left = Math.min(...nodes.map(node => node.x)), right = Math.max(...nodes.map(node => node.x + node.w));
  const top = Math.min(...nodes.map(node => node.y)), bottom = Math.max(...nodes.map(node => node.y + node.h));
  for (const node of changes) {
    if (action === 'left') node.x = left;
    if (action === 'center') node.x = (left + right - node.w) / 2;
    if (action === 'right') node.x = right - node.w;
    if (action === 'top') node.y = top;
    if (action === 'middle') node.y = (top + bottom - node.h) / 2;
    if (action === 'bottom') node.y = bottom - node.h;
    if (action === 'width') node.w = nodes[0].w;
    if (action === 'height') node.h = nodes[0].h;
  }
  if (action === 'distribute-x' || action === 'distribute-y') {
    if (nodes.length < 3) return [];
    const coordinate = action === 'distribute-x' ? 'x' : 'y', dimension = coordinate === 'x' ? 'w' : 'h';
    const sorted = [...changes].sort((a, b) => a[coordinate] - b[coordinate]);
    const first = sorted[0], last = sorted.at(-1);
    const gap = (last[coordinate] + last[dimension] - first[coordinate] - sorted.reduce((sum, node) => sum + node[dimension], 0)) / (sorted.length - 1);
    let position = first[coordinate];
    sorted.forEach(node => { node[coordinate] = position; position += node[dimension] + gap; });
  }
  return changes;
}

export function cloneSelection(nodes, edges, createId, offset = 36) {
  const ids = new Map(nodes.map(node => [node.id, createId()]));
  const groups = new Map();
  const copies = nodes.map(node => {
    const copy = { ...structuredClone(node), id: ids.get(node.id), x: node.x + offset, y: node.y + offset };
    if (node.groupId) { if (!groups.has(node.groupId)) groups.set(node.groupId, createId()); copy.groupId = groups.get(node.groupId); }
    if (node.containerId) { if (ids.has(node.containerId)) copy.containerId = ids.get(node.containerId); else delete copy.containerId; }
    return copy;
  });
  const connections = edges.filter(edge => ids.has(edge.from) && ids.has(edge.to)).map(edge => ({
    ...structuredClone(edge), id: createId(), from: ids.get(edge.from), to: ids.get(edge.to),
    ...(edge.waypoints ? { waypoints: edge.waypoints.map(point => ({ x: point.x + offset, y: point.y + offset })) } : {}),
  }));
  return { nodes: copies, edges: connections };
}
