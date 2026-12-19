import {cachedArt} from './art-cache.js';

// Fetch data without importing the module. Imported exports (including their
// base64 strings) would stay rooted for the entire lifetime of the tab.
export const trackHashes=__MUSIC_HASHES__;
const mediaFiles=__MEDIA_FILES__,artHashes=__ART_HASHES__;
export async function media(name){
 const file=mediaFiles[name];
 if(!file)throw Error('Missing media '+name);
 if(!import.meta.env.DEV&&artHashes[name])return cachedArt(name,artHashes[name],()=>download(name,file));
 return download(name,file)
}
async function download(name,file){
 const url=import.meta.env.DEV?'/riftburn-media/'+name:
  import.meta.resolve?import.meta.resolve('./'+file):new URL(file,import.meta.url);
 const response=await fetch(url);
 if(!response.ok)throw Error('Media unavailable '+name);
 // The release may add debug IDs around the export. Never execute the response.
 const text=await response.text();
 const data=text.match(/data:(?:image\/webp|audio\/mpeg);base64,[A-Za-z0-9+/]+=*/);
 if(!data)throw Error('Invalid media '+name);
 return {default:data[0]}
}
