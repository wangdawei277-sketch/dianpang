(function setupNightPortrait(){
  'use strict';
  // A fitted head, neck and 3D costume, calibrated to each of the two original cameras.
  // Positive Y points down in image space; the camera looks towards -Z.
  const home=document.getElementById('home');
  const picture=home.querySelector('.night-art');
  const photo=picture.querySelector('img');
  const capture=window.__DP_BREATH_CAPTURE__===true;
  const duration=4.8;
  const layer=document.createElement('canvas');
  layer.id='breath';
  layer.setAttribute('aria-hidden','true');
  picture.append(layer);
  const masks={
    desktop:`M617 950 L665 893 677 883 703 868 733 834 763 818 773 792 785 783
      805 774 827 745 868 729 895 716 Q902 694 921 681 L885 583 Q885 566 903 567
      L957 569 Q977 570 1043 549 L1060 584 1080 608 Q1115 566 1164 562 L1147 513
      Q1147 509 1155 507 Q1240 476 1315 454 Q1395 432 1467 447 L1476 483
      Q1496 499 1499 536 L1542 549 Q1560 554 1566 578 L1573 601 1580 618 1582 636
      1599 662 1608 684 1626 706 1646 734 1676 781 1690 960Z`,
    mobile:`M164 956 L213 913 257 862 298 826 355 803 Q366 783 396 765
    L358 666 Q356 648 377 650 L426 652 Q449 655 516 633 L541 670 554 692
    Q589 655 637 646 L622 600 Q620 595 630 591 Q717 559 805 537 Q873 517 954 540
    L961 1250 120 1250Z`
  };
  // Shared camera coordinates. The mobile photograph is shifted by (-524,84).
  // Include the wispy rim light at the hairline and close behind the collar.
  const hairline=new Path2D(`M1044 551 Q1003 503 993 471 Q976 422 975 387
    L979 358 Q959 317 965 272 Q949 218 974 163 Q995 115 1058 90
    Q1090 75 1127 57 Q1193 32 1269 78 Q1334 106 1386 193
    Q1421 265 1413 333 L1399 440 Q1335 442 1148 510 L1165 562
    Q1115 569 1078 607 Z`);
  function headWeights(brush,dx,dy,w,h){
    // Keep the skin rigid and release motion just beyond the silhouette.
    // The outermost stationary vertices cover the still beneath the moving jaw.
    brush.save();
    brush.translate(-dx,-dy);
    brush.lineJoin='round';
    for(let radius=24;radius>=4;radius-=4){
      const value=Math.round(255*(1-smooth(4,24,radius)));
      brush.strokeStyle='rgb('+value+',0,0)';
      brush.lineWidth=2*radius;
      brush.stroke(hairline);
    }
    brush.fill(hairline);
    brush.restore();
    return brush.getImageData(0,0,w,h).data;
  }
  const vertex=`
    precision highp float;
    attribute vec3 point;
    attribute vec2 uv;
    attribute vec4 rig;
    attribute vec2 seams;
    attribute float skull;
    uniform vec2 neckPose;
    uniform vec2 principal;
    uniform vec2 crop;
    uniform vec2 size;
    uniform float focal;
    uniform vec3 cycle;
    varying vec2 vUv;
    varying vec2 vLocal;
    varying vec3 vLight;
    void main(){
      // Thoracic rotation about the upper back, projected in a three-quarter view.
      vec3 front=vec3(-.45,0.,.89303);
      vec3 hinge=vec3(80.,60.,-166.);
      vec3 offset=point-hinge;
      float arc=dot(offset,front);
      float a=cycle.x*.030;
      float c=cos(a),s=sin(a);
      vec3 lift=front*(arc*(c-1.)+offset.y*s+cycle.x*6.2);
      lift.y=offset.y*(c-1.)-arc*s;
      // Independent sternoclavicular elevation, soft shell and suspended headset.
      float side=rig.y;
      vec3 shoulder=vec3(side*5.8,-8.8,3.9)*cycle.y;
      vec3 delta=mix(lift,shoulder,abs(side));
      delta=mix(delta,vec3(-1.25,-4.4,2.1)*cycle.z,rig.z);
      delta+=seams.x*vec3(1.,-.6,2.4)*(cycle.x-cycle.y)*2.4;
      // The neck carries the skull slightly after the shoulders. A small pitch
      // around the joint below the ear lets the chin rise without bending the face.
      vec3 head=point-vec3(96.,-144.,-42.);
      float reach=dot(head,front);
      float pitch=neckPose.y*.0054;
      float cp=cos(pitch),sp=sin(pitch);
      vec3 nod=front*(reach*(cp-1.)+head.y*sp);
      nod.y=head.y*(cp-1.)-reach*sp;
      nod+=vec3(.85,-4.1,.85)*neckPose.x;
      vec3 position=point+mix(delta*rig.x,nod,skull);
      vec2 px=principal+position.xy*focal/(focal-position.z);
      vec2 clip=(px-crop)/size;
      gl_Position=vec4(clip.x*2.-1.,1.-clip.y*2.,-position.z/focal,1.);
      vUv=uv;
      vLocal=(uv-crop)/size;
      vLight=vec3(seams.y,rig.x,rig.w)*(1.-skull);
    }`;
  const fragment=`
    precision highp float;
    uniform sampler2D artwork;
    uniform sampler2D coverage;
    uniform vec2 sourceSize;
    uniform vec2 origin;
    uniform vec3 cycle;
    varying vec2 vUv;
    varying vec2 vLocal;
    varying vec3 vLight;
    void main(){
      float alpha=texture2D(coverage,vLocal).a;
      if(alpha<.002) discard;
      vec2 p=vUv+origin;
      vec3 jacket=texture2D(artwork,vUv/sourceSize).rgb;
      // Specular light follows the PVC folds, not the skin or printed text.
      float ice=smoothstep(.07,.48,min(jacket.g,jacket.b)-jacket.r);
      float rose=smoothstep(.09,.42,min(jacket.r,jacket.b)-jacket.g);
      float sheen=smoothstep(.16,.84,max(jacket.r,jacket.b));
      float reflection=.5+.5*cos(dot(p,vec2(.021,.014))+vLight.x*2.-cycle.x*2.1);
      float spot=length((p-vec2(1168.,663.))/vec2(68.,85.));
      float halo=exp(-spot*spot*1.12)*vLight.z;
      float b=cycle.y*vLight.y;
      vec3 add=(ice*vec3(.03,.25,.30)+rose*vec3(.25,.032,.13))*b*(.35+.8*reflection)*sheen;
      add+=vec3(.025,.47,.49)*halo*cycle.z*(.12+.90*ice);
      vec3 color=jacket+add*(1.-.64*jacket);
      gl_FragColor=vec4(color*alpha,alpha);
    }`;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function smooth(a,b,x){
    const t=clamp((x-a)/(b-a));
    return t*t*(3-2*t);
  }
  function envelope(t) {
    const x=((t%duration)+duration)%duration;
    const v=x<1.88 ? x/1.88 : (duration-x)/(duration-1.88);
    return .5-.5*Math.cos(Math.PI*v);
  }
  let gl,program,vbo,ibo,texture,matte,coords,uniforms,nIndices;
  let source='',serial=0,ready=false,running=false,elapsed=0,failed='';
  function resize(){
    if(!coords||home.hidden)return;
    const {width,height}=photo.getBoundingClientRect();
    if(!width||!height)return;
    const css=getComputedStyle(photo);
    const [a,b]=css.objectPosition.split(' ').map(p=>parseFloat(p)/100);
    let sx=width/coords.w, sy=height/coords.h;
    if(css.objectFit==='cover')sx=sy=Math.max(sx,sy);
    const left=(width-coords.w*sx)*a+coords.x*sx;
    const top=(height-coords.h*sy)*b+coords.y*sy;
    Object.assign(layer.style,{left:left+'px',top:top+'px',width:coords.cw*sx+'px',height:coords.ch*sy+'px'});
  }
  function initGL(){
    if(gl&&program)return;
    gl=layer.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:true,stencil:false,preserveDrawingBuffer:capture,powerPreference:'low-power'});
    if(!gl)throw Error('WebGL unavailable');
    const compile=(type,src)=>{
      const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(program,sh);gl.deleteShader(sh);
    };
    program=gl.createProgram();
    compile(gl.VERTEX_SHADER,vertex);compile(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    uniforms={};
    for(const u of ['sourceSize','cycle','neckPose','principal','artwork','coverage','crop','size','focal','origin'])uniforms[u]=gl.getUniformLocation(program,u);
    vbo=gl.createBuffer();ibo=gl.createBuffer();texture=gl.createTexture();matte=gl.createTexture();
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
    for(const [name,len,start] of [['point',3,0],['uv',2,3],['rig',4,5],['seams',2,9],['skull',1,11]]){
      const loc=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,len,gl.FLOAT,false,48,start*4);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0,0,0,0);
    gl.uniform1i(uniforms.artwork,0);gl.uniform1i(uniforms.coverage,1);
  }
  function upload(unit,tex,image){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const n of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,n,gl.CLAMP_TO_EDGE);
    for(const n of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,n,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  }

  // UVs project the resting head and garment onto the original photograph.
  function mesh(src,portrait){
    const w=src.naturalWidth,h=src.naturalHeight;
    const dx=portrait?524:0,dy=portrait?-84:0;
    const x=portrait?128:590,y=portrait?92:8;
    const cw=w-x,ch=(portrait?1049:h)-y;
    coords={w,h,x,y,cw,ch};
    layer.width=cw;layer.height=ch;gl.viewport(0,0,cw,ch);
    const mask=document.createElement('canvas');
    mask.width=cw;mask.height=ch;
    const brush=mask.getContext('2d');
    brush.translate(-x,-y);brush.fillStyle='white';
    const weights=headWeights(brush,dx,dy,cw,ch);
    brush.fill(new Path2D(portrait?masks.mobile:masks.desktop));
    if(portrait){
      // Preserve the typographic overprint on portrait screens.
      brush.globalCompositeOperation='destination-in';
      const g=brush.createLinearGradient(0,980,0,1045);
      g.addColorStop(0,'white');g.addColorStop(1,'transparent');
      brush.fillStyle=g;brush.fillRect(x,y,cw,ch);
      brush.globalCompositeOperation='destination-out';
      const f=brush.createLinearGradient(0,813,0,862);
      f.addColorStop(0,'transparent');f.addColorStop(1,'white');
      brush.fillStyle=f;brush.fillRect(x,810,475,450);
    }
    upload(0,texture,src);upload(1,matte,mask);
    const nx=Math.ceil(cw/6),ny=Math.ceil(ch/6),stride=nx+1;
    const verts=new Float32Array((nx+1)*(ny+1)*12),indices=new Uint16Array(nx*ny*6);
    const focal=1980,cx=1140-dx,cy=526-dy;
    const hump=(x,y)=>Math.exp(-(x*x+y*y));
    const depth=(a,b)=>{
      const chest=248*hump((a-1095)/402,(b-874)/476);
      const near=218*hump((a-1460)/243,(b-804)/262);
      const far=109*hump((a-792)/161,(b-859)/217);
      const collar=97*hump((a-1290)/203,(b-570)/104);
      const band=110*hump((a-1098)/131,(b-665)/85);
      return chest+near+far+collar+band-87;
    };
    function skullDepth(a,b){
      const dome=1-((a-1186)/242)**2-((b-288)/274)**2;
      const cheek=34*hump((a-1102)/147,(b-381)/117);
      const nose=27*hump((a-1059)/35,(b-340)/47);
      return 169*Math.sqrt(Math.max(0,dome))+cheek+nose-43;
    }
    let k=0,l=0;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=x+cw*i/nx,v=y+ch*j/ny;
      const a=u+dx,b=v+dy;
      const px=Math.min(cw-1,Math.round(u-x)),py=Math.min(ch-1,Math.round(v-y));
      const edge=weights[(py*cw+px)*4]/255;
      // Blend through the neck into the high collar; preserve the phone's top band.
      const joint=smooth(1100,1370,a);
      const throat=1-smooth(478-94*joint,601-146*joint,b);
      const skull=edge*throat*(portrait?smooth(42,74,b):1);
      const z=depth(a,b)*(1-skull)+skull*skullDepth(a,b),scale=1-z/focal;
      const near=smooth(1260,1450,a)*smooth(475,655,b);
      const far=1-smooth(875,1040,a);
      const side=near-far;
      const phones=1-smooth(.72,1.32,Math.hypot((a-1081)/140,(b-658)/106));
      const neck=1-smooth(.1,1.02,Math.hypot((a-1094)/189,(b-544)/139));
      let flex=(1-.6*neck)*(.69+.31*smooth(445,676,b));
      flex*=smooth(424-25*joint,538-96*joint,b);
      if(portrait){
        const bound=smooth(608,738,u);
        flex*=1-smooth(765+bound*118,860+bound*162,v);
      }else flex*=1-smooth(829,940,v);
      const seam=Math.sin(.041*a+.04*b)*smooth(1138,1355,a);
      const slope=(depth(a+3,b)-depth(a-3,b))/6;
      verts.set([(u-cx)*scale,(v-cy)*scale,z,u,v,flex,side,phones,flex*phones,seam,slope,skull],k);
      k+=12;
      if(i<nx&&j<ny){
        const q=j*stride+i;
        indices.set([q,q+1,q+stride,q+stride,q+1,q+stride+1],l);l+=6;
      }
    }
    nIndices=indices.length;
    gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    gl.uniform2f(uniforms.principal,cx,cy);
    gl.uniform2f(uniforms.sourceSize,w,h);
    gl.uniform2f(uniforms.origin,dx,dy);
    gl.uniform2f(uniforms.crop,x,y);gl.uniform2f(uniforms.size,cw,ch);
    gl.uniform1f(uniforms.focal,focal);
    resize();
  }
  function pose(t){
    const chest=envelope(t);
    const shoulders=envelope(t-.135);
    const headset=envelope(t-.077);
    gl.uniform3f(uniforms.cycle,chest,shoulders,headset);
    gl.uniform2f(uniforms.neckPose,envelope(t-.19),envelope(t-.275));
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,nIndices,gl.UNSIGNED_SHORT,0);
  }
  const localAssets={};
  function getTextureImage(isPortrait){
    if(location.protocol!=='file:')return Promise.resolve(photo);
    const key=isPortrait?'night-mobile':'night';
    if(!localAssets[key]){
      localAssets[key]=new Promise((resolve,reject)=>{
        const s=document.createElement('script');
        s.src='assets/offline/'+key+'-breath.js';
        s.onload=()=>{
          const i=new Image();i.src=window.DP_RAINCOAT[key];
          delete window.DP_RAINCOAT[key];s.remove();
          i.decode().then(()=>resolve(i),reject);
        };
        s.onerror=reject;document.head.append(s);
      });
    }
    return localAssets[key];
  }
  function hide(){
    ready=false;
    layer.style.visibility='hidden';
  }
  async function setup(){
    if(!running||home.hidden||document.hidden&&!capture)return;
    const id=++serial;
    if(!photo.naturalWidth||!photo.complete)return hide();
    const url=photo.currentSrc||photo.src;
    if(source===url&&ready){resize();return}
    if(failed===url)return;
    hide();
    const portrait=url.endsWith('night-mobile.webp');
    try{
      const image=await getTextureImage(portrait);
      if(id!==serial||!running||home.hidden||url!==(photo.currentSrc||photo.src))return;
      initGL();mesh(image,portrait);
      source=url;ready=true;failed='';
      picture.classList.remove('light-only');
      pose(elapsed);layer.style.visibility='visible';
      if(capture){
        window.__dpPaintBreath=(ctx,seconds)=>{
          if(!ready)throw Error('Scene is not ready');
          pose(seconds);
          ctx.drawImage(image,0,0);
          ctx.drawImage(layer,coords.x,coords.y);
        };
      }
    }catch(err){
      hide();failed=url;
      picture.classList.add('light-only');
      if(capture)console.warn('Portrait renderer not ready',err);
    }
  }
  function sync(enabled){
    running=enabled||capture;
    picture.classList.toggle('still',!running);
    if(!running){
      layer.style.visibility='hidden';elapsed=0;
      return;
    }
    if(ready&&source===(photo.currentSrc||photo.src)){
      layer.style.visibility='visible';resize();
    }else setup();
  }
  photo.addEventListener('load',setup);
  new ResizeObserver(()=>{if(!home.hidden&&running)resize()}).observe(photo);
  layer.addEventListener('webglcontextlost',e=>{
    e.preventDefault();hide();picture.classList.add('light-only');
  });
  layer.addEventListener('webglcontextrestored',()=>{
    program=null;failed='';source='';setup();
  });
  window.DPNight={sync,advance(delta){
    if(!running||!ready||capture)return;
    elapsed=(elapsed+delta/1000)%duration;
    pose(elapsed);
  }};
})();
