// Visual-only surface profiles. No mass, friction, dimensions or simulation data.
import { artifacts } from './pen-artifacts.js';
export const finishes=Object.freeze({
 polymer:[.55,.025,0,.12], rubber:[.96,0,1,.22], aluminum:[.32,.82,2,.34],
 steel:[.16,.96,2,.22], ceramic:[.24,.03,0,.08], carbon:[.48,.22,3,.34],
 resin:[.29,.06,4,.33], brass:[.25,.86,2,.25], wood:[.7,.02,5,.40],
 titanium:[.31,.86,6,.33], crystal:[.12,.08,7,.38], obsidian:[.16,.12,8,.26],
 pearl:[.27,.08,6,.32], enamel:[.25,.22,0,.14], leather:[.84,0,1,.28],
 opal:[.19,.08,9,.42], starlight:[.24,.28,10,.44], lacquer:[.22,.10,5,.27],
});
export const penFinishes=Object.freeze({
 speed:['polymer','carbon','titanium'], normal:['resin','aluminum','opal'],
 heavy:['steel','brass','obsidian'], jotter:['enamel','steel','brass'],
 safari:['polymer','ceramic','obsidian'], glyde:['ceramic','titanium','starlight'],
 white:['ceramic','pearl','crystal'], gold:['lacquer','brass','titanium'],
 mesh:['aluminum','carbon','steel'], reynolds:['resin','enamel','opal'],
 ten:['resin','brass','crystal'], silver:['steel','brass','starlight'],
 spectre:['pearl','titanium','crystal'], requiem:['enamel','obsidian','opal'],
 akuru:['wood','lacquer','wood'], nova:['aluminum','titanium','starlight'],
});
export function finishFor(id,tier,part){
 const body=(penFinishes[id]||['polymer','aluminum','crystal'])[tier==='mythic'?2:tier==='epic'?1:0];
 if(part==='body'||part==='accent')return body;
 if(part==='trim'||part==='nib')return body==='brass'?'brass':'steel';
 if(part==='grip')return id==='akuru'||id==='gold'?'leather':'rubber';
 if(part==='glass')return 'crystal';
 if(part==='dark'||part==='ink')return 'polymer';
 if(part==='emit')return 'opal';
 return 'enamel';
}
export function materialProfile(id,tier,part){return finishes[finishFor(id,tier,part)];}

// [transmission, refractive index]; no simulation properties.
export function opticalProfile(id,tier,part){
 if(part==='glass')return [.66,1.46];
 const a=tier==='mythic'?artifacts[id]:null;
 if(part==='body'&&a?.transmission)return [a.transmission,a.ior];
 return [0,1];
}
export function hasTransmission(mesh){return mesh.faces.some(f=>opticalProfile(mesh.designId,mesh.tier,f.material)[0]>0);}
