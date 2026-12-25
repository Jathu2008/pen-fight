export const CAST_INTRO_MS=1400;
export function cinematicProgress(cast,clock){return cast?Math.max(0,Math.min(1,(clock-cast.start)/CAST_INTRO_MS)):null;}
