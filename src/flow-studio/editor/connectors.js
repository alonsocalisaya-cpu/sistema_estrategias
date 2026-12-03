import { connectionRoutes } from '../crossings.js';
import { connectionPath, nearestAnchor, anchorPosition, connectionAnchors, ANCHOR_FRACTIONS } from '../routing.js';
import { isContainer } from '../shapes.js';
import { bendControls, moveBend, simplifyPolyline } from '../waypoints.js';
import { segmentControls, segmentWaypoints } from '../segments.js';

let linkPort;
const routeFor = edge => connectionPath(edge, model.nodes.find(node => node.id === edge.from), model.nodes.find(node => node.id === edge.to));
const nodeHit = (point, except) => [...model.nodes].reverse().find(node => !isContainer(node) && node.id !== except && point.x >= node.x && point.x <= node.x + node.w && point.y >= node.y && point.y <= node.y + node.h);

function startHandle(event, kind, edge, index) {
  event.preventDefault(); event.stopPropagation(); hideMenu();
  if (kind !== 'edge-segment') snapshot();
  gesture = { kind, id: edge.id, index, start: position(event), original: structuredClone(edge) };
  if (kind === 'edge-segment') {
    gesture.points = routeFor(edge).points.map(point=>({...point}));
    gesture.split = event.shiftKey;
  }
  capture(event);
}

export function decorateConnections() {
  $('#arrow path').setAttribute('fill', 'context-stroke');
  $('#arrow').setAttribute('orient', 'auto-start-reverse');
  const layer = $('#interaction-layer');
  const routes = connectionRoutes(model);
  for (const [index, group] of [...$('#edges').children].entries()) {
    const edge = model.edges[index], route = routeFor(edge);
    group.dataset.edgeId = edge.id;
    const source = model.nodes.find(node => node.id === edge.from), destination = model.nodes.find(node => node.id === edge.to);
    group.setAttribute('role', 'button'); group.setAttribute('tabindex', '0');
    group.setAttribute('aria-label', `Conexión de ${source.text.replace(/\s+/g, ' ')} a ${destination.text.replace(/\s+/g, ' ')}`);
    group.onkeydown = event => { if (['Enter', ' '].includes(event.key)) { event.preventDefault(); event.stopPropagation(); selectOne(edge.id); render(); } };
    const line = group.querySelector('.line');
    line.setAttribute('d', routes.get(edge.id).d);
    line.style.stroke = edge.color || '#71877f'; line.style.strokeWidth = edge.width || 1.8;
    line.style.strokeDasharray = edge.dashed ? '8 5' : 'none';
    line.style.markerStart = ['start', 'both'].includes(edge.arrows) ? 'url(#arrow)' : 'none';
    line.style.markerEnd = edge.arrows === 'none' || edge.arrows === 'start' ? 'none' : 'url(#arrow)';
    const label = group.querySelector('text');
    label.style.pointerEvents = 'auto'; label.style.cursor = 'move';
    label.onpointerdown = event => { selectOne(edge.id); startHandle(event, 'edge-label', edge); };
    label.style.paintOrder = 'stroke'; label.style.stroke = '#ffffff'; label.style.strokeWidth = '4px'; label.style.strokeLinejoin = 'round';
    if (edge.id !== selected || !layer) continue;
    const handle = (point, kind, i, endpoint = false) => {
      const circle = el('circle', { cx: point.x, cy: point.y, r: (endpoint ? 6 : 5) / zoom, class: 'connector-handle editor-ui', 'data-handle': kind, 'data-handle-index': i, fill: endpoint ? '#fff' : '#8c79b7', stroke: '#8069ad', 'stroke-width': 1.4 / zoom });
      circle.append(el('title', {}, endpoint ? 'Arrastra el extremo a otra figura' : kind === 'edge-segment' ? 'Arrastra el tramo. Mayús + arrastrar: añadir desvío. Doble clic: crear desvío.' : 'Arrastra para ajustar el recorrido'));
      circle.onpointerdown = event => startHandle(event, kind, edge, i);
      if (kind === 'edge-segment') {
        const segment = segmentControls(route.points).find(segment=>segment.index===i);
        circle.classList.add('segment-handle'); circle.style.cursor=segment.horizontal?'ns-resize':'ew-resize';
        circle.ondblclick = event => {
          event.preventDefault(); event.stopPropagation(); snapshot();
          const pointer={...point,[segment.horizontal?'y':'x']:point[segment.horizontal?'y':'x']+40};
          edge.waypoints=segmentWaypoints(route.points,i,pointer,true); render();
        };
      }
      layer.append(circle);
    };
    if (!edge.routing || edge.routing === 'orthogonal') segmentControls(route.points).forEach(({point,index})=>handle(point,'edge-segment',index));
    else bendControls(edge, route).forEach(({ point, kind, index }) => handle(point, kind, index));
    handle(route.start, 'edge-endpoint', 'from', true); handle(route.end, 'edge-endpoint', 'to', true);
  }
  if (gesture?.kind === 'edge-endpoint' && gesture.point) layer?.append(el('circle', { cx: gesture.point.x, cy: gesture.point.y, r: 8 / zoom, fill: '#a895d355', stroke: '#8f77bc', class: 'editor-ui' }));
  for (const group of $('#nodes').children) {
    const node = model.nodes.find(node => node.id === group.dataset.nodeId);
    if (!node || isContainer(node)) continue;
    // Drawing, preview and drop resolution share the same twelve fixed anchors.
    const controls = group.querySelector('.node-controls');
    if (!controls) continue;
    controls.querySelectorAll('.connection-port').forEach(port => port.remove());
    for (const anchor of connectionAnchors()) {
      const { side, fraction } = anchor;
      const port = el('circle', { cx: anchor.x*node.w, cy: anchor.y*node.h, r: 4/zoom, class: 'connection-port', 'aria-label': 'Conectar desde '+side+' '+Math.round(fraction*100)+'%' });
      port.onpointerdown = event => { event.preventDefault(); event.stopPropagation(); hideMenu(); selectOne(node.id); gesture={kind:'link',from:node.id,fromPort:side,fromAnchor:anchor,start:anchorPosition(node,anchor),point:position(event)}; capture(event); draw(); };
      controls.append(port);
    }
  }
}

