import {createServer} from 'vite';
import {parseArgs} from 'node:util';
const {values:{port}}=parseArgs({options:{port:{type:'string',default:'auto'}}});
const server=await createServer({server:{host:'127.0.0.1',port:port==='auto'?0:Number(port),strictPort:true}});
await server.listen();
const address=server.httpServer.address();
console.log('Riftburn local: http://127.0.0.1:'+address.port+'/');
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{await server.close();process.exit(0)});
