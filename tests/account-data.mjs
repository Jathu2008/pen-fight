import assert from 'node:assert/strict';
import {cleanSettings,cleanName,safeAvatar,passwordRating,cleanPresetName,cleanPresetRow} from '../src/ui/account-data.js';
assert.equal(cleanSettings(null).theme,'system');
assert.equal(cleanSettings({theme:'dark',play:{volume:4}}).play.volume,.8);
assert.equal(cleanSettings({theme:'dark',play:{volume:0,reduced:true},solo:{pen:'normal'},token:'secret'}).theme,'dark');
assert.equal(cleanSettings({token:'secret'}).token,undefined);
assert.equal(cleanSettings({solo:{pen:'x'.repeat(90)}}).solo.pen,'');
assert.equal(cleanName('   '),'Player');
assert.equal([...cleanName('😀'.repeat(30))].length,24);
assert.equal(safeAvatar('https://lh3.googleusercontent.com/a'),'https://lh3.googleusercontent.com/a');
assert.equal(safeAvatar('https://evilgoogleusercontent.com/a'),null);
assert.equal(safeAvatar('javascript:alert(1)'),null);
assert.equal(safeAvatar('data:image/svg+xml;base64,AAAA'),null);
assert.equal(safeAvatar('data:image/jpeg;base64,AAAA'),'data:image/jpeg;base64,AAAA');
console.log('Account data validation passed');

assert.equal(passwordRating('short'),1);assert.equal(passwordRating('12345678'),2);assert.equal(passwordRating('long passphrase example'),4);
assert.equal(cleanPresetName(' x '),'x');assert.equal(cleanPresetRow({slot:6,name:'bad'}),null);assert.equal(cleanPresetRow({slot:2,name:'Training',preset:{pen:'speed',token:'secret'}}).preset.token,undefined);
