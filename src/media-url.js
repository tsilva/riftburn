// Older browsers with import maps may lack import.meta.resolve. The
// packager emits exact, absolute keys for graph-relative media requests.
const importsByDocument=new WeakMap();
export function mediaURL(file,meta,doc=document){
 if(meta.resolve)return meta.resolve('./'+file);
 const relative=new URL(file,meta.url).href;
 let imports=importsByDocument.get(doc);
 if(!imports){
  const map=doc.querySelector('script[type="importmap"]');
  if(!map)return relative;
  imports=JSON.parse(map.textContent).imports??{};
  importsByDocument.set(doc,imports)
 }
 return imports[relative]??relative
}
