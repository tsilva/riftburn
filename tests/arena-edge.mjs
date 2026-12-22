// Loopback workerd has no Cloudflare proxy. Simulate independent visitors
// for capacity tests and one shared address for the burst test.
import worker from './arena.mjs';
export {Crucible} from './arena.mjs';
let visitor=0;
export default {
  fetch(request,env,ctx){
    const url=new URL(request.url);
    if(url.pathname==='/friends'){
      request=new Request(request);
      request.headers.set('CF-Connecting-IP','192.0.2.'+(url.searchParams.has('burst')?1:++visitor+1));
    }
    return worker.fetch(request,env,ctx)
  }
};
