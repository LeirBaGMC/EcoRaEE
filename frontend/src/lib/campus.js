export const destinos = {auto:'Automotriz',chef:'Gastronomía',med:'Medicina',aulas:'Edificio de Aulas',dep:'Deportes'};
const nodes = {auto:[315,107],chef:[186,353],med:[398,330],aulas:[535,229],dep:[807,293],n1:[302,166],n2:[270,235],n3:[235,315],n4:[242,409],n5:[313,429],n6:[403,423],n7:[470,364],n8:[472,270],n9:[516,194],n10:[592,209],n11:[663,254],n12:[735,280],n13:[678,393],n14:[766,359],n15:[368,241],n16:[408,191],n17:[318,324]};
const edges = [
 ['auto','n1'],['n1','n2'],['n1','n16'],['n2','n3'],['n2','n15'],['n3','chef'],['n3','n4'],['n3','n17'],['n4','n5'],['n5','n6'],['n5','n17'],['n17','med'],['n17','n15'],['med','n7'],['n15','n16'],['n15','n8'],['n16','n9'],['n6','n7'],['n7','n8'],['n8','aulas'],['n8','n9'],['n9','aulas'],['aulas','n10'],['n9','n10'],['n10','n11'],['n11','n12'],['n12','dep'],['n7','n13'],['n13','n14'],['n14','dep'],['n12','n14']
];
const distance = (a,b) => Math.hypot(nodes[a][0]-nodes[b][0],nodes[a][1]-nodes[b][1]);
const graph = Object.fromEntries(Object.keys(nodes).map(id => [id,[]]));
for(const [a,b] of edges){graph[a].push(b);graph[b].push(a);}
export function calcularRuta(from,to,heuristic) {
 const queue = new Set(Object.keys(nodes)), cost = {[from]:0}, previous = {}, visited = [];
 const score = id => (cost[id] ?? Infinity) + (heuristic ? distance(id,to) : 0);
 while(queue.size){
  const current = [...queue].reduce((best,id) => score(id)<score(best) ? id : best);
  if(!Number.isFinite(cost[current])) return null;
  queue.delete(current); visited.push(current);
  if(current===to){
   const path = [];
   for(let at=to;at!==undefined;at=previous[at]) path.unshift(at);
   return {path,visited,length:cost[to]};
  }
  for(const neighbor of graph[current]){
   const next = cost[current]+distance(current,neighbor);
   if(queue.has(neighbor) && next < (cost[neighbor] ?? Infinity)){cost[neighbor]=next;previous[neighbor]=current;}
  }
 }
 return null;
}

const tags={auto:['Automotriz',-18,-26,'right'],chef:['Gastronomía',-16,30,'right'],med:['Medicina',-16,37,'right'],aulas:['Edificio de Aulas',4,43,'left'],dep:['Deportes',-8,-27,'right']};
function line(ctx,a,b,color,width){
 ctx.beginPath();ctx.moveTo(...nodes[a]);ctx.lineTo(...nodes[b]);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function dot(ctx,x,y,r,color){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
}
function truck(ctx,route,length){
 const path=route.path;
 for(let i=1;i<path.length;i++){
  const a=nodes[path[i-1]],b=nodes[path[i]],span=distance(path[i-1],path[i]);
  if(length>span && i<path.length-1){length-=span;continue;}
  const t=Math.min(length/span,1);
  ctx.save();ctx.translate(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);
  ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
  ctx.shadowColor='#ffcf7b';ctx.shadowBlur=15;ctx.fillStyle='#ffcf7b';ctx.fillRect(-16,-9,20,18);ctx.shadowBlur=0;
  ctx.fillRect(5,-7,10,14);ctx.fillStyle='#182e3a';ctx.fillRect(9,-5,4,10);
  ctx.fillRect(-13,-11,6,3);ctx.fillRect(-13,8,6,3);ctx.fillRect(7,-10,5,3);ctx.fillRect(7,7,5,3);
  ctx.restore();return;
 }
}
export function dibujarCampus(ctx,origen,destino,visitados,route,progress){
 ctx.fillStyle='#0d1e27';ctx.fillRect(0,0,920,575);
 ctx.lineWidth=1;
 for(let i=0;i<17;i++){
  ctx.beginPath();
  for(let x=0;x<=920;x+=8){
   const y=i*37+24*Math.sin(x/107+i*.35)+12*Math.cos(x/56+i*.54);
   if(!x)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.strokeStyle='#19343e';ctx.stroke();
 }
 ctx.fillStyle='#9fbec8';ctx.font='600 18px system-ui';ctx.textAlign='left';ctx.fillText('PLANO DEL CAMPUS',24,34);
 ctx.lineCap='round';
 const explored=new Set(visitados);
 for(const [a,b] of edges){
  line(ctx,a,b,'#263d4a',13);line(ctx,a,b,explored.has(a)&&explored.has(b)?'#6eaaff':'#527080',3);
 }
 for(const [id,[x,y]] of Object.entries(nodes))dot(ctx,x,y,explored.has(id)?6:3,explored.has(id)?'#6eaaff':'#97b5c2');
 if(progress>=0){
  for(let i=1;i<route.path.length;i++)line(ctx,route.path[i-1],route.path[i],'#70e8bd',7);
 }
 for(const [id,[name,dx,dy,align]] of Object.entries(tags)){
  const [x,y]=nodes[id];
  dot(ctx,x,y,12,'#0d1e27');dot(ctx,x,y,8,id===destino?'#ff8d92':id===origen?'#70e8bd':id==='aulas'?'#6eaaff':'#e8faf7');
  ctx.font='700 22px system-ui';ctx.textAlign=align;ctx.strokeStyle='#0d1e27';ctx.lineWidth=6;
  ctx.strokeText(name,x+dx,y+dy);ctx.fillStyle='#f1f9fb';ctx.fillText(name,x+dx,y+dy);
 }
 if(progress>=0)truck(ctx,route,route.length*progress);
}
