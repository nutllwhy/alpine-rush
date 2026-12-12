import * as T from "three";
import { rng } from "./course.js";
export function noiseMap(n = 512) {
  const r = rng(1749),
    a = new Uint8Array(n * n * 4);
  for (let i = 0; i < a.length; i++) a[i] = r() * 256;
  const tex = new T.DataTexture(a, n, n, T.RGBAFormat);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
const common = `
uniform sampler2D tex;
float n(vec2 p){
  vec2 f=fract(p);f=f*f*(3.-2.*f);
  return texture2D(tex,(floor(p)+f+.5)/512.,-10.).x;
}
float fb(vec2 p){
 float a=.5,f=0.;
 for(int i=0;i<7;i++){
   f+=a*n(p); p=mat2(1.58,1.28,-1.28,1.58)*p+vec2(.3,2.9);a*=.5;
 }return f;
}
vec3 atmosphere(vec2 p){
 float y=p.y;
 float d=length(p-vec2(-.71,.308));
 vec3 sky=mix(vec3(.04,.30,.592),vec3(.845,.926,.982),.83*exp(-max(y+.11,0.)*4.76));
 sky+=vec3(.29,.25,.17)*exp(-d*d*3.) + vec3(1.,.87,.65)*(.007/(d*d+.004));
 float cir=fb(p*vec2(4.,21.)+vec2(19.,2.)+fb(7.*p)*.58);
 sky=mix(sky,vec3(1.,.986,.972),smoothstep(.47,.78,cir)*.55);
 return sky;
}`;
export function makeSky(renderer, scene, noise) {
  // Build a cylindrical landscape in linear angular coordinates once, then sample by view direction.
  const W = Math.min(5120, renderer.capabilities.maxTextureSize),
    H = Math.round(W * 0.44);
  const rt = new T.WebGLRenderTarget(W, H, { minFilter: T.LinearFilter, depthBuffer: false });
  const tmp = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let mesh;
  const draw = (
    geometry,
    fragmentShader,
    vertexShader = `varying vec2 p;void main(){p=position.xy*vec2(1.92,.845);gl_Position=vec4(position.xy,0.,1.);}`,
    uniforms = {},
    trans = false,
  ) => {
    const mat = new T.ShaderMaterial({
      uniforms: { tex: { value: noise }, ...uniforms },
      fragmentShader,
      vertexShader,
      side: T.DoubleSide,
      depthTest: false,
      depthWrite: false,
      transparent: trans,
    });
    mesh = new T.Mesh(geometry, mat);
    mesh.frustumCulled = false;
    tmp.add(mesh);
    renderer.render(tmp, cam);
    tmp.remove(mesh);
    mat.dispose();
  };
  let quad = new T.PlaneGeometry(2, 2);
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.autoClear = false;
  draw(quad, common + `varying vec2 p;void main(){gl_FragColor=vec4(atmosphere(p),1.);}`);
  const frag =
    common +
    `
 varying vec3 pos;
 varying float ridge;
 uniform float layer;
 void main(){
 vec3 normal=normalize(cross(dFdx(pos),dFdy(pos)));
 if (normal.z<0.) normal=-normal;
 vec3 light=normalize(vec3(-.88,.49,.14));
 vec2 q=pos.xy+pos.z*vec2(.29,.66);
 float flake=fb(q*vec2(196.,110.)+vec2(layer*76.,6.));
 float veins=fb((q+flake*.002)*vec2(650.,225.)+pos.y*165.);
 float steep=normal.y*.63+flake*.55+veins*.34+pos.y*.40;
 float cap=smoothstep(.54,.735,steep);
 float lit=dot(normal,light)+.2*(veins-.5);
 float face=smoothstep(-.12,.33,lit+ridge*.28);
 vec3 rock=mix(vec3(.166,.211,.291),vec3(.44,.48,.52),face)*(.62+.7*veins);
 vec3 ice=mix(vec3(.36,.51,.692)+.13*normal.y,vec3(.98,.98,.966),face)+.07*lit+.12*(flake-.5);
 vec3 c=mix(rock,ice,cap);
 float haze=.158+layer*.16+.5*(1.-smoothstep(-.224,.135,pos.y));
 vec3 air=mix(vec3(.615,.775,.887),vec3(.92,.936,.946),smoothstep(.32,.88,-pos.x));
 c=mix(c,air,haze);
 gl_FragColor=vec4(c,1.);
 }`;
  const vtx = `
 varying vec3 pos;
 varying float ridge;
 uniform sampler2D tex;
 uniform float layer;
 float n(vec2 p){
   vec2 f=fract(p);f=f*f*(3.-2.*f);
   return textureLod(tex,(floor(p)+f+.5)/512.,0.).x;
 }
 float peak(float x,float x0,float h,float slope){
  return h-pow(abs(x-x0),.82)*slope;
 }
 void main(){
   float x=position.x*1.92;
   float t=(1.-position.y)*.5;
   float z=t*.69;
   float a=x+7.9*layer;
   vec2 p=vec2(a,z);
   float u=x+.09*(n(p*11.)-.5)+.031*(n(p*31.)-.5)+.11*(t-.22)*sin(19.*x+layer*5.);
   float h=-.03+.09*(n(vec2(10.*u,layer))-.5);
   if(layer==2.) {
     h=-.01+abs(.070*sin(5.*u))+.06*(n(vec2(10.*u,2.))-.5);
   } else if(layer==1.){
     h=max(peak(u,-.32,.219,.89),peak(u,.11,.105,.91));
     h=max(h,peak(u,-.053,.111,1.20));
     h=max(h,peak(u,-.61,.144,1.00));
     h=max(h,peak(u,.53,.168,.88));
     h=max(h,peak(u,.66,.213,1.12));
     h=max(h,peak(u,.90,.122,.88));
     h=max(h,peak(u,-.98,.196,.87));
     h=max(h,peak(abs(u),1.4,.135,.8));
     h=max(h,-.056);
   } else {
     h=-.176+.20*smoothstep(.04,.86,abs(u))+.065*cos(11.*u+.86)+.052*sin(21.*u);
   }
   float crest=.137+.103*(n(vec2(5.2*a,layer))-.5);
   h-=abs(z-crest)*(.93+.29*n(p*7.));
   vec2 b=vec2(a+.15*z,z*.77);
   float amp=.106;
   float f=0.;
   for(int i=0;i<7;i++){
    f+=amp*(.38-abs(n(b*13.)-.5)*1.76);
    amp*=.455;b=mat2(1.93,.6,-.6,1.93)*b+vec2(.83,7.);
   }
   h=h*(layer==1.?.75:.8)+f*(layer==0.?.48:.66)-.042;
   ridge=f*12.;
   pos=vec3(x,h,z);
   gl_Position=vec4(x/1.92,h/.845,0.,1.);
 }`;
  // Plane triangles are ordered from the back of each ridge towards the viewer.
  const cliffs = new T.PlaneGeometry(2, 2, 2752, 296);
  for (let i = 2; i >= 0; --i) draw(cliffs, frag, vtx, { layer: { value: i } });
  cliffs.dispose();
  draw(
    quad,
    common +
      `
 varying vec2 p;
 void main(){
   vec2 q=p*vec2(8.,29.);
   float f=fb(q+vec2(.2,18.));
   float edge=-.117+.19*(f-.5)+.035*sin(p.x*8.);
   float alpha=(1.-smoothstep(edge-.048,edge+.027,p.y));
   float light=fb(q*1.3+vec2(-.12,18.6)+f*.62);
   vec3 cloud=mix(vec3(.655,.773,.885),vec3(1.,.994,.968),smoothstep(.24,.67,light-.46*(p.y+.18)));
   cloud+=.17*(f-.52);
   vec3 near=mix(vec3(.76,.853,.935),vec3(.913,.933,.946),f);
   cloud=mix(cloud,near,(1.-smoothstep(-.424,-.16,p.y)));
   gl_FragColor=vec4(cloud,alpha);
 }`,
    undefined,
    {},
    true,
  );
  quad.dispose();
  renderer.setRenderTarget(null);
  renderer.autoClear = true;
  const sky = new T.Mesh(
    new T.BoxGeometry(2, 2, 2),
    new T.ShaderMaterial({
      uniforms: { pano: { value: rt.texture } },
      depthWrite: false,
      depthTest: false,
      side: T.BackSide,
      vertexShader: `varying vec3 ray;
 void main(){ray=position;vec4 v=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);gl_Position=v.xyww;}`,
      fragmentShader: `varying vec3 ray;uniform sampler2D pano;
 void main(){vec3 r=normalize(ray);vec2 uv=vec2(asin(clamp(r.x/max(.001,length(r.xz)),-1.,1.))/3.84,r.y/max(.001,length(r.xz))/1.69)+.5;
 gl_FragColor=vec4(mix(texture2D(pano,uv).rgb,vec3(.075,.243,.52),smoothstep(.84,1.,uv.y)),1.);}`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);
}
