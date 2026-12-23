import {predictFlick} from './prediction.js';
self.onmessage=({data})=>{if(data?.type!=='predict')return;try{self.postMessage({id:data.id,frames:predictFlick(data.match,data.seat,data.command)});}catch{self.postMessage({id:data.id,frames:[]});}};
