import assert from 'node:assert/strict';
import {adminRequest} from '../server/progression.mjs';
const actual='00000000-0000-4000-8000-000000000001',target='00000000-0000-4000-8000-000000000002',env={SUPABASE_SECRET_KEY:'sb_secret_test'},calls=[],original=globalThis.fetch;
try {
 globalThis.fetch=async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>url.endsWith('/auth/v1/user')?{id:actual,email_confirmed_at:'2026-12-24'}:{allowed:true}};};
 await adminRequest(env,'user.jwt.signature',{action:'status',actor:target});
 assert.equal(JSON.parse(calls[1].options.body).p_actor,actual);
 assert.equal(calls[1].options.headers.apikey,env.SUPABASE_SECRET_KEY);
 assert.equal('Authorization' in calls[1].options.headers,false);
 await adminRequest(env,'user.jwt.signature',{action:'tokens',target,reason:'Testing',value:44,actor:target});
 assert.equal(JSON.parse(calls[3].options.body).p_actor,actual);
 assert.equal(JSON.parse(calls[3].options.body).p_target,target);
 await assert.rejects(adminRequest(env,'user.jwt.signature',{action:'tokens',target,value:100}));
 await assert.rejects(adminRequest(env,'user.jwt.signature',{action:'sql',value:'anything'}));
 await assert.rejects(adminRequest(env,'bad',{action:'status'}));
 globalThis.fetch=async(url,options)=>({ok:!url.includes('/rpc/'),json:async()=>({id:actual,email_confirmed_at:'2026-12-24'})});
 await assert.rejects(adminRequest(env,'user.jwt.signature',{action:'status'}));
}finally{globalThis.fetch=original;}
console.log('Admin identity, server-only key, request validation and rejection checks passed');