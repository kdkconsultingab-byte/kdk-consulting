(() => {
  const canvas = document.querySelector('#network');
  const control = document.querySelector('#motion-toggle');
  const ctx = canvas.getContext('2d');
  if (!ctx) { control.hidden = true; return; }
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let stopped = motion.matches, visible = true, frame = 0, t = 0, last = 0, w = 0, h = 0;
  const tau = Math.PI * 2;
  const nodes = [], links = [];
  // A pair of intersecting toroidal wireframes. Coordinates are projected in 3D.
  for (let ring = 0; ring < 2; ring++) {
    const start = nodes.length, sections=64, sides=8;
    for (let i=0;i<sections;i++) {
      const u=i/sections*tau;
      for(let j=0;j<sides;j++){
        const v=j/sides*tau, R=1.04, r=.225;
        let x=(R+r*Math.cos(v))*Math.cos(u),y=(R+r*Math.cos(v))*Math.sin(u),z=r*Math.sin(v);
        if(ring===0){const tilt=.62; [y,z]=[y*Math.cos(tilt)-z*Math.sin(tilt),y*Math.sin(tilt)+z*Math.cos(tilt)];}
        else {const tilt=1.04; [x,z]=[x*Math.cos(tilt)-z*Math.sin(tilt),x*Math.sin(tilt)+z*Math.cos(tilt)];}
        nodes.push({x,y,z,ring,highlight:(i%16===0&&j===0)});
        links.push([start+i*sides+j,start+((i+1)%sections)*sides+j]);
        if(i%4===0)links.push([start+i*sides+j,start+i*sides+(j+1)%sides]);
      }
    }
  }
  const core=[];
  for(const x of [-.38,.38])for(const y of [-.38,.38])for(const z of [-.38,.38])core.push({x,y,z});
  const coreLinks=[];
  for(let i=0;i<8;i++)for(let j=i+1;j<8;j++){const a=core[i],b=core[j];if([a.x!==b.x,a.y!==b.y,a.z!==b.z].filter(Boolean).length===1)coreLinks.push([i,j]);}
  const cameraPitch=-Math.asin(1/Math.sqrt(3));
  const ringYaw=()=>Math.PI/4+t*.22;
  function project(p){
    let a=ringYaw(),b=cameraPitch;
    let x=p.x*Math.cos(a)+p.z*Math.sin(a),z=-p.x*Math.sin(a)+p.z*Math.cos(a);
    let y=p.y*Math.cos(b)-z*Math.sin(b);z=p.y*Math.sin(b)+z*Math.cos(b);
    const scale=Math.min(w,h)*.304*4.8/(4.8-z);
    return {x:w*.5+x*scale,y:h*.47+y*scale,z,s:scale};
  }
  // Orthographic projection keeps opposite cube edges parallel. The cube
  // counter-rotates independently of the rings (negative vs positive yaw).
  const corePitch=cameraPitch;
  function coreYaw(){return Math.PI/4-t*.42;}
  function projectCore(p){
    const a=coreYaw(),b=corePitch;
    const x=p.x*Math.cos(a)+p.z*Math.sin(a);
    const depth=-p.x*Math.sin(a)+p.z*Math.cos(a);
    const y=p.y*Math.cos(b)-depth*Math.sin(b);
    const scale=Math.min(w,h)*.304;
    return {x:w*.5+x*scale,y:h*.47+y*scale,z:p.y*Math.sin(b)+depth*Math.cos(b)};
  }
  function line(a,b,color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
  function draw(){
    ctx.clearRect(0,0,w,h);
    const p=nodes.map(project);
    // Fine orbit rings around the sculpture, fading on the far side.
    for(let i=0;i<3;i++){let prev=null;for(let j=0;j<=96;j++){
      const a=j/96*tau,r=1.49+i*.13; const q=project({x:r*Math.cos(a),y:(i-1)*.12,z:r*Math.sin(a)});
      if(prev)line(prev,q,'rgba(161,187,190,'+(0.10+Math.max(0,q.z)*.04)+')',.65);prev=q;
    }}
    let ordered=links.map(([i,j])=>[i,j,(p[i].z+p[j].z)/2]).sort((a,b)=>a[2]-b[2]);
    for(const [i,j,z] of ordered){const alpha=.14+(z+1.5)/3*.56;const col=nodes[i].ring===0?'173,203,200':'213,225,222';line(p[i],p[j],`rgba(${col},${Math.max(.09,Math.min(.76,alpha))})`,.68);}
    const cp=core.map(projectCore);
    // Select the three camera-facing surfaces at each rotation angle;
    // a face is switched only as it becomes edge-on.
    const a=coreYaw(),b=corePitch;
    const nx=-Math.sin(a)*Math.cos(b),ny=Math.sin(b),nz=Math.cos(a)*Math.cos(b);
    const faces=[
      {ids:nx<0?[0,1,3,2]:[4,5,7,6],fill:nx<0?'rgba(151,187,175,.12)':'rgba(151,187,175,.26)'},
      {ids:ny<0?[0,1,5,4]:[2,3,7,6],fill:'rgba(178,208,200,.08)'},
      {ids:nz<0?[0,2,6,4]:[1,3,7,5],fill:nz<0?'rgba(205,228,219,.09)':'rgba(205,228,219,.20)'}
    ];
    for(const face of faces){
      ctx.beginPath();face.ids.forEach((i,j)=>j?ctx.lineTo(cp[i].x,cp[i].y):ctx.moveTo(cp[i].x,cp[i].y));
      ctx.closePath();ctx.fillStyle=face.fill;ctx.fill();
    }
    const shown=new Set(faces.flatMap(face=>face.ids.map((i,j)=>[i,face.ids[(j+1)%4]].sort((a,b)=>a-b).join(','))));
    for(const [i,j] of coreLinks)if(shown.has([i,j].join(',')))line(cp[i],cp[j],'rgba(222,239,233,.94)',1.5);
    for(const i of new Set(faces.flatMap(face=>face.ids))){const c=cp[i];ctx.fillStyle='#e7f6ef';ctx.beginPath();ctx.arc(c.x,c.y,2.2,0,tau);ctx.fill();}
    // A single marked cube corner and a marked ring vertex make the
    // direction readable even when the symmetric shapes repeat.
    const marker=cp[1],front=marker.z>0;
    ctx.fillStyle=front?'#d1e8dc':'rgba(209,232,220,.45)';
    ctx.beginPath();ctx.arc(marker.x,marker.y,front?3.7:2.4,0,tau);ctx.fill();
    for(let i=0;i<p.length;i++){if(!nodes[i].highlight)continue;const q=p[i];
      const gradient=ctx.createRadialGradient(q.x,q.y,0,q.x,q.y,10);gradient.addColorStop(0,'rgba(201,238,222,.8)');gradient.addColorStop(1,'rgba(201,238,222,0)');ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(q.x,q.y,10,0,tau);ctx.fill();ctx.fillStyle='#effff2';ctx.beginPath();ctx.arc(q.x,q.y,i===0?3.5:2.1,0,tau);ctx.fill();
    }
  }
  function resize(){const box=canvas.getBoundingClientRect();w=Math.max(1,box.width);h=Math.max(1,box.height);const ratio=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);draw();}
  function render(now){frame=0;if(stopped||!visible||document.hidden)return;t+=last?Math.min(.05,(now-last)/1000):0;last=now;draw();frame=requestAnimationFrame(render);}
  function sync(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;control.textContent=stopped?'Play motion':'Pause motion';control.setAttribute('aria-pressed',String(stopped));draw();if(!stopped&&visible&&!document.hidden)frame=requestAnimationFrame(render);}
  control.addEventListener('click',()=>{stopped=!stopped;sync();});
  motion.addEventListener('change',()=>{stopped=motion.matches;sync();});
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(canvas);
  document.addEventListener('visibilitychange',sync);
  resize();sync();
})();
