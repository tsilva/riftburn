// The Worker has no asset fetch on its simulation path. Store the common
// floor and wall tiles in two bits, with a four-bit extension for rarer tiles.
// Decode a map only when its geometry is requested.
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const tiles='.P#BTW~ha=n123456';

function pack(rows){
 let data='',bits=0,count=0;
 for(const tile of rows.join('')){
  const index=tiles.indexOf(tile);
  if(index<0)throw Error('Unknown arena tile '+tile);
  const width=index<3?2:6;
  bits=bits<<width|(index<3?index:48+index-3);
  count+=width;
  if(count>=6){
   count-=6;
   data+=alphabet[bits>>count&63]
  }
 }
 if(count)data+=alphabet[bits<<(6-count)&63];
 return data
}

// This function is included verbatim in the standalone Worker.
function unpack(data,side,alphabet,tiles){
 let bits=0,count=0,index=0;
 function read(width){
  if(count<width){
   bits=bits<<6|alphabet.indexOf(data[index++]);
   count+=6
  }
  count-=width;
  return bits>>count&((1<<width)-1)
 }
 return Array.from({length:side},()=>{
  let row='';
  while(row.length<side){
   const code=read(2);
   row+=tiles[code===3?3+read(4):code]
  }
  return row
 })
}

module.exports=function workerLayouts(arenas){
 const side=arenas[0].tiles.length;
 // Multiple rosters can share one battlefield. Store identical tile data once.
 const geometry=new Map();
 const packed=arenas.map(({tiles:rows,track,sheet,...layout})=>{
  if(rows.length!==side||rows.some(row=>row.length!==side))throw Error('Invalid map dimensions');
  const data=pack(rows);
  if(!geometry.has(data))geometry.set(data,geometry.size);
  return {...layout,data:geometry.get(data)}
 });
 return '((maps)=>('+JSON.stringify(packed)+').map(({data,...layout})=>({...layout,get tiles(){return ('+
  unpack.toString()+')(maps[data],'+side+','+JSON.stringify(alphabet)+','+JSON.stringify(tiles)+')}})))('+JSON.stringify([...geometry.keys()])+')'
};
