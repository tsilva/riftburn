import {createServer} from 'vite';
import {parseArgs} from 'node:util';
import {traceServer} from './trace-server.mjs';
const {values:{port,trace}}=parseArgs({options:{port:{type:'string',default:'auto'},trace:{type:'boolean'}}});
const server=await createServer({
 plugins:trace?[traceServer()]:[],
 server:{host:'127.0.0.1',port:port==='auto'?0:Number(port),strictPort:true,
  watch:trace?{ignored:['**/.local/evidence/fps/**']}:undefined}
});
await server.listen();
const address=server.httpServer.address();
console.log('Riftburn local: http://127.0.0.1:'+address.port+'/'+(trace?'?fps=trace':''));
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{await server.close();process.exit(0)});
