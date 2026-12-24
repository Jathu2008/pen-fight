export const MOTION=Object.freeze({instant:0,fast:.72,balanced:1,cinematic:1.35});
export const timing=Object.freeze({press:110,hover:320,tab:440,panel:520,screen:650,artifact:850,victory:1300,achievement:1400});
export function motionDuration(ms,mode=globalThis.document?.documentElement?.dataset.motionSpeed||'balanced'){return Math.round(ms*(MOTION[mode]??1));}
export const boundedScale=n=>[90,100,110,120].includes(Number(n))?Number(n):100;
export const backgroundLevel=n=>['off','low','normal','high'].includes(n)?n:'normal';
