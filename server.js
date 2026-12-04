const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {api}=require('./src/server/projects');
const workspace=require('./src/server/workspace');
const root=__dirname;
http.createServer(async (req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/api/projects')return api(req,res);
  const workspaceApi=url.pathname.match(/^\/api\/projects\/(\d+)(?:\/(schedule|diagram|areas))?$/);
  if(workspaceApi)return workspace.api(req,res,workspaceApi[1],workspaceApi[2]);
  if(url.pathname==='/project') {
    try {
      const id=url.searchParams.get('id');
      if(!/^\d+$/.test(id||'')){res.writeHead(400);return res.end('Proyecto no válido');}
      const data=await workspace.readProject(id);
      if(!data){res.writeHead(404);return res.end('Proyecto no encontrado');}
      const html=await fs.promises.readFile(path.join(root,'index.html'),'utf8');
      const bootstrap=JSON.stringify(data).replace(/</g,'\\u003c');
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
      return res.end(html.replace('<script src="src/schedule/elements.js',`<script>window.ORBITA_PROJECT=${bootstrap}</script><script src="src/schedule/elements.js`));
    } catch(error) {console.error('Error al abrir proyecto:',error.message);res.writeHead(500);return res.end('No se pudo abrir el proyecto.');}
  }
  const name=url.pathname==='/'?'/portfolio.html':url.pathname;
  const file=path.resolve(root,'.'+decodeURIComponent(name));
  if(!file.startsWith(root+path.sep) || /(?:^|[\\/])(?:database|node_modules|\.git|src[\\/]server)(?:[\\/]|$)/i.test(file)){res.writeHead(403);return res.end();}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);return res.end('No encontrado');}res.setHeader('Content-Type',({'html':'text/html; charset=utf-8','css':'text/css; charset=utf-8','js':'application/javascript; charset=utf-8','svg':'image/svg+xml'})[file.split('.').pop()]||'text/plain');res.end(data);});
}).listen(5000,'127.0.0.1',()=>console.log('Órbita listo en http://localhost:5000'));
