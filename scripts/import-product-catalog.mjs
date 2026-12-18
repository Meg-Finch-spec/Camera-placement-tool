// Read local source decks without modifying them. One preset represents one stated lens.
import{readFileSync,writeFileSync,mkdirSync,readdirSync}from'node:fs';import{unzipSync,strFromU8}from'fflate';
import {resolve} from 'node:path';
const inputDir=process.argv[2];
if(!inputDir)throw new Error('用法：node scripts/import-product-catalog.mjs "产品彩页目录"');
const root=resolve(inputDir);
const source=readdirSync(root).filter(file=>file.endsWith('.pptx')).map(file=>{const zip=unzipSync(readFileSync(root+'/'+file));return {file,text:Object.entries(zip).filter(([name])=>/^ppt\/slides\/slide\d+\.xml$/.test(name)).map(([,bytes])=>[...strFromU8(bytes).matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map(m=>m[1]).join(' | ')).join('\n')};});
const specs=[
 ['R6','高清变焦枪机','bullet',103.1,54.5,0,'广角端；长焦端 HFOV 31.5° / VFOV 17.7°。'],
 ['R6F','高清定焦枪机','bullet',104.4,57.2,0,'3.13 mm 定焦镜头。'],
 ['R3','红外高清球机','ptz',59,34.14,115,'31 倍镜头广角端；垂直参数表 -25°～90°，概述 -20°～90° 存在差异，请校核。'],
 ['R3e','红外高清球机','ptz',54.26,41.26,115,'20 倍镜头广角端；垂直参数表 -25°～90°，概述 -20°～90° 存在差异，请校核。'],
 ['R9','白光补光云台摄像机','platform',59,34.14,180,'31 倍变焦镜头广角端；另有固定广角镜头，本模板仅表示变焦镜头。'],
 ['R9i','热成像测温云台摄像机','platform',59,34.14,180,'可见光 31 倍镜头广角端；本模板不代表热成像视场。'],
 ['R11','全景白光补光云台摄像机','platform',59,34.14,180,'31 倍云台镜头广角端；四目全景需另行布置多个视场。'],
 ['R11i','全景双光谱云台摄像机','platform',59,34.14,180,'可见光云台镜头广角端；全景及热成像通道不在本视场内。'],
 ['R2','微距仪表监测摄像机','bullet',84.5,54,0,'监测距离 5～50 cm，默认最大距离 0.5 m。',.5],
 ['R5','双目云台摄像机','platform',58.5,35,180,'18 倍云台变倍镜头广角端；固定通道及广角镜头需分别表达。'],
 ['H5i','热成像测温云台摄像机','platform',54.26,41.26,180,'20 倍可见光镜头广角端；热成像和通道镜头需分别表达。'],
 ['H6','多视角固定摄像机','bullet',84.6,45.9,0,'前视夜视镜头；其他固定镜头需分别布点。支架手动可调不等于电动云台。'],
 ['H7','双目云台摄像机','platform',59,34.14,180,'31 倍可见光变倍镜头广角端；其他镜头需分别表达。'],
 ['H7i','气象矫正热成像测温云台摄像机','platform',59,34.14,180,'31 倍可见光镜头广角端；不代表热成像视场。'],
 ['H9','山火监测云台摄像机','platform',59,34.14,180,'31 倍可见光镜头广角端；不将热成像火点探测距离作为水平可见距离。'],
 ['D6','台区外破监测摄像机','bullet',84.1,60.7,0,'前置镜头；后置 86.8°×44.8°、下置 113.4°×60.6° 需分别布点。'],
 ['D6i','台区热成像测温摄像机','bullet',84.1,60.7,0,'前置可见光镜头；后置、下置及热成像通道需分别表达。'],
 ['DC1','电缆标志桩监测摄像机','bullet',110,76,0,'单个固定镜头；四目全景需分别布置四个方向，非电动球机。'],
 ['DP10','CT 取电架空线路监测摄像机','bullet',110,76,0,'单个固定镜头；前视、后视、下视需分别布点。'],
 ['E3','双目型移动安全监测装置','ptz',80,50,120,'彩页未给出所选变焦镜头 HFOV/VFOV，80°/50° 为可编辑示意初值，布置前请校核。'],
 ['E7','全景型移动安全监测装置','ptz',80,50,120,'彩页未给出所选变焦镜头 HFOV/VFOV，80°/50° 为可编辑示意初值；全景镜头需分别表达。'],
];
mkdirSync('public/catalog',{recursive:true});const colors=['#367cf6','#008e82','#8653bd','#c06a28','#b53873','#237da0'];
const catalog=specs.map(([name,deviceName,type,hfov,vfov,tiltRange,note,range],index)=>{
 const row=source.find(r=>name==='R6'||name==='R6F'?r.file.includes(' R6&'):new RegExp(' '+name+'(?:[（-])').test(r.file));if(!row)throw Error(name);
 const z=unzipSync(readFileSync(root+'/'+row.file)),xml=strFromU8(z['ppt/slides/slide1.xml']),rels=strFromU8(z['ppt/slides/_rels/slide1.xml.rels']);
 const pics=[...xml.matchAll(/<p:pic>[\s\S]*?<\/p:pic>/g)].map(m=>{const q=m[0],ext=q.match(/<a:ext cx="(\d+)" cy="(\d+)"/);return {area:ext?Number(ext[1])*Number(ext[2]):0,embed:q.match(/r:embed="([^"]+)"/)?.[1]};}).sort((a,b)=>b.area-a.area);
 let image='';if(pics[0]){const tag=[...rels.matchAll(/<Relationship [^>]+/g)].find(m=>m[0].includes('Id="'+pics[0].embed+'"'))?.[0];const target=tag?.match(/Target="([^"]+)"/)?.[1];if(target){const path='ppt/'+target.replace('../',''),bytes=z[path];if(bytes&&/\.(png|jpe?g)$/i.test(path)){const extension=path.split('.').at(-1);image='/catalog/'+name+'.'+extension;writeFileSync('public'+image,bytes);}}}
 return {name,deviceName,type,hfov,vfov,panRange:type==='bullet'?0:360,tiltRange,range:range||30,color:colors[index%colors.length],source:row.file,specNote:note+(range?'':' 最大水平距离 30 m 为规划初值，非产品性能承诺。'),image};
});
writeFileSync('src/productCatalog.json',JSON.stringify(catalog,null,2));writeFileSync('docs/产品预设来源.md','# 产品预设来源\n\n预设参数整理自下列中文产品彩页。视场按所选镜头或广角端录入，未定义的规划距离和视场均在界面注明。\n\n'+catalog.map(c=>'## '+c.name+' · '+c.deviceName+'\n\n'+c.source+'\n\nHFOV '+c.hfov+'°；VFOV '+c.vfov+'°。'+c.specNote+'\n').join('\n'));
console.log('Imported',catalog.length,'presets with',catalog.filter(x=>x.image).length,'source images');
