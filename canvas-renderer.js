'use strict';
// A compact z-buffer renderer for devices without WebGL 2. It uses the same
// meshes, cameras, raycasts, movement and door projections as the GPU path.
function canvasRenderer(canvas){
  const T=THREE,ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Canvas 2D unavailable');
  const textures=new WeakMap(),targets=new WeakMap();
  const view=new T.Matrix4(),model=new T.Matrix4(),local=new T.Matrix4(),clip=new T.Matrix4();
  const color=new T.Color(),sun=new T.Vector3(-5,11,9).normalize();
  const normalMatrix=new T.Matrix3(),normal=new T.Vector3();
  const lowBall=new T.SphereGeometry(1,7,5),lowDrum=new T.CylinderGeometry(1,1,1,9);
  let screen,output,width,height,depth,rgba,projected=new Float64Array(8192);
  function buffer(w,h){
    const image=ctx.createImageData(w,h);
    return {image,width:w,height:h,depth:new Float32Array(w*h),rgba:new Uint32Array(image.data.buffer)};
  }
  function texture(map){
    if(!map)return null;
    if(targets.has(map))return targets.get(map);
    const cached=textures.get(map);
    if(cached?.version===map.version)return cached;
    const image=map.image;
    if(!image?.width||!image.getContext)return null;
    const result={version:map.version,width:image.width,height:image.height};
    try{result.rgba=new Uint32Array(image.getContext('2d').getImageData(0,0,image.width,image.height).data.buffer);}
    catch{return null;}
    textures.set(map,result);
    return result;
  }
  function shade(rgb,b){
    return (255<<24)|(Math.min(255,(rgb&255)*b)<<16)|(Math.min(255,((rgb>>8)&255)*b)<<8)|Math.min(255,(rgb>>>16)*b);
  }
  // Projected vertex fields are screen x/y, depth, inverse w and UV divided by w.
  function drawTriangle(i,j,k,fill,tex){
    const v=projected,ax=v[i],ay=v[i+1],bx=v[j],by=v[j+1],cx=v[k],cy=v[k+1];
    const u=bx-ax,v1=by-ay,s=cx-ax,t=cy-ay,det=u*t-v1*s;
    if(det>=-.025)return;
    const l=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),r=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)));
    const top=Math.max(0,Math.ceil(Math.min(ay,by,cy))),bottom=Math.min(height-1,Math.floor(Math.max(ay,by,cy)));
    if(l>r||top>bottom)return;
    const ib=t/det,ic=-v1/det;
    for(let y=top;y<=bottom;y++){
      let b=((l-ax)*t-(y-ay)*s)/det,c=((y-ay)*u-(l-ax)*v1)/det;
      for(let x=l,index=y*width+l;x<=r;x++,index++,b+=ib,c+=ic){
        const a=1-b-c;
        if(a<-.00001||b<-.00001||c<-.00001)continue;
        const z=a*v[i+2]+b*v[j+2]+c*v[k+2];
        if(z>=depth[index]||z>1)continue;
        depth[index]=z;
        if(!tex){rgba[index]=fill;continue;}
        const iw=1/(a*v[i+3]+b*v[j+3]+c*v[k+3]);
        const tx=Math.min(tex.width-1,Math.max(0,Math.floor((a*v[i+4]+b*v[j+4]+c*v[k+4])*iw*tex.width)));
        const ty=Math.min(tex.height-1,Math.max(0,Math.floor((a*v[i+5]+b*v[j+5]+c*v[k+5])*iw*tex.height)));
        rgba[index]=tex.rgba[ty*tex.width+tx];
      }
    }
  }
  function project(i,x,y,z,w,u,v){
    const inv=1/w;
    projected[i]=(1+x*inv)*width*.5-.5;
    projected[i+1]=(1-y*inv)*height*.5-.5;
    projected[i+2]=z*inv;projected[i+3]=inv;
    projected[i+4]=u*inv;projected[i+5]=(1-v)*inv;
    projected[i+6]=z+w;projected[i+7]=w;
  }
  // Clip triangles crossing the near plane in homogeneous coordinates.
  function clipped(i,j,k,fill,tex,spare){
    const v=projected,poly=[];
    let a=k;
    for(const b of [i,j,k]){
      const da=v[a+6],db=v[b+6];
      if((da>=0)!==(db>=0)){
        const f=da/(da-db),wa=(1-f)*v[a+7],wb=f*v[b+7],w=wa+wb;
        for(let n=0;n<6;n++)v[spare+n]=(wa*v[a+n]+wb*v[b+n])/w;
        v[spare+2]=-1;poly.push(spare);spare+=8;
      }
      if(db>=0)poly.push(b);
      a=b;
    }
    for(let n=2;n<poly.length;n++)drawTriangle(poly[0],poly[n-1],poly[n],fill,tex);
  }
  function render(scene,camera){
    if(!screen)return;
    const current=output||screen;
    ({width,height,depth,rgba}=current);
    depth.fill(Infinity);scene.updateMatrixWorld(true);camera.updateMatrixWorld();
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const sky=texture(scene.background?.isTexture?scene.background:null);
    if(sky){
      for(let y=0;y<height;y++)rgba.fill(sky.rgba[Math.floor(y*sky.height/height)*sky.width],y*width,(y+1)*width);
    }else rgba.fill(shade(scene.background?.getHex?.()??0x252435,1));
    let brightness=1;
    scene.traverseVisible(o=>{
      if(o.isDirectionalLight){sun.copy(o.position).normalize();brightness=.55+o.intensity*.23;}
    });
    scene.traverseVisible(o=>{
      if(!o.isMesh)return;
      const tex=o.geometry.type==='PlaneGeometry'?texture(o.material.map):null;
      if(o.geometry.type==='PlaneGeometry'&&o.material.map&&!tex)return;
      const basic=o.material.isMeshBasicMaterial;
      for(let m=0;m<(o.isInstancedMesh?o.count:1);m++){
        if(o.isInstancedMesh){o.getMatrixAt(m,local);model.multiplyMatrices(o.matrixWorld,local);o.getColorAt(m,color);}
        else{model.copy(o.matrixWorld);color.copy(o.material.color);}
        const size=model.getMaxScaleOnAxis();
        if(!size)continue;
        clip.multiplyMatrices(view,model);
        const h=clip.elements;
        const approx=size*2.4;
        if(h[15]<-approx||Math.abs(h[12])>h[15]+approx*(1+camera.projectionMatrix.elements[0])||
          Math.abs(h[13])>h[15]+approx*(1+camera.projectionMatrix.elements[5]))continue;
        let g=o.geometry;
        if(g.type==='SphereGeometry'&&size/Math.max(.01,h[15])<.25)g=lowBall;
        if(g.type==='CylinderGeometry'&&g.parameters.radiusBottom===1&&g.parameters.radiusTop===1)g=lowDrum;
        const pos=g.attributes.position.array,uv=g.attributes.uv?.array,idx=g.index?.array;
        const spare=pos.length/3*8;
        if(projected.length<spare+16)projected=new Float64Array(spare+16);
        let any=false;
        for(let n=0,a=0;n<pos.length;n+=3,a+=8){
          const x=pos[n],y=pos[n+1],z=pos[n+2];
          const w=h[3]*x+h[7]*y+h[11]*z+h[15];
          project(a,h[0]*x+h[4]*y+h[8]*z+h[12],h[1]*x+h[5]*y+h[9]*z+h[13],
            h[2]*x+h[6]*y+h[10]*z+h[14],Math.abs(w)<1e-7?1e-7:w,uv?.[a/4]||0,uv?.[a/4+1]||0);
          if(projected[a+6]>=0)any=true;
        }
        if(!any)continue;
        normalMatrix.getNormalMatrix(model);
        const rgb=color.getHex();
        const ambient=.61*brightness;
        for(let n=0;n<(idx?.length??pos.length/3);n+=3){
          const a=(idx?idx[n]:n)*8,b=(idx?idx[n+1]:n+1)*8,c=(idx?idx[n+2]:n+2)*8;
          const crossing=projected[a+6]<0||projected[b+6]<0||projected[c+6]<0;
          if(!crossing&&(projected[b]-projected[a])*(projected[c+1]-projected[a+1])>=(projected[c]-projected[a])*(projected[b+1]-projected[a+1]))continue;
          normal.fromBufferAttribute(g.attributes.normal,a/8).applyNormalMatrix(normalMatrix);
          const fill=shade(rgb,basic?1:ambient+brightness*.52*Math.max(0,normal.dot(sun)));
          if(crossing)clipped(a,b,c,fill,tex,spare);
          else drawTriangle(a,b,c,fill,tex);
        }
      }
    });
    if(!output)ctx.putImageData(current.image,0,0);
  }
  return {software:true,shadowMap:{},render,setPixelRatio(){},
    setSize(w,h){
      const factor=Math.min(1,Math.sqrt(230400/(w*h)));
      const x=Math.max(1,Math.round(w*factor)),y=Math.max(1,Math.round(h*factor));
      if(screen?.width===x&&screen?.height===y)return;
      canvas.width=x;canvas.height=y;screen=buffer(x,y);
    },
    setRenderTarget(target){
      if(!target){output=null;return;}
      if(!targets.has(target.texture))targets.set(target.texture,buffer(180,300));
      output=targets.get(target.texture);
    }
  };
}
