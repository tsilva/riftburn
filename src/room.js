// The server chooses the room. No device discovery or client-hosted matches.
export const endpoint='wss://riftburn-arena.eng-tiago-silva.workers.dev/ws';

export function connectRoom(api,{Socket=WebSocket,nickname,random}={}){
  let socket,closed=false,ready=false,label='CONNECTING',attempt=0,timer;
  let previous='',last=0,sent=0;
  function retry(ws,reason){
    if(closed||ws!==socket)return;
    socket=null;ready=false;label=reason;
    clearTimeout(timer);
    timer=setTimeout(open,Math.min(10000,750*2**attempt++));
    try{ws?.close()}catch{}
  }
  function open(){
    if(closed)return;
    let ws;
    try{ws=socket=new Socket(endpoint+'?suit='+api.suit()+(nickname?'&join=1':''))}
    catch{return retry(socket,'RECONNECTING')}
    let self;
    const timeout=()=>retry(ws,'RECONNECTING');
    timer=setTimeout(timeout,9000);
    ws.onclose=()=>retry(ws,'RECONNECTING');
    ws.onerror=timeout;
    ws.onmessage=({data})=>{
      if(closed||ws!==socket)return;
      let state;
      try{state=JSON.parse(data)}catch{return timeout()}
      if(state?.full)return retry(ws,'ALL ARENAS FULL');
      if(!self){
        if(typeof state?.id!=='string'||!state.id)return timeout();
        self=state.id;
        if(nickname)ws.send(JSON.stringify({nickname,random}));
        return;
      }
      if(!api.receive(self,state))return;
      if(!ready){previous='';last=sent=-Infinity}
      ready=true;attempt=0;
      label='';
      clearTimeout(timer);timer=setTimeout(timeout,5000);
    };
  }
  open();
  return {
    get ready(){return ready},
    get status(){return label},
    update(time){
      if(!ready||time-last<50||socket.readyState!==1||socket.bufferedAmount>4096)return;
      last=time;
      const input=api.controls();
      if(api.hidden())input[0]=input[1]=input[2]=input[6]=0;
      const data=JSON.stringify(input);
      const active=input[0]||input[1]||input[6];
      if(previous===data&&time-sent<(active?350:5000))return;
      try{socket.send(data);previous=data;sent=time}
      catch{retry(socket,'RECONNECTING')}
    },
    leave(){
      closed=true;ready=false;clearTimeout(timer);socket?.close();
    }
  };
}
