const { Pool } = require('pg');
const pool = new Pool({host:'127.0.0.1',port:5432,user:'orbita_app',database:'orbita',max:5});

async function api(req,res) {
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
  try {
    if(req.method==='GET') {
      const result=await pool.query(`SELECT p.id,p.nombre,p.descripcion,p.responsable,p.estado,p.fecha_inicio::text,p.fecha_fin::text,
        COALESCE((SELECT round(avg(CASE e.estado WHEN 'done' THEN 100 WHEN 'progress' THEN 50 ELSE 0 END)) FROM orbita.cronograma_elementos e WHERE e.proyecto_id=p.id AND NOT EXISTS(SELECT 1 FROM orbita.cronograma_elementos h WHERE h.proyecto_id=p.id AND h.superior_id=e.id)),0)::int AS avance,
        (SELECT json_build_object('nombre',e.nombre,'fecha',e.inicio::text) FROM orbita.cronograma_elementos e WHERE e.proyecto_id=p.id AND e.tipo='milestone' AND e.estado<>'done' AND e.inicio>=CURRENT_DATE ORDER BY e.inicio LIMIT 1) AS proximo_hito
        FROM orbita.proyectos p ORDER BY p.creado_en DESC`);
      return send(200,result.rows);
    }
    if(req.method==='POST') {
      let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>20000)return send(413,{error:'Solicitud demasiado grande.'});}
      const data=JSON.parse(raw), nombre=String(data.nombre||'').trim(), descripcion=String(data.descripcion||'').trim(), responsable=String(data.responsable||'').trim();
      const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'') && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
      if(!nombre || nombre.length>200 || descripcion.length>1000 || responsable.length>120 || !validDate(data.inicio) || !validDate(data.fin) || data.fin<data.inicio) return send(400,{error:'Completa un nombre y fechas válidas; el fin debe ser posterior al inicio.'});
      const result=await pool.query('INSERT INTO orbita.proyectos(nombre,descripcion,responsable,fecha_inicio,fecha_fin) VALUES ($1,$2,$3,$4,$5) RETURNING id',[nombre,descripcion,responsable,data.inicio,data.fin]);
      return send(201,{id:result.rows[0].id});
    }
    send(405,{error:'Método no permitido.'});
  } catch(error) { console.error('Error en proyectos:',error.message);send(500,{error:'No se pudo acceder a la base de datos local.'}); }
}
module.exports={api,pool};
