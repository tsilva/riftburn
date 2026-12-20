import {readHistory} from './stats-data.js';

const number=n=>n.toLocaleString();
const shortTime=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const shortDate=new Intl.DateTimeFormat(undefined,{day:'numeric',month:'short'});
const label=(minute,date=false)=>(date?shortDate:shortTime).format(minute*60000);
function scale(high){
 const unit=10**Math.floor(Math.log10(Math.max(1,high/4)));
 return Math.max(4,4*unit*Math.ceil(high/(4*unit)))
}

export function historyView(root,demo,icon,request){
 root.innerHTML=`
  <div class="toolbar">
   <h2 id="history-title">${icon('trend')} Human activity</h2>
   <div class="toggle" role="group" aria-label="History range">
    <button aria-pressed="true" data-window="day">24 hours</button>
    <button aria-pressed="false" data-window="week">7 days</button>
   </div>
  </div>
  <div class="summary">
   <div class="peak"><b>–</b> Peak concurrent players</div>
   <div class="sessions"><b>–</b> Total sessions</div>
   <span class="interval"></span>
  </div>
  <div class="chart">
   <div class="graph" aria-hidden="true"></div>
   <input type="range" min="0" aria-label="Inspect player counts by time" hidden>
   <div class="cursor" hidden></div>
   <output hidden></output>
  </div>
  <div class="history-note" role="status">Loading history…</div>`;
 const find=selector=>root.querySelector(selector);
 const graph=find('.graph'),note=find('.history-note'),slider=find('input');
 const cursor=find('.cursor'),tip=find('output');
 const ranges=root.querySelectorAll('button');
 let range='day',data,loading=false,timer,failed=false;
 function hide(){tip.hidden=cursor.hidden=true}
 function details(i){
  const bins=data[range],step=range==='day'?60:360;
  const end=data.minute+1-(bins.length-i-1)*step,start=Math.max(data.first,end-step);
  const title=label(end-step,true)+' · '+label(end-step)+' – '+label(end);
  if(start>=end)return [title,'No data yet'];
  const [peak,sessions]=bins[i];
  return [label(start,true)+' · '+label(start)+' – '+label(end),
   number(peak)+' peak · '+number(sessions)+(sessions===1?' session':' sessions')]
 }
 function inspect(index){
  if(!data)return;
  const i=Math.max(0,Math.min(index,slider.max));
  const position=(i+.5)/data[range].length*100+'%';
  slider.value=i;
  const lines=details(i);
  slider.setAttribute('aria-valuetext',lines.join(', '));
  tip.textContent=lines.join('\n');
  cursor.style.left=position;
  tip.style.left='clamp(85px,'+position+',100% - 85px)';
  tip.hidden=cursor.hidden=false
 }
 slider.oninput=slider.onfocus=()=>inspect(+slider.value);
 slider.onpointermove=e=>{
  const bounds=graph.getBoundingClientRect();
  inspect(Math.floor((e.clientX-bounds.left)/bounds.width*data[range].length))
 };
 slider.onblur=slider.onpointerleave=hide;
 slider.onkeydown=e=>{if(e.key==='Escape')hide()};
 function draw(){
  hide();
  const day=range==='day',step=day?60:360;
  find('.interval').textContent='Public arenas · '+(day?'Hourly':'6-hour intervals')+' · Local time';
  note.textContent=failed?(data?'Updates paused. Retrying…':'History unavailable. Retrying…'):'';
  if(!data)return;
  const bins=data[range],count=bins.length,start=data.minute+1-count*step;
  const first=Math.max(0,Math.floor((data.first-start)/step));
  const covered=bins.slice(first),peak=Math.max(...covered.map(b=>b[0]));
  const total=covered.reduce((sum,b)=>sum+b[1],0);
  find('.peak b').textContent=number(peak);
  find('.sessions b').textContent=number(total);
  if(first>0||data.first>start){
   note.textContent+=' Showing data since '+label(data.first,true)+' at '+label(data.first)+'.'
  }else if(!peak&&!total)note.textContent+=' No public activity in this period.';
  const left=scale(peak),right=scale(Math.max(...covered.map(b=>b[1])));
  const w=1000,h=150,dx=w/count,x=i=>(i+.5)*dx,y=v=>h*(1-v/left);
  const points=covered.map(([v],i)=>[x(i+first),y(v)]);
  const path='M'+points.map(pair=>pair.join(',')).join(' L');
  let ticks='',grid='',bars='';
  for(let i=0;i<=4;i++){
   const top=i*25+'%';
   ticks+=`<span class="axis left" style="top:${top}">${number(left*(4-i)/4)}</span>
    <span class="axis right" style="top:${top}">${number(right*(4-i)/4)}</span>`;
   grid+=`<path d="M0 ${i*h/4}H${w}"/>`
  }
  for(let i=first;i<count;i++){
   const size=bins[i][1]/right*h;
   bars+=`<rect x="${x(i)-dx*.27}" y="${h-size}" width="${dx*.54}" height="${size}" rx="2"/>`
  }
  for(let i=0;i<=count;i+=4){
   const text=i===count?'Now':label(start+i*step,!day);
   ticks+=`<span class="tick ${i%8&&i!==count?'minor':''}" style="left:${100*i/count}%">${text}</span>`
  }
  graph.innerHTML=`<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
   <defs>
    <linearGradient id="glow" x1="0" y1="0" x2="0" y2="1">
     <stop stop-color="#ff7439" stop-opacity=".32"/><stop offset="1" stop-color="#ff7439" stop-opacity=".01"/>
    </linearGradient>
    <pattern id="missing" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 10L10 0" stroke="#333139" stroke-width="1"/></pattern>
   </defs>
   <g stroke="#37353e" stroke-width="1">${grid}</g>
   <rect fill="url(#missing)" width="${first*dx}" height="${h}"/>
   <g fill="#9581ed" opacity=".66">${bars}</g>
   <path fill="url(#glow)" d="${path} V${h} H${x(first)}Z"/>
   <path d="${path}" fill="none" stroke="#ff8448" stroke-linejoin="round" stroke-width="2.7" vector-effect="non-scaling-stroke"/>
  </svg>${ticks}`+points.map(([px,py],i)=>
   `<i class="${bins[first+i][0]===peak&&peak?'high':''}" style="left:${px/w*100}%;top:${py/h*100}%"></i>`).join('');
  slider.hidden=false;
  slider.max=count-1;
  slider.value=count-1;
  slider.setAttribute('aria-valuetext',details(count-1).join(', '))
 }
 for(const button of ranges)button.onclick=()=>{
  range=button.dataset.window;
  for(const other of ranges)other.setAttribute('aria-pressed',other===button);
  draw()
 };
 async function refresh(){
  clearTimeout(timer);
  if(loading||document.hidden)return;
  loading=true;
  try{
   data=import.meta.env.DEV&&demo?(await import('./stats-preview.js')).previewHistory(demo):await readHistory(request);
   failed=false
  }catch{failed=true}
  loading=false;
  draw();
  if(!document.hidden)timer=setTimeout(refresh,failed?15000:60000)
 }
 document.addEventListener('visibilitychange',refresh);
 refresh()
}
