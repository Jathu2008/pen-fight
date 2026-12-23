export const HEARTBEAT_MS=25000, SILENCE_MS=15000, HANDSHAKE_MS=12000, RECONNECT_MS=120000;
export function retryDelay(attempt){return Math.min(10000,1000*2**Math.min(4,Math.max(0,attempt)));}
export function reconnectUntil(now,expiresAt){return Math.min(now+RECONNECT_MS,expiresAt);}
export function heartbeatDecision(now,lastMessage,lastPing,awaiting){if(awaiting&&now-lastPing>=SILENCE_MS&&lastMessage<lastPing)return 'close';if(!awaiting&&now-lastPing>=HEARTBEAT_MS)return 'ping';return 'wait';}
