// One 60-minute page per UTC hour. The oldest and newest hours may both
// be partial, so keep one extra slot. No player or room identifiers.
const minuteMs=60000,week=7*24*60,slots=week/60+1;
class ActivityHistory {
  pages=new Map();
  constructor(kv){this.kv=kv}
  start(minute){
    if(this.first===undefined){
      this.first=this.kv.get('activity/start');
      if(this.first===undefined){
        this.kv.put('activity/start',minute);
        this.first=minute;
      }
    }
    return this.first
  }
  page(hour){
    const slot=hour%slots;
    let page=this.pages.get(slot);
    if(page?.hour!==hour){
      page=this.kv.get('activity/'+slot);
      if(page?.hour!==hour)page={hour,values:new Uint32Array(120)};
      this.pages.set(slot,page);
    }
    return page
  }
  // An admission can raise the instantaneous peak. The first frame of
  // each minute also counts people who stayed connected across it.
  sample(now,players,joined){
    const minute=Math.floor(now/minuteMs);
    if(!joined&&this.last===minute)return;
    this.start(minute);
    const hour=Math.floor(minute/60),page=this.page(hour),offset=2*(minute%60);
    page.values[offset]=Math.max(page.values[offset],players);
    if(joined)page.values[offset+1]++;
    this.kv.put('activity/'+hour%slots,page);
    this.last=minute;
    this.cached=null;
  }
  read(now){
    const minute=Math.floor(now/minuteMs);
    if(this.cached?.minute===minute)return this.cached;
    const first=this.start(minute);
    const series=(length,width)=>{
      const start=minute-length+1;
      const bins=Array.from({length:length/width},()=>[0,0]);
      for(let m=Math.max(first,start);m<=minute;m++){
        const bin=bins[Math.floor((m-start)/width)];
        const {values}=this.page(Math.floor(m/60)),offset=2*(m%60);
        bin[0]=Math.max(bin[0],values[offset]);
        bin[1]+=values[offset+1];
      }
      return bins
    };
    return this.cached={minute,first,day:series(1440,60),week:series(week,360)}
  }
}
