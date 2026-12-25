// Presentation only: colours, dispersion and size. No physical body or RNG.
const styles=Object.freeze({metal:['#d2dce1','#fffbee',1.15,.72,1.05],wood:['#ba9676','#f7e8c9',.78,.9,1.35],rubber:['#9ebca7','#e2eee4',.7,.82,1.8],plastic:['#b9d4bd','#f0f2ed',1,.85,1.12],elimination:['#d57e87','#ffddd8',1.15,1.05,1.5]});
export function contactStyle(contact,color){const s=styles[contact?.material];return s?{color:s[0],highlight:s[1],speed:s[2],size:s[3],spread:s[4]}:{color,highlight:'#fffbee',speed:1,size:1,spread:Math.PI*2};}
