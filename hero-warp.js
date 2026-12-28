// Observe a finger without blocking native scrolling, zooming or button clicks.
export function bindTouchFollow(element, onMove, onEnd) {
  let active = null;
  const find = touches => Array.from(touches).find(t => t.identifier === active);
  const start = event => {
    if (active !== null || event.touches.length !== 1) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    active = touch.identifier;
    onMove(touch.clientX, touch.clientY, touch.target);
  };
  const move = event => {
    if (active === null) return;
    const touch = find(event.touches);
    if (touch && event.touches.length === 1) onMove(touch.clientX, touch.clientY, touch.target);
  };
  const end = event => {
    if (active === null || !find(event.changedTouches)) return;
    active = null;
    onEnd();
  };
  element.addEventListener('touchstart', start, {passive:true});
  element.addEventListener('touchmove', move, {passive:true});
  element.addEventListener('touchend', end, {passive:true});
  element.addEventListener('touchcancel', end, {passive:true});
  return () => {
    element.removeEventListener('touchstart', start);
    element.removeEventListener('touchmove', move);
    element.removeEventListener('touchend', end);
    element.removeEventListener('touchcancel', end);
    if (active !== null) {active = null; onEnd();}
  };
}

// Continuous image deformation with a scroll-driven vertical ink trail.
export function mountHeroWarp(holder, image, fallback, reduced, finePointer, options = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'hero-warp';
  canvas.setAttribute('aria-hidden', 'true');
  const w = image.naturalWidth, h = image.naturalHeight, padding = .6;
  const resolution = Math.min(1, 2048 / Math.max(w, h * (1 + padding)));
  canvas.width = Math.max(1, Math.round(w * resolution));
  canvas.height = Math.max(1, Math.round(h * (1 + padding) * resolution));
  holder.style.setProperty('--art-ratio', `${w} / ${h}`);
  let gl, program, buffer, texture, nearestTexture, uniforms, ctx;
  let disposed = false, frame = 0, lastTime = 0;
  let progress = 0, target = 0, hover = 0, hoverTarget = 0;
  let pointer = [.5, .5], region = [0, 1];
  const vertex = `
    attribute vec2 a_position;
    attribute vec2 a_uv;
    varying vec2 v_uv;
    void main() { v_uv=a_uv; gl_Position=vec4(a_position,0.,1.); }
  `;
  const fragment = `
    precision highp float;
    varying vec2 v_uv;
    uniform sampler2D u_image;
    uniform sampler2D u_nearest;
    uniform vec2 u_pointer;
    uniform vec2 u_region;
    uniform float u_hover;
    uniform float u_progress;
    uniform float u_texel;
    uniform float u_texelX;
    vec4 trailAt(float x, float y, float trail) {
      vec4 sampleY=texture2D(u_nearest,vec2(clamp(x,0.,1.),clamp(y,0.,1.)));
      float nextY=(sampleY.r*65280.+sampleY.g*255.)/65535.;
      float distance=nextY-y;
      if (sampleY.a < .98 || distance < 0. || distance >= trail) return vec4(0.);
      vec4 ink=texture2D(u_image,vec2(clamp(x,0.,1.),min(1.,nextY+u_texel*1.5)));
      return ink*(1.-smoothstep(trail*.20,trail,distance))*smoothstep(.001,.035,trail);
    }
    void main() {
      float y = v_uv.y * 1.6 - .6;
      vec2 d = vec2((v_uv.x-u_pointer.x)/.16,(y-u_pointer.y)/.28);
      float influence = exp(-dot(d,d)*1.5)*u_hover;
      float anchor = u_pointer.y+.18;
      y = anchor+(y-anchor)/(1.+.24*influence);
      float globalY = u_region.x+y*u_region.y;
      float front = mix(-.38,1.38,u_progress);
      float delta = (globalY-front)/.36;
      float wave = exp(-delta*delta);
      float envelope = smoothstep(0.,.12,u_progress)*(1.-smoothstep(.88,1.,u_progress));
      float trail = .32*wave*envelope;
      vec4 base = vec4(0.);
      if (y >= 0. && y <= 1.) base=texture2D(u_image,vec2(v_uv.x,y));
      if (y < 1. && y > -trail && trail > .0001) {
        // Blend adjacent columns to soften the ends of thin contours.
        float stepX=max(u_texelX*2.,.0045);
        vec4 ink=trailAt(v_uv.x,y,trail)*.20;
        ink+=(trailAt(v_uv.x-stepX,y,trail)+trailAt(v_uv.x+stepX,y,trail))*.16;
        ink+=(trailAt(v_uv.x-stepX*2.,y,trail)+trailAt(v_uv.x+stepX*2.,y,trail))*.12;
        ink+=(trailAt(v_uv.x-stepX*3.,y,trail)+trailAt(v_uv.x+stepX*3.,y,trail))*.08;
        ink+=(trailAt(v_uv.x-stepX*4.,y,trail)+trailAt(v_uv.x+stepX*4.,y,trail))*.04;
        base+=ink*(1.-base.a);
      }
      gl_FragColor=base;
    }
  `;
  function shader(type, source) {
    const s=gl.createShader(type);
    gl.shaderSource(s,source); gl.compileShader(s);
    if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) {
      gl.deleteShader(s); throw Error('Artwork shader unavailable');
    }
    return s;
  }
  try {
    gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false});
    if (!gl) throw Error('WebGL unavailable');
    const vs=shader(gl.VERTEX_SHADER,vertex), fs=shader(gl.FRAGMENT_SHADER,fragment);
    program=gl.createProgram(); gl.attachShader(program,vs); gl.attachShader(program,fs);
    gl.linkProgram(program); gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Artwork program unavailable');
    gl.useProgram(program);
    buffer=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,1,0,0,-1,-1,0,1,1,1,1,0,1,-1,1,1]),gl.STATIC_DRAW);
    for (const [name,offset] of [['a_position',0],['a_uv',8]]) {
      const loc=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,2,gl.FLOAT,false,16,offset);
    }
    function configureTexture(tex) {
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    }
    texture=gl.createTexture(); configureTexture(texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    // Store the next opaque pixel below each position for a continuous upward trail.
    const source=document.createElement('canvas'); source.width=w; source.height=h;
    const sourceCtx=source.getContext('2d',{willReadFrequently:true});
    sourceCtx.drawImage(image,0,0);
    const pixels=sourceCtx.getImageData(0,0,w,h).data;
    const nearest=new Uint8Array(w*h*4);
    for (let x=0;x<w;x++) {
      let next=-1;
      for (let y=h-1;y>=0;y--) {
        const i=(y*w+x)*4;
        if (pixels[i+3]>=128) next=y;
        if (next<0) continue;
        const value=Math.round(next/Math.max(1,h-1)*65535);
        nearest[i]=value>>8; nearest[i+1]=value&255; nearest[i+3]=255;
      }
    }
    nearestTexture=gl.createTexture(); gl.activeTexture(gl.TEXTURE1); configureTexture(nearestTexture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,nearest);
    uniforms=Object.fromEntries(['u_pointer','u_region','u_hover','u_progress','u_nearest','u_texel','u_texelX'].map(n=>[n,gl.getUniformLocation(program,n)]));
    gl.uniform1i(uniforms.u_nearest,1); gl.uniform1f(uniforms.u_texel,1/h); gl.uniform1f(uniforms.u_texelX,1/w);
    gl.activeTexture(gl.TEXTURE0); gl.viewport(0,0,canvas.width,canvas.height);
  } catch {
    gl=null;
    // A separate canvas is needed if a WebGL context was already created.
    const replacement=document.createElement('canvas');
    replacement.className=canvas.className; replacement.setAttribute('aria-hidden','true');
    replacement.width=canvas.width; replacement.height=canvas.height;
    ctx=replacement.getContext('2d');
    fallback.hidden=true; fallback.after(replacement);
    canvas.remove();
    options.fallbackCanvas=replacement;
  }
  const output=options.fallbackCanvas || canvas;
  if (gl) {fallback.hidden=true; fallback.after(canvas);}
  holder.classList.add('has-warp');
  function schedule() {if (!disposed && !frame) frame=requestAnimationFrame(draw);}
  function draw(time) {
    frame=0;
    if (disposed) return;
    const dt=lastTime ? Math.min(50,time-lastTime) : 16;
    lastTime=time;
    const ease=1-Math.exp(-dt/85);
    progress+=(target-progress)*ease; hover+=(hoverTarget-hover)*ease;
    if (Math.abs(progress-target)<.0005) progress=target;
    if (Math.abs(hover-hoverTarget)<.001) hover=hoverTarget;
    if (gl) {
      gl.uniform2f(uniforms.u_pointer,...pointer);
      gl.uniform2f(uniforms.u_region,...region);
      gl.uniform1f(uniforms.u_hover,hover); gl.uniform1f(uniforms.u_progress,progress);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    } else if (ctx) {
      const cw=output.width,ch=output.height,baseH=ch/1.6, top=ch-baseH;
      const front=-.38+1.76*progress;
      const wave=Math.exp(-Math.pow((region[0]+region[1]*.5-front)/.36,2));
      const amount=.20*wave*Math.sin(Math.PI*progress);
      ctx.clearRect(0,0,cw,ch);
      for (let i=8;i>0;i--) {
        ctx.globalAlpha=.10*(1-i/10)*amount/.20;
        ctx.drawImage(image,0,top-baseH*amount*i/8,cw,baseH);
      }
      ctx.globalAlpha=1;
      if (hover > .001) {
        // Approximate the local stretch on devices without WebGL.
        const strips = Math.min(finePointer.matches ? 120 : 48, cw);
        for (let i=0;i<strips;i++) {
          const x0=i*cw/strips, x1=(i+1)*cw/strips;
          const dx=((i+.5)/strips-pointer[0])/.16;
          const dy=(.5-pointer[1])/.28;
          const scale=1+.24*hover*Math.exp(-(dx*dx+dy*dy)*1.5);
          const anchor=pointer[1]+.18;
          const y=top+baseH*anchor*(1-scale);
          ctx.drawImage(image, i*w/strips, 0, w/strips, h, x0, y, x1-x0+.5, baseH*scale);
        }
      } else ctx.drawImage(image,0,top,cw,baseH);
    }
    if (progress!==target || hover!==hoverTarget) schedule();
    else lastTime=0;
  }
  function move(e) {
    if (options.noHover || reduced.matches || !finePointer.matches || e.pointerType!=='mouse') return;
    follow(e.clientX, e.clientY);
  }
  function follow(x, y) {
    if (reduced.matches) return;
    const r=holder.getBoundingClientRect();
    if (!r.width || !r.height) return;
    pointer=[(x-r.left)/r.width,(y-r.top)/r.height];
    hoverTarget=1; schedule();
  }
  function leave() {hoverTarget=0; schedule();}
  const stopTouch = bindTouchFollow(holder, follow, leave);
  function scroll() {
    const hero=holder.closest('.hero'), stage=holder.closest('.hero-stage');
    const r=hero.getBoundingClientRect(), s=stage.getBoundingClientRect(), a=holder.getBoundingClientRect();
    region=[(a.top-s.top)/Math.max(1,s.height),a.height/Math.max(1,s.height)];
    target=reduced.matches ? 0 : Math.max(0,Math.min(1,-r.top/Math.max(1,r.height*.9)));
    if (reduced.matches) hoverTarget=0;
    schedule();
  }
  holder.addEventListener('pointermove',move);
  holder.addEventListener('pointerleave',leave);
  window.addEventListener('scroll',scroll,{passive:true});
  window.addEventListener('resize',scroll);
  reduced.addEventListener('change',scroll);
  scroll();
  return ()=>{
    disposed=true; cancelAnimationFrame(frame);
    stopTouch();
    holder.removeEventListener('pointermove',move); holder.removeEventListener('pointerleave',leave);
    window.removeEventListener('scroll',scroll); window.removeEventListener('resize',scroll);
    reduced.removeEventListener('change',scroll);
    if (gl) {gl.deleteTexture(texture);gl.deleteTexture(nearestTexture);gl.deleteBuffer(buffer);gl.deleteProgram(program);}
    output.remove(); fallback.hidden=false; holder.classList.remove('has-warp');
    holder.style.removeProperty('--art-ratio');
  };
}
