// Older browsers with import maps may lack import.meta.resolve. The
// packager emits exact, absolute keys for graph-relative media requests.
export function mediaURL(file,meta,doc=document){
 if(meta.resolve)return meta.resolve('./'+file);
 const relative=new URL(file,meta.url).href;
 const map=doc.querySelector('script[type="importmap"]');
 return map?JSON.parse(map.textContent).imports?.[relative]??relative:relative
}
