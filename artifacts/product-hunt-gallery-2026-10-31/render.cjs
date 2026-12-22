// Deterministic gallery composition: original screenshots + original logo.
const path = require('node:path');
process.env.FONTCONFIG_FILE = path.join(__dirname, 'fonts.conf');
const sharp = require('sharp');
const fs = require('node:fs/promises');
const root = path.resolve(__dirname, '../..');
const out = __dirname;
const S = 2, W = 1270, H = 760;
const INK = '#101729', BLUE = '#2455df', MUTED = '#52617a';
const fontDir = path.join(root, 'node_modules/@fontsource-variable');
const fonts = {
  body: ['/System/Library/Fonts/Avenir Next.ttc', 'Avenir Next'],
  display: ['/System/Library/Fonts/Supplemental/Georgia.ttf', 'Georgia'],
  italic: ['/System/Library/Fonts/Supplemental/Georgia Italic.ttf', 'Georgia Italic'],
};
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const svg = (body,w=W,h=H) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w*S}" height="${h*S}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
async function text(layers,t,x,y,size=20,color=INK,kind='body') {
  const [fontfile,font] = fonts[kind];
  const b=await sharp({text:{text:`<span foreground="${color}">${esc(t)}</span>`,font:`${font} ${size*S}`,fontfile,rgba:true,dpi:72}}).png().toBuffer();
  layers.push({input:b,left:Math.round(x*S),top:Math.round(y*S)});
}
async function base(index,section) {
  const layers=[];
  const logo=await sharp(path.join(root,'packages/frontend/public/mokara-mark.svg')).resize(44*S,44*S).png().toBuffer();
  layers.push({input:logo,left:54*S,top:43*S});
  await text(layers,'Mokara',108,50,26,INK);
  await text(layers,`${index} / ${section.toUpperCase()}`,56,120,12,BLUE);
  return layers;
}
function backdrop() {
 return svg(`<defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#ffffff"/><stop offset="1" stop-color="#f0f3ff"/></linearGradient><radialGradient id="wash"><stop stop-color="#dce5ff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="1270" height="760" fill="url(#bg)"/><ellipse cx="1050" cy="390" rx="650" ry="490" fill="url(#wash)"/>`);
}
async function screenshot(layers,file,x,y,width,extract) {
 let source=sharp(path.join(root,'packages/frontend/public/landing',file));
 if(extract) source=source.extract(extract);
 const image=await source.resize(Math.round(width*S)).png().toBuffer();
 const meta=await sharp(image).metadata();
 const ih=meta.height/S;
 const top=y+30;
 layers.push({input:svg(`<defs><filter id="s" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="15"/></filter></defs><rect x="${x}" y="${y+14}" width="${width}" height="${ih+30}" rx="16" fill="#243a70" opacity=".13" filter="url(#s)"/><rect x="${x}" y="${y}" width="${width}" height="${ih+30}" rx="14" fill="#fff" stroke="#dfe5f0"/><path d="M${x} ${y+30}h${width}" stroke="#e9edf5"/><g fill="#c2cbd9"><circle cx="${x+16}" cy="${y+15}" r="3"/><circle cx="${x+28}" cy="${y+15}" r="3"/><circle cx="${x+40}" cy="${y+15}" r="3"/></g>`),left:0,top:0});
 // Crop only the outer artboard overflow; screenshot pixels are otherwise unchanged.
 const visibleW=Math.min(meta.width,Math.round((W-x)*S));
 const visibleH=Math.min(meta.height,Math.round((H-top)*S));
 if(visibleW>0&&visibleH>0) layers.push({input:await sharp(image).extract({left:0,top:0,width:visibleW,height:visibleH}).png().toBuffer(),left:Math.round(x*S),top:Math.round(top*S)});
}
async function chips(layers,labels,y=650) {
 let x=56;
 for(const label of labels){const width=label.length*7+25; layers.push({input:svg(`<rect x="${x}" y="${y}" width="${width}" height="31" rx="15.5" fill="#fff" stroke="#dfe5f0"/>`),left:0,top:0});await text(layers,label,x+12,y+8,12,MUTED);x+=width+9;}
}
async function finish(name,layers) {
 await fs.mkdir(path.join(out,'high-resolution'),{recursive:true});
 const b=await sharp(backdrop()).composite(layers).png().toBuffer();
 await fs.writeFile(path.join(out,'high-resolution',name+'.png'),b);
 await sharp(b).resize(W,H).png().toFile(path.join(out,name+'.png'));
}
(async()=>{
 let a=await base('01','Tasks');
 await text(a,'Your day.',56,185,61,INK,'display');
 await text(a,'In focus.',56,263,61,BLUE,'italic');
 await text(a,'A clear owner. A priority.',58,388,21,MUTED);
 await text(a,'A next step for every task.',58,421,21,MUTED);
 await chips(a,['Tasks','Priorities','Projects']);
 await screenshot(a,'hero-board.webp',464,157,1025);
 await finish('01-your-day-in-focus',a);
 a=await base('02','Task details');
 await text(a,'Keep the work.',56,185,46,INK,'display');
 await text(a,'Keep the context.',56,255,46,BLUE,'italic');
 await text(a,'The brief, feedback and next steps,',58,373,19,MUTED);
 await text(a,'right where your team needs them.',58,405,19,MUTED);
 await chips(a,['Comments','Due dates','Files']);
 await screenshot(a,'shot-drawer.webp',490,260,740,{left:430,top:35,width:840,height:1125});
 await screenshot(a,'shot-drawer.webp',790,145,425,{left:1290,top:180,width:560,height:980});
 await finish('02-keep-the-context',a);
 a=await base('03','Teamwork');
 await text(a,'One team.',56,171,54,INK,'display');
 await text(a,'A shared view.',325,171,54,BLUE,'italic');
 await text(a,'Bring your projects, people and priorities together.',58,245,21,MUTED);
 await screenshot(a,'shot-team.webp',87,310,1096,{left:0,top:0,width:1464,height:650});
 await finish('03-one-team-shared-view',a);
 a=await base('04','Progress');
 await text(a,'See the work.',56,185,55,INK,'display');
 await text(a,'See it move.',56,261,55,BLUE,'italic');
 await text(a,'Follow task activity and deadlines',58,386,20,MUTED);
 await text(a,'with a timeline your team can read.',58,419,20,MUTED);
 await chips(a,['Timeline','Deadlines','Activity']);
 await screenshot(a,'shot-analytics.webp',475,148,870);
 await finish('04-see-the-work-move',a);
 console.log('Created four gallery images, plus 2× exports.');
})().catch(e=>{console.error(e);process.exitCode=1;});
