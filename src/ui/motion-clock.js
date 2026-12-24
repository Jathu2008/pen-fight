// UI-only frame scheduler. Gameplay retains its independent simulation clock.
// Pending work is demand-driven, cancellable, and shares a single browser frame.
export function createMotionClock(request,cancel){
 const pending=new Map();let handle=0,next=0;
 function schedule(){if(!handle&&pending.size)handle=request(flush);}
 function flush(time){handle=0;const ids=[...pending.keys()];for(const id of ids){const callback=pending.get(id);if(!callback)continue;pending.delete(id);try{callback(time);}catch(error){queueMicrotask(()=>{throw error;});}}schedule();}
 return {request(callback){const id=++next;pending.set(id,callback);schedule();return id;},cancel(id){pending.delete(id);if(!pending.size&&handle){cancel(handle);handle=0;}},get pending(){return pending.size;}};
}
const clock=createMotionClock(cb=>requestAnimationFrame(cb),id=>cancelAnimationFrame(id));
export const requestMotionFrame=cb=>clock.request(cb),cancelMotionFrame=id=>clock.cancel(id);
