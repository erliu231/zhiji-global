export const identity={id:'desktop',key:'local-desktop',admin:false,byline:'本机用户'};
export async function identify(){return identity}
export function json(value,status=200){return Response.json(value,{status})}
export async function readBody(req,limit){
 const text=await req.text();
 return text.length<=limit?text:null;
}
