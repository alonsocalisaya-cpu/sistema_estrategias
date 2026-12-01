import { diagramBounds, connectionPath } from '../routing.js';
import { arrangeSelection, executeCommand, installCommands, applyPreset } from './commands.js';

let minimapVisible = true, gridVisible = true;
const presets = ['#ffffff', '#e5f0e5', '#e7eff9', '#f3e9f6', '#fff2d8', '#f9e7e2'];

function button(text, title, action) {
  const item = document.createElement('button'); item.type = 'button'; item.textContent = text; item.title = title; item.setAttribute('aria-label', title); item.onclick = action; return item;
}

export function installWorkspace() {
  installCommands();
  const bar = document.createElement('div'); bar.id = 'workspace-tools'; bar.className = 'workspace-tools';
  const edits = document.createElement('div'); edits.className = 'tool-cluster';
  edits.append(button('Copiar', 'Copiar selección', () => executeCommand('copy')), button('Pegar', 'Pegar selección', () => executeCommand('paste')), button('Duplicar', 'Duplicar selección', () => executeCommand('duplicate')));
  const arrange = document.createElement('select'); arrange.id = 'arrange-action'; arrange.setAttribute('aria-label', 'Alinear y distribuir');
  for (const [value, text] of [['', 'Organizar…'], ['left', 'Alinear izquierda'], ['center', 'Alinear centro'], ['right', 'Alinear derecha'], ['top', 'Alinear arriba'], ['middle', 'Alinear medio'], ['bottom', 'Alinear abajo'], ['distribute-x', 'Distribuir horizontalmente'], ['distribute-y', 'Distribuir verticalmente'], ['width', 'Igualar anchos'], ['height', 'Igualar altos']]) { const option = document.createElement('option'); option.value = value; option.textContent = text; arrange.append(option); }
  arrange.onchange = () => { if (arrange.value) arrangeSelection(arrange.value); arrange.value = ''; };
  const layers = document.createElement('div'); layers.className = 'tool-cluster';
  layers.append(button('Agrupar', 'Agrupar selección', () => executeCommand('group')), button('Desagrupar', 'Desagrupar selección', () => executeCommand('ungroup')), button('Al frente', 'Traer selección al frente', () => executeCommand('front')), button('Al fondo', 'Enviar selección al fondo', () => executeCommand('back')));
  const views = document.createElement('div'); views.className = 'tool-cluster view-tools';
  const grid = button('Cuadrícula', 'Mostrar cuadrícula', () => { gridVisible = !gridVisible; grid.setAttribute('aria-pressed', String(gridVisible)); $('#paper').setAttribute('fill', gridVisible ? 'url(#grid)' : '#f7f8fc'); }); grid.setAttribute('aria-pressed', 'true');
  const snap = button('Ajustar', 'Ajustar figuras a la cuadrícula', () => { snapEnabled = !snapEnabled; snap.setAttribute('aria-pressed', String(snapEnabled)); }); snap.setAttribute('aria-pressed', 'true');
  views.append(grid, snap, button('Formato', 'Mostrar u ocultar propiedades', () => { document.body.classList.toggle('format-hidden'); }), button('Formas', 'Mostrar u ocultar biblioteca', () => { document.body.classList.toggle('palette-hidden'); }));
  bar.append(edits, arrange, layers, views); document.querySelector('nav').after(bar);
  const toolbar = document.createElement('div'); toolbar.id = 'selection-toolbar'; toolbar.className = 'selection-toolbar'; toolbar.hidden = true;
  const count = document.createElement('span'); count.id = 'selection-summary';
  toolbar.append(count, button('Duplicar', 'Duplicar elementos seleccionados', () => executeCommand('duplicate')), button('Agrupar', 'Agrupar elementos seleccionados', () => executeCommand('group')), button('Eliminar', 'Eliminar selección', () => executeCommand('delete')));
  $('.workspace').append(toolbar);
  const presetBox = document.createElement('div'); presetBox.className = 'preset-box';
  const heading = document.createElement('span'); heading.textContent = 'Estilos rápidos'; presetBox.append(heading);
  const swatches = document.createElement('div'); swatches.className = 'preset-swatches';
  presets.forEach((color, index) => { const item = button('', `Aplicar estilo ${['blanco', 'verde', 'azul', 'lavanda', 'ámbar', 'coral'][index]}`, () => applyPreset(color)); item.style.background = color; swatches.append(item); });
  presetBox.append(swatches); document.querySelector('.inspector h2').after(presetBox);
  const mini = document.createElement('div'); mini.className = 'minimap'; mini.id = 'minimap';
  const title = document.createElement('div'); title.className = 'minimap-heading'; title.textContent = 'Navegador';
  title.append(button('−', 'Contraer minimapa', () => { minimapVisible = !minimapVisible; mini.classList.toggle('is-collapsed', !minimapVisible); }));
  const svg = el('svg', { id: 'minimap-canvas', viewBox: '0 0 800 500', preserveAspectRatio: 'none', tabindex: 0, role: 'img', 'aria-label': 'Minimapa del diagrama. Haz clic para centrar la vista.' });
  mini.append(title, svg); $('.workspace').append(mini);
  let dragging = false;
  const recenter = event => {
    const rect = svg.getBoundingClientRect(), bounds = diagramBounds(model), canvas = $('#canvas').getBoundingClientRect();
    const x = bounds.x + (event.clientX - rect.left) / rect.width * bounds.width, y = bounds.y + (event.clientY - rect.top) / rect.height * bounds.height;
    pan = { x: canvas.width / 2 - x * zoom, y: canvas.height / 2 - y * zoom }; draw();
  };
  svg.onpointerdown = event => { event.preventDefault(); dragging = true; svg.setPointerCapture(event.pointerId); recenter(event); };
  svg.onpointermove = event => { if (dragging) recenter(event); };
  svg.onpointerup = () => { dragging = false; }; svg.onpointercancel = () => { dragging = false; };
  const zoomSelect = document.createElement('select'); zoomSelect.id = 'zoom-presets'; zoomSelect.setAttribute('aria-label', 'Nivel de zoom');
  for (const [value, title] of [['fit', 'Ajustar'], ['.25', '25 %'], ['.5', '50 %'], ['.75', '75 %'], ['1', '100 %'], ['1.5', '150 %'], ['2', '200 %']]) { const option = document.createElement('option'); option.value = value; option.textContent = title; zoomSelect.append(option); }
  zoomSelect.onchange = () => { if (zoomSelect.value === 'fit') fit(); else scale(Number(zoomSelect.value) / zoom); };
  $('.floating').append(zoomSelect);
  $('#align').onclick = () => arrangeSelection('center');
}

