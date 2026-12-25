// Only confirmed cast receipts feed presentation. Never infer hidden targets or draw identities.
export function castOutcome({hits=0,blocked=0,expectsTargets=false,draw=0,theft=0,cataclysm=false}={}){
 const kind=blocked?(hits?'mixed':'blocked'):expectsTargets&&!hits?'missed':'success';
 return {kind,hits,blocked,draw,theft,cataclysm};
}
export function outcomeCaption(e){
 const o=e.outcome;if(!o)return '';
 if(o.cataclysm)return 'Cataclysm';
 if(o.kind==='blocked')return 'Blocked';
 if(o.kind==='mixed')return o.hits+' hit · '+o.blocked+' blocked';
 if(o.kind==='missed')return 'No target in reach';
 if(o.draw)return o.draw+' weak '+(o.draw===1?'power':'powers')+' drawn';
 if(o.theft)return o.theft+' '+(o.theft===1?'power':'powers')+' stolen';
 return o.hits?o.hits+' hit'+(o.hits===1?'':'s'):'Activated';
}
// The card is opaque throughout its geometric reveal and close; arena effects have their own opacity.
export function cinematicOpacity(t,busy=false){return t>0&&t<1?1:0;}
export function outcomeIntensity(e){return ['blocked','missed'].includes(e.outcome?.kind)?.25:e.outcome?.kind==='mixed'?.68:1;}
