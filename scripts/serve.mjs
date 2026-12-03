import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(fs.existsSync('dist/index.html') ? 'dist' : '.');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const server = http.createServer((req,res)=>{
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep) || !['.html','.css','.js'].includes(path.extname(file))) { res.writeHead(404); res.end('Not found'); return; }
  fs.readFile(file,(err,data)=>{res.writeHead(err ? 404 : 200, {'Content-Type':types[path.extname(file)] || 'text/plain', 'Cache-Control':'no-cache'}); res.end(err ? 'Not found' : data);});
});
server.listen(Number(process.env.PORT || 5173), '127.0.0.1', ()=>console.log('StudyRoom: http://localhost:' + server.address().port));