export function installConnectorGestures() {
  const originalDown = nodeDown;
  let clickOrigin = null;
  nodeDown = function(event, node) {
    if (mode === 'connect') {
      const anchor = nearestAnchor(node, position(event));
      if (!source) clickOrigin = {from:anchor.side,fromAnchor:{x:anchor.x,y:anchor.y}};
      else linkPort = {...clickOrigin,to:anchor.side,toAnchor:{x:anchor.x,y:anchor.y}};
      originalDown(event,node); linkPort = null; return;
    }
    originalDown(event,node);
  };
  const originalMove = $('#canvas').onpointermove, originalUp = $('#canvas').onpointerup, originalLink = makeLink;
  makeLink = function (from, to) {
    const edge = originalLink(from, to);
    if (linkPort) { edge.fromPort = linkPort.from; edge.toPort = linkPort.to; edge.fromAnchor = linkPort.fromAnchor; edge.toAnchor = linkPort.toAnchor; }
    return edge;
  };
  $('#canvas').onpointermove = event => {
    if (!gesture?.kind.startsWith('edge-')) { originalMove(event); showTarget(position(event)); return; }
    const edge = model.edges.find(item => item.id === gesture.id), point = position(event);
    if (!edge) return;
    if (gesture.kind === 'edge-segment') {
      if (!gesture.moved && Math.hypot(point.x-gesture.start.x,point.y-gesture.start.y)<3/zoom) return;
      if (!gesture.moved) snapshot();
      gesture.moved=true;
      const snapped={x:snapValue(point.x,6),y:snapValue(point.y,6)};
      edge.waypoints=segmentWaypoints(gesture.points,gesture.index,snapped,gesture.split);
    }
    if (gesture.kind === 'edge-bend' || gesture.kind === 'edge-new-bend') {
      if (!gesture.moved && Math.hypot(point.x-gesture.start.x, point.y-gesture.start.y) < 3/zoom) return;
      gesture.moved = true;
      moveBend(edge, gesture.index, { x: snapValue(point.x, 6), y: snapValue(point.y, 6) }, gesture.kind === 'edge-new-bend');
    }
    if (gesture.kind === 'edge-label') edge.labelOffset = { x: (gesture.original.labelOffset?.x || 0) + point.x - gesture.start.x, y: (gesture.original.labelOffset?.y || 0) + point.y - gesture.start.y };
    if (gesture.kind === 'edge-endpoint') gesture.point = point;
    draw(); showTarget(point);
  };
  $('#canvas').onpointerup = event => {
    if (gesture?.kind.startsWith('edge-')) {
      const edge = model.edges.find(item => item.id === gesture.id);
      if (edge && ['edge-bend', 'edge-new-bend', 'edge-segment'].includes(gesture.kind) && edge.routing !== 'curve' && edge.waypoints) edge.waypoints = simplifyPolyline(edge.waypoints);
      if (gesture.kind === 'edge-endpoint') {
        const point = position(event), target = nodeHit(point);
        if (target && target.id !== edge[gesture.index === 'from' ? 'to' : 'from']) {
          edge[gesture.index] = target.id;
          const anchor = nearestAnchor(target, point);
          edge[gesture.index === 'from' ? 'fromPort' : 'toPort'] = anchor.side;
          edge[gesture.index === 'from' ? 'fromAnchor' : 'toAnchor'] = { x: anchor.x, y: anchor.y };
        }
      }
      gesture = null;
      if ($('#canvas').hasPointerCapture(event.pointerId)) $('#canvas').releasePointerCapture(event.pointerId);
      render(); return;
    }
    if (gesture?.kind === 'link') {
      const point = position(event), target = nodeHit(point, gesture.from);
      const anchor = target ? nearestAnchor(target,point) : null;
      linkPort = { from: gesture.fromPort, fromAnchor: gesture.fromAnchor, to: anchor?.side, toAnchor: anchor ? {x:anchor.x,y:anchor.y} : undefined };
    }
    originalUp(event); linkPort = null;
  };
}

