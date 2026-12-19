// A small LRU for decoded pages. Pending work is shared, failures are retryable,
// and a slow completion cannot reinsert an already evicted entry.
export function pageCache(limit,load){
 const entries=new Map();
 function touch(key){
  const entry=entries.get(key);
  if(entry&&entries.size>1){entries.delete(key);entries.set(key,entry)}
  return entry
 }
 function get(key){
  const existing=touch(key);
  if(existing)return existing.promise;
  if(entries.size>=limit)entries.delete(entries.keys().next().value);
  const entry={};
  entries.set(key,entry);
  entry.promise=load(key).then(value=>entry.value=value).catch(error=>{
   if(entries.get(key)===entry)entries.delete(key);
   throw error
  });
  return entry.promise
 }
 get.peek=key=>touch(key)?.value;
 return get
}
