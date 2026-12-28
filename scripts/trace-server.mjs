import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';

// Installed only by the loopback dev launcher with --trace. Never accept a
// client-supplied path. Cap both individual uploads and total session storage.
export function traceServer(directory='.local/evidence/fps'){
 let remaining=32;
 return {
  name:'riftburn-local-trace',
  transformIndexHtml(){
   return [{tag:'meta',attrs:{name:'riftburn-local-trace',content:'enabled'},injectTo:'head'}]
  },
  configureServer(server){
   server.middlewares.use('/__riftburn_trace',async(req,res)=>{
    const origin='http://127.0.0.1:'+req.socket.localPort;
    function end(code){res.writeHead(code);res.end()}
    if(req.method!=='POST'||req.headers.origin!==origin||
       req.headers['content-type']!=='application/json')return end(403);
    if(!remaining)return end(429);
    remaining--;
    try{
     let body='';
     req.setEncoding('utf8');
     for await(const chunk of req){
      body+=chunk;
      if(body.length>3*1024*1024)return end(413)
     }
     let report;
     try{report=JSON.parse(body)}catch{return end(400)}
     if(report?.version!==1||!Number.isSafeInteger(report.number)||
        !Array.isArray(report.frames)||report.frames.length>4096)return end(400);
     await mkdir(directory,{recursive:true});
     const path=directory+'/'+Date.now()+'-'+randomUUID()+'.json';
     await writeFile(path,body,{flag:'wx',mode:0o600});
     console.log('FPS trace #'+report.number+' saved to '+path);
     end(201)
    }catch{end(500)}
   })
  }
 }
}
