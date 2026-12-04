const { pool } = require('./projects');

async function readProject(id) {
  const { rows } = await pool.query('SELECT id,nombre,descripcion,responsable,fecha_inicio::text,fecha_fin::text FROM orbita.proyectos WHERE id=$1', [id]);
  if (!rows.length) return null;
  const elements = await pool.query(`SELECT id,superior_id,tipo,nombre,area,responsable,inicio::text,fin::text,estado,prioridad,es_entregable FROM orbita.cronograma_elementos WHERE proyecto_id=$1 ORDER BY orden,id`, [id]);
  const dependencies = await pool.query('SELECT elemento_id,predecesor_id,condicion FROM orbita.cronograma_dependencias WHERE proyecto_id=$1', [id]);
  const diagram = await pool.query('SELECT modelo FROM orbita.flujogramas WHERE proyecto_id=$1 ORDER BY id LIMIT 1', [id]);
  const areas = await pool.query('SELECT id,nombre,color FROM orbita.areas_proyecto WHERE proyecto_id=$1 ORDER BY nombre', [id]);
  return { project: rows[0], elements: elements.rows, dependencies: dependencies.rows, areas: areas.rows, diagram: diagram.rows[0]?.modelo || { title: 'Flujograma del proyecto', nodes: [], edges: [] } };
}

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 10000000) throw new Error('Los datos son demasiado grandes.'); }
  return JSON.parse(raw);
}

async function saveSchedule(client, projectId, elements) {
  if (!Array.isArray(elements) || elements.length > 2000) throw new Error('Cronograma no válido.');
  const ids = new Set(elements.map(e => e.id));
  if (ids.size !== elements.length || elements.some(e => !Number.isSafeInteger(e.id) || e.id <= 0 || !Array.isArray(e.dependencies) || (e.parentId && !ids.has(e.parentId)) || e.dependencies.some(d => !ids.has(d.taskId)))) throw new Error('Relaciones del cronograma no válidas.');
  const allowed = await client.query('SELECT nombre FROM orbita.areas_proyecto WHERE proyecto_id=$1', [projectId]);
  const areaNames = new Set(['Sin área', ...allowed.rows.map(row => row.nombre)]);
  if (elements.some(e => !areaNames.has(e.area))) throw new Error('El área ya no existe. Actualiza el proyecto.');
  await client.query('DELETE FROM orbita.cronograma_dependencias WHERE proyecto_id=$1', [projectId]);
  // The parent foreign key is restrictive, so remove existing leaves before parents.
  for (;;) {
    const result = await client.query(`DELETE FROM orbita.cronograma_elementos e WHERE e.proyecto_id=$1 AND NOT EXISTS (SELECT 1 FROM orbita.cronograma_elementos h WHERE h.proyecto_id=e.proyecto_id AND h.superior_id=e.id)`, [projectId]);
    if (!result.rowCount) break;
  }
  const remaining = await client.query('SELECT 1 FROM orbita.cronograma_elementos WHERE proyecto_id=$1 LIMIT 1', [projectId]);
  if (remaining.rowCount) throw new Error('La jerarquía existente no es válida.');
  const pending = elements.slice();
  const inserted = new Set();
  while (pending.length) {
    const index = pending.findIndex(e => !e.parentId || inserted.has(e.parentId));
    if (index < 0) throw new Error('La jerarquía contiene un ciclo.');
    const e = pending.splice(index, 1)[0];
    await client.query(`INSERT INTO orbita.cronograma_elementos (id,proyecto_id,superior_id,tipo,nombre,area,responsable,inicio,fin,estado,prioridad,es_entregable,orden) OVERRIDING SYSTEM VALUE VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`, [e.id,projectId,e.parentId || null,e.type,e.title,e.area,e.owner || '',e.startDate,e.endDate,e.status,e.priority,!!e.deliverable,e.order]);
    inserted.add(e.id);
  }
  for (const e of elements) for (const dep of e.dependencies) await client.query('INSERT INTO orbita.cronograma_dependencias (proyecto_id,elemento_id,predecesor_id,condicion) VALUES ($1,$2,$3,$4)', [projectId,e.id,dep.taskId,dep.outcome || '']);
}

