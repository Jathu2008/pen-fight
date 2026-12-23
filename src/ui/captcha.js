// Turnstile is loaded only for an explicit email authentication action.
const SITE_KEY='0x4AAAAAAG-RoNBd-xAxk-Im';
let loader,widget,token='',epoch=0;
function api(){
 if(window.turnstile)return Promise.resolve(window.turnstile);
 if(!loader)loader=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;
  const timer=setTimeout(()=>bad(),20000);
  function bad(){clearTimeout(timer);script.remove();loader=null;reject(Error('Security check unavailable. Retry or use Google sign-in.'));}
  script.onerror=bad;script.onload=()=>{if(!window.turnstile){bad();return;}window.turnstile.ready(()=>{clearTimeout(timer);resolve(window.turnstile);});};
  document.head.append(script);
 });
 return loader;
}
export function stopCaptcha(){epoch++;token='';if(widget!=null){try{window.turnstile.remove(widget);}catch{}widget=null;}}
export async function startCaptcha(container,notify){
 stopCaptcha();const ticket=epoch;
 try{
  const cf=await api();if(ticket!==epoch)return;
  widget=cf.render(container,{sitekey:SITE_KEY,size:'flexible',theme:'auto',callback:value=>{if(ticket===epoch){token=value;notify(true);}},
   'expired-callback':()=>{if(ticket===epoch){token='';notify(false);}},
   'error-callback':()=>{if(ticket===epoch){token='';notify(false);}},
   'timeout-callback':()=>{if(ticket===epoch){token='';notify(false);}}});
 }catch{if(ticket===epoch)notify(false);}
}
export function captchaToken(){if(!token)throw Error('Complete the security check before continuing.');return token;}
export function resetCaptcha(){token='';if(widget!=null)try{window.turnstile.reset(widget);}catch{}}
