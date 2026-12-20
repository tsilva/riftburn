export function privateView(root,maps,icon){
 root.innerHTML=`
  <div class="toolbar">
   <h2 id="private-title">${icon('lock')} Private arenas</h2>
   <span>PIN protected</span>
  </div>
  <div class="columns"><span>Arena</span><span>Map</span><span>Humans</span><span>Invite code</span></div>
  <div class="parties"></div>
  <p>Waiting for arena data…</p>`;
 const rows=root.querySelector('.parties'),empty=root.querySelector('p');
 root.querySelector('.columns').hidden=true;
 return function draw(active){
  const rooms=new Map(active.map(party=>[party.arena,party]));
  empty.textContent='No private arenas active.';
  root.querySelector('.columns').hidden=!rooms.size;
  empty.hidden=!!rooms.size;
  for(const row of Array.from(rows.children))if(!rooms.has(row.dataset.arena))row.remove();
  for(const [arena,party] of rooms){
   let row=rows.querySelector('[data-arena="'+arena+'"]');
   if(!row){
    row=document.createElement('div');
    row.dataset.arena=arena;
    row.innerHTML=`<span>${icon('lock')} ${arena}</span><span><img alt=""><b></b></span>
     <span class="count"><b></b><small>/32</small></span><button><code></code>${icon('copy')}</button>`;
    rows.append(row);
    const button=row.querySelector('button');
    button.title='Copy invite code';
    button.onclick=async()=>{
     const code=button.querySelector('code').textContent;
     try{
      await navigator.clipboard.writeText(code);
      button.title='Copied';
      button.classList.add('copied');
      setTimeout(()=>{button.classList.remove('copied');button.title='Copy invite code'},1600)
     }catch{
      const selection=getSelection();
      selection.selectAllChildren(button.querySelector('code'));
      button.title='Copy the selected code'
     }
    }
   }
   const map=maps[party.map];
   if(row.querySelector('b').textContent!==map.name){
    row.querySelector('b').textContent=map.name;
    row.querySelector('img').src=map.art
   }
   row.querySelector('.count b').textContent=party.humans;
   row.querySelector('code').textContent=party.code;
   row.querySelector('button').setAttribute('aria-label','Copy private arena '+arena+' invite code '+party.code)
  }
 }
}