async function api(req, res, id, part) {
  const send = (status, data) => { res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}); res.end(JSON.stringify(data)); };
  if (!/^\d+$/.test(id)) return send(400,{error:'Proyecto no válido.'});
  try {
    if (req.method === 'GET' && !part) { const data = await readProject(id); return data ? send(200,data) : send(404,{error:'Proyecto no encontrado.'}); }
    if (req.method !== 'PUT' || !['schedule','diagram','areas'].includes(part)) return send(405,{error:'Método no permitido.'});
    const data = await readBody(req);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const project = await client.query('SELECT id FROM orbita.proyectos WHERE id=$1 FOR UPDATE', [id]);
      if (!project.rowCount) { await client.query('ROLLBACK'); return send(404,{error:'Proyecto no encontrado.'}); }
      if (part === 'schedule') await saveSchedule(client,id,data);
      else if (part === 'areas') await updateAreas(client,id,data);
      else {
        if (!data || typeof data.title !== 'string' || !Array.isArray(data.nodes) || !Array.isArray(data.edges) || data.nodes.length > 3000 || data.edges.length > 6000) throw new Error('Flujograma no válido.');
        const existing = await client.query('SELECT id FROM orbita.flujogramas WHERE proyecto_id=$1 ORDER BY id LIMIT 1', [id]);
        if (existing.rowCount) await client.query('UPDATE orbita.flujogramas SET modelo=$1,titulo=$2,actualizado_en=now() WHERE id=$3', [data,data.title.slice(0,200) || 'Flujograma',existing.rows[0].id]);
        else await client.query('INSERT INTO orbita.flujogramas(proyecto_id,titulo,modelo) VALUES($1,$2,$3)', [id,data.title.slice(0,200) || 'Flujograma',data]);
      }
      await client.query('COMMIT'); return send(200,{ok:true});
    } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
  } catch (error) { console.error('Error de proyecto:',error.message); return send(400,{error:error.code === '23505' ? 'Ya existe un área con ese nombre en este proyecto.' : (error.message || 'No se pudieron guardar o cargar los datos del proyecto.')}); }
}
async function updateAreas(client, projectId, data) {
  if (!data || !['create','update','delete'].includes(data.action)) throw Error('Operación de área no válida.');
  if (data.action === 'create' || data.action === 'update') {
    const name=String(data.name||'').trim(), color=String(data.color||'');
    if (!name || name.length>80 || name.toLocaleLowerCase('es')==='sin área' || !/^#[0-9a-f]{6}$/i.test(color)) throw Error('Escribe un nombre y color válidos para el área.');
    if(data.action==='create') return client.query('INSERT INTO orbita.areas_proyecto(proyecto_id,nombre,color) VALUES($1,$2,$3)',[projectId,name,color]);
    const old=await client.query('SELECT nombre FROM orbita.areas_proyecto WHERE proyecto_id=$1 AND id=$2',[projectId,data.id]);
    if(!old.rowCount) throw Error('El área ya no existe.');
    await client.query('UPDATE orbita.areas_proyecto SET nombre=$1,color=$2 WHERE proyecto_id=$3 AND id=$4',[name,color,projectId,data.id]);
    await client.query('UPDATE orbita.cronograma_elementos SET area=$1 WHERE proyecto_id=$2 AND area=$3',[name,projectId,old.rows[0].nombre]);
  } else {
    const old=await client.query('SELECT nombre FROM orbita.areas_proyecto WHERE proyecto_id=$1 AND id=$2',[projectId,data.id]);
    if(!old.rowCount) throw Error('El área ya no existe.');
    const target=String(data.reassign||'Sin área');
    if(target===old.rows[0].nombre) throw Error('Selecciona un área diferente.');
    if(target!=='Sin área') { const found=await client.query('SELECT 1 FROM orbita.areas_proyecto WHERE proyecto_id=$1 AND nombre=$2',[projectId,target]); if(!found.rowCount) throw Error('El área de destino no existe.'); }
    await client.query('UPDATE orbita.cronograma_elementos SET area=$1 WHERE proyecto_id=$2 AND area=$3',[target,projectId,old.rows[0].nombre]);
    await client.query('DELETE FROM orbita.areas_proyecto WHERE proyecto_id=$1 AND id=$2',[projectId,data.id]);
  }
}
module.exports = { api, readProject, saveSchedule, updateAreas };
