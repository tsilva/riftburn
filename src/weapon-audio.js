// Bake each weapon's mechanical and tonal layers into its shot once. Keep
// the original transient, spatial falloff and a single source per trigger.
export function forgeShot(context,name,source){
 const {min,round,sin}=Math,TAU=2*Math.PI;
 const durations={slash:.46,pulse:.38,twins:.24,blast:1.15,arc:.55,railgun:1.42,nova:1.1};
 const rate=source?.buffer.sampleRate||22050;
 const buffer=context.createBuffer(1,round(rate*durations[name]),rate);
 const out=buffer.getChannelData(0),dry=source?.buffer.getChannelData(0);
 let seed=341,low=0;
 for(let i=0;i<out.length;i++){
  const t=i/rate;
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const noise=seed/2147483648-1;
  low+=(noise-low)*.24;
  const decay=(speed,start=0)=>t<start?0:Math.exp(-(t-start)*speed);
  const tone=hz=>sin(TAU*hz*t);
  let layer;
  switch(name){
   case 'slash': // Air displaced by the hook, followed by loose chain links.
    layer=2.2*low*sin(Math.PI*min(1,t/.21))**2+
     (.38*tone(1367)+.29*tone(2161)+.32*noise)*(decay(49,.07)+.76*decay(52,.145)+.45*decay(45,.24));
    break;
   case 'pulse': // A pair of detuned voices falling through the glass.
    layer=.25*(tone(670-620*t)+tone(678-620*t))*decay(10)+.54*tone(145)*decay(32);
    break;
   case 'twins': // Brass ping and the drum indexing. The off hand plays a minor third higher.
    layer=(.51*tone(330)+.35*tone(990))*decay(20)+.51*noise*decay(100,.053);
    break;
   case 'blast': // Inharmonic church bell, then the pump travelling back and forward.
    layer=(.34*tone(131)+.24*tone(261)+.14*tone(312)+.13*tone(523))*decay(3.9,.024)
     +low*(1.4*decay(36,.19)+1.9*decay(52,.34));
    break;
   case 'arc': // A rising arc breaks into short electrical discharges.
    layer=(.41*tone(115+840*t)+.64*(noise-low))*(.45+.55*tone(42)**4)*decay(6);
    break;
   case 'railgun': // Splintering facets trail the main bolt.
    layer=.21*(tone(1175)+tone(1760)+tone(2349))*(decay(12,.034)+.5*decay(9,.126));
    break;
   case 'nova': // Furnace roar and heavy jaws snapping shut.
    layer=(.62*tone(85-39*t)+1.5*low)*decay(3.7)+(.72*tone(168)+.65*noise)*decay(33,.29);
    break
  }
  const sample=dry&&t<source.tail?dry[i]||0:0;
  out[i]=Math.tanh(sample+layer)*min(1,t*900,(buffer.duration-t)*36)
 }
 return {buffer,level:source?.level??1.35,tail:buffer.duration,last:-1}
}
