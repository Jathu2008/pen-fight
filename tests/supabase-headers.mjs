import assert from 'node:assert/strict';
import {supabaseHeaders,accountRewardsEnabled,chooseSignature} from '../server/progression.mjs';
const modern='sb_secret_'+'x'.repeat(32),legacy='eyJtest.payload.signature',user='user.jwt.signature';
assert.deepEqual(supabaseHeaders(modern,modern,true),{apikey:modern,'Content-Type':'application/json'});
assert.deepEqual(supabaseHeaders('sb_publishable_test',user,false),{apikey:'sb_publishable_test',Authorization:'Bearer '+user});
assert.deepEqual(supabaseHeaders(legacy,legacy,false),{apikey:legacy,Authorization:'Bearer '+legacy});
assert.equal(accountRewardsEnabled({SUPABASE_SECRET_KEY:modern}),true);
assert.equal(accountRewardsEnabled({SUPABASE_SECRET_KEY:'sb_publishable_test'}),false);
assert.equal(accountRewardsEnabled({}),false);
const calls=[];const original=globalThis.fetch;
try{globalThis.fetch=async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>url.endsWith('/auth/v1/user')?{id:'00000000-0000-4000-8000-000000000001',email_confirmed_at:'2026-12-23'}:{signature:'freezer'}};};await chooseSignature({SUPABASE_SECRET_KEY:modern,SUPABASE_SERVICE_ROLE_KEY:legacy},user,'freezer');assert.equal(calls.length,2);assert.equal(calls[0].options.headers.Authorization,'Bearer '+user);assert.equal(calls[1].options.headers.apikey,modern);assert.equal('Authorization' in calls[1].options.headers,false);}finally{globalThis.fetch=original;}
console.log('Modern key header and preference regression passed');