export function updateWorkspace() {
  const toolbar = $('#selection-toolbar'); if (!toolbar) return;
  const selectedIds = selectionIds(), nodes = model.nodes.filter(node => selectedIds.includes(node.id));
  toolbar.hidden = !selectedIds.length;
  $('#selection-summary').textContent = nodes.length ? `${nodes.length} ${nodes.length === 1 ? 'figura' : 'figuras'}` : 'Conexión';
  toolbar.querySelector('[aria-label="Agrupar elementos seleccionados"]').disabled = nodes.length < 2;
  toolbar.querySelector('[aria-label="Duplicar elementos seleccionados"]').disabled = !nodes.length;
  if (!minimapVisible) return;
  const svg = $('#minimap-canvas'), bounds = diagramBounds(model); if (!svg) return;
  svg.setAttribute('viewBox', `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`); svg.replaceChildren();
  const nodeMap = new Map(model.nodes.map(node => [node.id, node]));
  for (const edge of model.edges) svg.append(el('path', { d: connectionPath(edge, nodeMap.get(edge.from), nodeMap.get(edge.to)).d, fill: 'none', stroke: '#b0b6c7', 'stroke-width': 2 }));
  for (const node of model.nodes) svg.append(el('rect', { x: node.x, y: node.y, width: node.w, height: node.h, rx: 4, fill: node.color, stroke: '#9ba5b5', 'stroke-width': 2, 'fill-opacity': node.type.startsWith('lane') || node.type === 'section' ? .2 : 1 }));
  const canvas = $('#canvas').getBoundingClientRect();
  svg.append(el('rect', { x: -pan.x / zoom, y: -pan.y / zoom, width: canvas.width / zoom, height: canvas.height / zoom, fill: '#8c7bbe13', stroke: '#8c7bbe', 'stroke-width': Math.max(3, bounds.width / 180), class: 'minimap-viewport' }));
}
