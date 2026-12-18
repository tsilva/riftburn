// The CDN stores each song as a gzip-compressed JSON data URL, independent
// of the Vite module graph. Only the active song is fetched and expanded.
export async function musicFile(url,request=fetch){
 const response=await request(url,{credentials:'omit'});
 if(!response.ok)throw Error('Music unavailable');
 // A static server may serve .json.gz as encoded JSON. Fetch already
 // expands that response. R2 stores the compressed file as application/gzip.
 const json=response.headers.get('content-type')?.startsWith('application/json')
  ?response:new Response(response.body.pipeThrough(new DecompressionStream('gzip')));
 const data=await json.json();
 if(typeof data!=='string'||!data.startsWith('data:audio/mpeg;base64,'))throw Error('Invalid song');
 return {default:data}
}
