import {it,expect} from 'vitest';
import {coverage} from './geometry';
import {makeCamera,type Wall} from './model';
it('computes the 100 camera / 5000 segment benchmark and reports measured runtime',()=>{
 const walls:Wall[]=Array.from({length:5000},(_,i)=>{const x=(i%100)*10+1,y=Math.floor(i/100)*10+1;return {id:String(i),name:'fixture',kind:'line',points:[{x,y},{x:x+2,y:y+1}],active:true,thickness:0,base:0,top:null};});
 const cameras=Array.from({length:100},(_,i)=>({...makeCamera({x:(i%10)*100,y:Math.floor(i/10)*50},[]),range:18,direction:90}));
 const start=performance.now();for(const c of cameras)coverage(c,walls,1,'planar');const elapsed=performance.now()-start;
 console.log(`BENCHMARK: 100 cameras, 5000 segments, planar, 18 m range: ${elapsed.toFixed(0)} ms`);expect(elapsed).toBeLessThan(10000);
},20000);