export function connectionProperties(edge, box) {
  const field = (label, values, selectedValue, change) => {
    const wrapper = document.createElement('label'); wrapper.textContent = label;
    const select = document.createElement('select'); select.setAttribute('aria-label', label);
    values.forEach(([value, title]) => { const option = document.createElement('option'); option.value = value; option.textContent = title; option.selected = value === selectedValue; select.append(option); });
    select.onchange = () => { snapshot(); change(select.value); render(); }; wrapper.append(select); box.append(wrapper);
  };
  field('Tipo de conector', [['orthogonal', 'Ángulos rectos'], ['straight', 'Línea libre'], ['curve', 'Curva']], edge.routing || 'orthogonal', value => { edge.routing = value; });
  const ports = [['auto', 'Automático'], ['top', 'Arriba'], ['right', 'Derecha'], ['bottom', 'Abajo'], ['left', 'Izquierda']];
  for (const [key, title] of [['fromPort', 'Salida de la figura'], ['toPort', 'Entrada a la figura']]) field(title, ports, edge[key] || 'auto', value => { delete edge[key === 'fromPort' ? 'fromAnchor' : 'toAnchor']; if (value === 'auto') delete edge[key]; else edge[key] = value; });
  field('Puntas de flecha', [['end', 'Al final'], ['both', 'En ambos extremos'], ['start', 'Al inicio'], ['none', 'Sin puntas']], edge.arrows || 'end', value => { edge.arrows = value; });
  field('Trazo', [['solid', 'Continuo'], ['dashed', 'Discontinuo']], edge.dashed ? 'dashed' : 'solid', value => { edge.dashed = value === 'dashed'; });
  const color = document.createElement('input'); color.type = 'color'; color.value = edge.color || '#71877f'; color.setAttribute('aria-label', 'Color del conector');
  color.onchange = () => { snapshot(); edge.color = color.value; render(); }; const label = document.createElement('label'); label.textContent = 'Color del conector'; label.append(color); box.append(label);
  field('Grosor', [[ '1', 'Fino'], ['2', 'Normal'], ['3', 'Grueso'], ['5', 'Destacado']], String(edge.width || 2), value => { edge.width = Number(value); });
  const numeric = (title, value, min, max, change) => {
    const label = document.createElement('label'); label.textContent = title;
    const input = document.createElement('input'); input.type='number'; input.step=1; input.min=min; input.max=max; input.value=value; input.setAttribute('aria-label',title);
    input.onchange=()=>{ const value=Number(input.value); if (input.value === '' || !Number.isFinite(value) || value<min || value>max) { render(); return; } snapshot(); change(value); render(); }; label.append(input); box.append(label);
  };
  for (const [end,title] of [['from','Salida'],['to','Entrada']]) {
    const node=model.nodes.find(node=>node.id===edge[end]);
    const anchor=edge[end+'Anchor'] || nearestAnchor(node,routeFor(edge)[end === 'from' ? 'start' : 'end']);
    const side=edge[end+'Port'] || anchor.side || nearestAnchor(node,anchorPosition(node,anchor)).side;
    field(title+' en el lado',ANCHOR_FRACTIONS.map(fraction=>[String(fraction),String(fraction*100)+' %']),String(side === 'top' || side === 'bottom' ? anchor.x : anchor.y),value=>{
      const fraction=Number(value);
      edge[end+'Port']=side;
      edge[end+'Anchor']={x:side==='left'?0:side==='right'?1:fraction,y:side==='top'?0:side==='bottom'?1:fraction};
    });
  }
  numeric('Texto: posición sobre la línea (%)',Math.round((edge.labelPosition ?? .5)*100),0,100,value=>{edge.labelPosition=value/100;});
  for (const axis of ['x','y']) numeric('Texto: desplazamiento '+axis.toUpperCase(),Math.round(edge.labelOffset?.[axis] || 0),-100000,100000,value=>{edge.labelOffset={x:edge.labelOffset?.x||0,y:edge.labelOffset?.y||0,[axis]:value};});
  const actions = document.createElement('div'); actions.className = 'connector-actions';
  const button = (text, action) => { const item = document.createElement('button'); item.textContent = text; item.onclick = () => { snapshot(); action(); render(); }; actions.append(item); };
  if (!edge.routing || edge.routing === 'orthogonal') button('Añadir desvío', () => {
    const path=routeFor(edge), controls=segmentControls(path.points), segment=controls[Math.floor(controls.length/2)];
    if (!segment) return;
    const axis=segment.horizontal?'y':'x';
    edge.waypoints=segmentWaypoints(path.points,segment.index,{...segment.point,[axis]:segment.point[axis]+40},true);
  });
  button('Añadir punto de ajuste', () => { const path = routeFor(edge); edge.waypoints = [...(edge.waypoints || []), { x: path.x, y: path.y + 50 }]; });
  button('Quitar último punto', () => { if (edge.waypoints?.length) edge.waypoints.pop(); });
  button('Restablecer recorrido', () => { delete edge.waypoints; });
  button('Centrar texto', () => { delete edge.labelOffset; delete edge.labelPosition; });
  const coordinates = document.createElement('div'); coordinates.className = 'waypoint-coordinates';
  (edge.waypoints || []).forEach((point, index) => {
    const row = document.createElement('div'); row.className = 'row';
    for (const key of ['x', 'y']) {
      const label = document.createElement('label'); label.textContent = `Punto ${index + 1} ${key.toUpperCase()}`;
      const input = document.createElement('input'); input.type = 'number'; input.step = 1; input.value = Math.round(point[key]); input.setAttribute('aria-label', label.textContent);
      let editing = false;
      input.oninput = () => {
        const value = Number(input.value);
        if (!input.value || !Number.isFinite(value) || Math.abs(value) > 1e7) return;
        const currentPoint = model.edges.find(item => item.id === edge.id)?.waypoints?.[index];
        if (!currentPoint) return;
        if (!editing) { snapshot(); editing = true; }
        currentPoint[key] = value;
        draw(); persist();
      };
      input.onchange = () => { editing = false; render(); };
      label.append(input); row.append(label);
    }
    coordinates.append(row);
  });
  const help = document.createElement('p'); help.className = 'inspector-help'; help.textContent = 'Arrastra un extremo hacia uno de los tres puntos visibles de cada lado: encaja en el más cercano. Cada control central desplaza un tramo. Mayús + arrastrar o doble clic añade un desvío. Arrastra el texto para colocarlo libremente o usa su porcentaje y desplazamiento.';
  box.append(actions, coordinates, help);
}

function showTarget(point) {
  const layer=$('#interaction-layer'); layer?.querySelectorAll('.anchor-target').forEach(item=>item.remove());
  if (!layer || !(gesture?.kind === 'link' || gesture?.kind === 'edge-endpoint')) return;
  const target=nodeHit(point,gesture.kind==='link'?gesture.from:undefined); if (!target) return;
  const anchor=nearestAnchor(target,point), position=anchorPosition(target,anchor);
  for (const candidate of connectionAnchors()) {
    const {x,y}=anchorPosition(target,candidate);
    layer.append(el('circle',{cx:x,cy:y,r:3/zoom,fill:'#fff',stroke:'#8c79b7','stroke-width':1/zoom,class:'anchor-target editor-ui'}));
  }
  layer.append(el('circle',{cx:position.x,cy:position.y,r:7/zoom,fill:'#8c79b7',stroke:'#fff','stroke-width':2/zoom,class:'anchor-target editor-ui'}));
}
