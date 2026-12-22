// Filtering changes the visible IDs, never the saved rotation.
export function mapCatalog(layouts){
 const ids=layouts.map((_,id)=>id);
 const selected=new Set(ids);
 let saved=ids;
 function selectAll(checked){
  selected.clear();
  if(checked)for(const id of ids)selected.add(id)
 }
 function matches(query,only){
  const term=query.trim().toLowerCase().replaceAll('’',"'");
  const number=/^#?\d+$/.test(term)?Number(term.replace('#','')):null;
  return ids.filter(id=>(!only||selected.has(id))&&
   (number!==null?id+1===number:layouts[id].name.toLowerCase().replaceAll('’',"'").includes(term)))
 }
 function restore(reset=false){
  if(reset)saved=ids;
  selected.clear();
  for(const id of saved)selected.add(id)
 }
 return {selected,selectAll,matches,restore,
  save(){if(selected.size)saved=[...selected]},
  rotation:()=>saved.slice()
 }
}

export function createMapPicker(picker,layouts,{addChoice,choosePlayer,roundDurations,roundSeconds,pageCache,loadGate,title}){
 const form=picker.form,dialog=form.closest('dialog');
 const submit=form.querySelector('[type=submit]'),back=form.querySelector('[data-maps]');
 const find=selector=>picker.querySelector(selector);
 const settings=find('.arena-settings'),edit=find('[data-rotation]'),heading=find('strong');
 const editor=find('.map-editor'),grid=find('.map-grid'),empty=find('.map-empty');
 const search=find('[type=search]'),selectedOnly=find('[data-selected]');
 const discard=form.querySelector('[data-discard]'),action=submit.querySelector('span');
 const catalog=mapCatalog(layouts),{selected}=catalog;
 const duration=find('select');
 for(const seconds of roundDurations){
  const minutes=seconds/60;
  duration.add(new Option(minutes+(minutes===1?' minute':' minutes'),seconds))
 }
 search.hidden=selectedOnly.hidden=layouts.length<=6;
 edit.disabled=false;
 let only=false,editingPlayer=false;
 // Keep only small previews and decode them as rows scroll into view.
 const preview=pageCache(12,async sheet=>{
  const image=await loadGate(sheet);
  const thumb=document.createElement('canvas');
  thumb.width=160;thumb.height=90;
  thumb.getContext('2d').drawImage(image,0,120,1024,563,0,0,160,90);
  return thumb
 });
 const visible=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
   if(!isIntersecting||!target.isConnected)continue;
   visible.unobserve(target);
   const id=Number(target.firstChild.value);
   preview(layouts[id].sheet).then(source=>{
    if(!target.isConnected)return;
    const canvas=source.cloneNode();
    canvas.getContext('2d').drawImage(source,0,0);
    target.append(canvas)
   }).catch(()=>{}) // A missing preview must not block selecting a map.
  }
 },{root:grid});
 function update(){
  selectedOnly.textContent='Selected ('+selected.size+')';
  selectedOnly.setAttribute('aria-pressed',String(only));
  submit.disabled=!selected.size
 }
 function render(){
  const ids=catalog.matches(search.value,only);
  visible.disconnect();
  grid.replaceChildren();
  grid.hidden=!ids.length;
  empty.hidden=!!ids.length;
  empty.textContent=ids.length?'':only?'No selected maps found.':'No maps found.';
  for(const id of ids){
   const tile=addChoice('.map-grid','arenaMap',id,layouts[id].name,'checkbox');
   tile.firstChild.checked=selected.has(id);
   const name=document.createElement('span');
   name.textContent=layouts[id].name;
   tile.append(name);
   visible.observe(tile)
  }
  grid.scrollTop=0;
  update()
 }
 grid.onchange=({target})=>{
  const id=Number(target.value);
  if(target.checked)selected.add(id);
  else selected.delete(id);
  if(only){
   const index=Array.from(grid.children).indexOf(target.parentElement);
   const top=grid.scrollTop;
   render();
   grid.scrollTop=top;
   (grid.children[index]?.firstChild??grid.lastChild?.firstChild??selectedOnly).focus()
  }else update()
 };
 function all(checked){
  catalog.selectAll(checked);
  search.value='';
  only=false;
  render()
 }
 find('[data-all]').onclick=()=>all(true);
 find('[data-clear]').onclick=()=>all(false);
 selectedOnly.onclick=()=>{only=!only;render()};
 search.oninput=()=>render();
 search.onkeydown=e=>{
  if(e.key==='Enter'){
   e.preventDefault();
   grid.querySelector('input')?.focus()
  }
 };
 edit.onclick=()=>{
  settings.hidden=true;
  editor.hidden=discard.hidden=false;
  title('CHOOSE MAPS');
  action.textContent='Done';
  search.value='';
  only=false;
  render();
  grid.querySelector('input').focus()
 };
 function show(reset){
  picker.hidden=false;
  form.querySelector('.join-options').hidden=back.hidden=true;
  dialog.querySelector('.arena-label').textContent='Private arena';
  form.scrollTop=0;
  visible.disconnect();
  grid.replaceChildren();
  catalog.restore(reset);
  if(reset)duration.value=String(roundSeconds);
  editor.hidden=discard.hidden=true;
  settings.hidden=submit.disabled=false;
  title('ARENA SETUP');
  action.textContent='Choose character';
  heading.textContent=selected.size===1?layouts[selected.values().next().value].name:
   'Shuffle '+(selected.size===layouts.length?'all ':'')+selected.size+' maps';
  edit.focus()
 }
 function finish(save){
  if(editor.hidden)return false;
  if(save)catalog.save();
  show(false);
  return true
 }
 discard.onclick=()=>finish(false);
 back.onclick=()=>{editingPlayer=true;show(false)};
 dialog.onclose=()=>{editingPlayer=false;finish(false)};
 dialog.oncancel=e=>{
  if(!back.hidden){e.preventDefault();back.click()}
  else if(!picker.hidden&&finish(false))e.preventDefault()
 };
 return {
  settings:()=>({mapPool:catalog.rotation(),duration:Number(duration.value)}),
  summary:()=>heading.textContent+' · '+duration.value/60+' min',
  show,
  advance(){if(!submit.disabled&&!finish(true))choosePlayer(editingPlayer)}
 }
}
