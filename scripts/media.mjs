import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import arenas from '../src/arenas.json' with {type:'json'};
import {createEnemyAudio} from '../src/enemy-audio.js';
import recordings from '../src/enemy-samples.json' with {type:'json'};
import sounds from '../src/sounds.json' with {type:'json'};
import roster from '../image-assets/avatars/roster.json' with {type:'json'};

// Differences between adjacent PCM bytes compress better than absolute values.
// Keep the original unsigned data for offline builds and source audio checks.
export function deltaSamples(){
 return Object.fromEntries(Object.entries(sounds).map(([name,[source,hz,level,tail,data]])=>{
  const bytes=Buffer.from(data,'base64');
  for(let i=bytes.length-1;i>0;i--)bytes[i]-=bytes[i-1];
  return [name,[source,hz,level,tail,bytes.toString('base64'),true]]
 }))
}

// The publisher versions every JS chunk through the release import map.
// Keep large media in individual, addressable modules, with normal source maps.
export function mediaPacks(){
 const files=new Map(),hashes={},artHashes={};
 function add(name,path,type='image/webp'){
  if(files.has(name))return;
  const bytes=readFileSync(path);
  const digest=createHash('sha256').update(bytes).digest('hex');
  if(type==='audio/mpeg')hashes[name]=digest;
  else artHashes[name]=createHash('sha256').update('data:image/webp;base64,'+bytes.toString('base64')).digest('hex');
  files.set(name,{path,file:name+'-'+digest.slice(0,12)+'.js',type})
 }
 for(const {sheet,track} of arenas){
  add(sheet+'-gate','src/'+sheet+'-gate.webp');
  add(sheet+'-art','src/'+sheet+'-enemies.webp');
  add(track,'src/'+track+'.mp3','audio/mpeg')
 }
 add('reconnect','src/reconnect.webp');
 add('orchard-scene','src/orchard-scene.webp');
 add('meridian-scene','src/meridian-scene.webp');
 add('cinder-scene','src/cinder-scene.webp');
 add('frost-scene','src/frost-scene.webp');
 add('mint-scene','src/mint-scene.webp');
 // Append after the arena songs to preserve their numbered cache slots.
 add('iron-vespers','src/iron-vespers.mp3','audio/mpeg');
 for(const kind of ['portraits','faces','preview']){
  const count=roster.characters.length+(kind==='faces'?0:4);
  const rows=kind==='portraits'?4:8;
  for(let i=0;i<count/rows;i++){
   const key=kind+'-'+i;
   add(key,'src/avatars/'+key+'.webp')
  }
 }
 const prefix='virtual:riftburn-media-';
 function source(name){
  const {path,type}=files.get(name);
  return 'export default "data:'+type+';base64,'+readFileSync(path,'base64')+'"'
 }
 return {
  name:'riftburn-media',
  config(){
   return {define:{
    __MEDIA_FILES__:JSON.stringify(Object.fromEntries(Array.from(files,([k,v])=>[k,v.file]))),
    __MUSIC_HASHES__:JSON.stringify(hashes),
    __ART_HASHES__:JSON.stringify(artHashes),
    __ARENAS__:JSON.stringify(arenas.map((arena,id)=>id?{name:arena.name,sheet:arena.sheet,theme:arena.theme}:arena))
   }}
  },
  configureServer(server){
   server.middlewares.use('/riftburn-media',(req,res,next)=>{
    const name=req.url.slice(1).split('?')[0];
    if(!files.has(name))return next();
    res.setHeader('Content-Type','text/javascript');
    res.end(source(name))
   })
  },
  buildStart(){
   if(this.meta.watchMode)return;
   for(const [name,{file}] of files)this.emitFile({type:'chunk',preserveSignature:'strict',id:prefix+name,fileName:'assets/'+file})
  },
  resolveId(id){
   if(id.startsWith(prefix)||id.startsWith('virtual:riftburn-'))return id
  },
  load(id){
   if(id.startsWith(prefix))return source(id.slice(prefix.length));
   if(id==='virtual:riftburn-sounds')return 'export default '+JSON.stringify(deltaSamples());
   if(id.startsWith('virtual:riftburn-voices-')){
    const arena=arenas[Number(id.split('-').pop())];
    const names=createEnemyAudio().required(arena.enemies);
    const clips=Object.fromEntries(Array.from(names,name=>[name,recordings[name]]));
    return 'export default '+JSON.stringify(clips)
   }
   if(id==='virtual:riftburn-maps'){
    const pages=[];
    for(let i=1;i<arenas.length;i+=8)pages.push("()=>import('virtual:riftburn-layouts-"+i+"')");
    const voices=arenas.map((_,i)=>"()=>import('virtual:riftburn-voices-"+i+"')");
    return 'const pages=['+pages.join(',')+'];export const loadLayout=id=>pages[(id-1)>>3]().then(m=>m.default[(id-1)%8]);'+
     'const voices=['+voices.join(',')+'];export const loadEnemySamples=id=>voices[id]().then(m=>m.default)'
   }
   if(id.startsWith('virtual:riftburn-layouts-')){
    const start=Number(id.split('-').pop());
    return 'export default '+JSON.stringify(arenas.slice(start,start+8))
   }
  }
 }
}
