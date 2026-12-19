// Keep the wire format stable for older rooms. Apply moderation when assigning
// names and publishing records so a rejected name can't stall a whole match.
export function validName(name){
 return typeof name==='string'&&/^[A-Z0-9]{1,8}$/.test(name)&&name!=='BOT'&&name!=='YOU'
}
export function allowedName(name){
 if(!validName(name))return false;
 const folded=name.replace(/[0134578]/g,n=>({0:'O',1:'I',3:'E',4:'A',5:'S',7:'T',8:'B'})[n]);
 return !/(FUCK|SHIT|CUNT|BITCH|NIGG[EA]|FAGG|NAZI|HITLER|^RAPE|COCK|DICK|PUSSY|PORN|ASSHOLE)/.test(folded)
}
