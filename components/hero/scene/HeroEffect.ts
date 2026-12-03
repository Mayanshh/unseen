import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import { Color, Texture, Uniform, Vector2, Vector3, Vector4 } from "three";

export const TRAIL_N = 12;
export const WORDS_N = 6;

const fragment = /* glsl */ `
#define TRAIL_N ${TRAIL_N}
uniform vec2 uOff;     // headline parallax in uv
uniform float uWake;
uniform float uTime, uAspect, uVel, uReveal, uCA, uLeak, uGrain, uVignette, uTrailR, uTextOn, uWordIdx, uWordMix;
uniform vec3 uSphere;   // xy = uv centre, z = radius in uv.y units
uniform vec3 uInk;
uniform vec4 uRect;     // text canvas rect: x0,y0(top),x1,y1 in viewport fractions
uniform vec2 uEyeV;     // eyebrow band in canvas v
uniform vec2 uWords[${WORDS_N}];
uniform vec3 uTrail[TRAIL_N]; // xy = uv (y up), z = strength
uniform sampler2D uText, uAlt;

float h21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }

// Khronos PBR neutral tone-map: keeps the pastel palette intact
vec3 neutral(vec3 c){
  const float sc=.76, ds=.15;
  float x=min(c.r,min(c.g,c.b)); float o = x<.08 ? x-6.25*x*x : .04; c-=o;
  float pk=max(c.r,max(c.g,c.b)); if(pk<sc) return c;
  float d=1.-sc; float np=1.-d*d/(pk+d-sc); c*=np/pk;
  float g=1.-1./(ds*(pk-np)+1.); return mix(c,vec3(np),g);
}
vec3 spectral(float t){ return clamp(vec3(abs(t*6.-3.)-1., 2.-abs(t*6.-2.), 2.-abs(t*6.-4.)), 0., 1.); }
vec3 scene(vec2 uv){
  vec3 s = texture2D(inputBuffer, clamp(uv,0.001,0.999)).rgb;
  // NaN/Inf guard: one bad texel in the half-float buffer must never smear into the neighbours
  if(any(isnan(s)) || any(isinf(s))) s = vec3(.80,.70,.76);
  return neutral(clamp(s, 0., 6.));
}

// ---- headline sampling -------------------------------------------------------------
vec2 toCanvas(vec2 uv){
  return vec2((uv.x-uRect.x)/(uRect.z-uRect.x), 1.-((1.-uv.y)-uRect.y)/(uRect.w-uRect.y));
}
// glyph coverage at a viewport uv, including per-letter reveal and the eyebrow word flip
float textA(vec2 uv){
  vec2 u0 = uv - uOff;
  vec2 q = toCanvas(u0);
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 0.;
  vec4 s = texture2D(uText, q);                 // R = glyph coverage, G = reveal order (opaque canvas: no alpha artefacts)
  float rev = smoothstep(0., 1., clamp((uReveal - s.g*.62)/.34, 0., 1.));
  float a = s.r*rev;
  if(uWordMix>.001 && q.y>uEyeV.x && q.y<uEyeV.y){
    vec2 w = uWords[int(uWordIdx+.5)];
    if(u0.x>w.x && u0.x<w.y) a = mix(a, texture2D(uAlt, q).r, uWordMix);
  }
  return a;
}
// soft "cursor wake": gaussian blobs along the recent pointer path
float wake(vec2 uv, vec2 asp){
  float f=0.;
  for(int i=0;i<TRAIL_N;i++){
    vec3 t=uTrail[i]; vec2 d=(uv-t.xy)*asp;
    f=max(f, t.z*exp(-dot(d,d)/(uTrailR*uTrailR)));
  }
  return f;
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
  vec2 asp = vec2(uAspect,1.);
  vec2 c = uv-.5;
  float r2 = dot(c*asp, c*asp);

  // ---- 1. spectral dispersion. Centre stays razor sharp: radial CA grows only toward the edges,
  //         plus a prismatic leak on the left edge that fades once the intro lands.
  float rr = sqrt(r2);
  float edge = smoothstep(.28, 1.0, rr);
  float leakMask = smoothstep(.55, .0, uv.x);
  float sR = uCA*(.0002 + edge*edge*.0032) + uVel*.0006;
  float sL = uLeak*(.0003 + .0040*leakMask*leakMask);
  vec3 col;
  if(sR + sL < .00035){ col = scene(uv); }
  else {
    vec2 dR = c/(rr+1e-4);
    vec3 acc=vec3(0.), wsum=vec3(0.);
    for(int i=0;i<5;i++){
      float t=float(i)/4.; vec3 w=spectral(t)+.12;
      vec2 o = (dR*sR*vec2(1./uAspect,1.) + vec2(sL,0.))*(t-.5)*2.;
      acc += scene(uv+o)*w; wsum += w;
    }
    col = acc/wsum;
  }
  // soft pearly glow around highlights (sky windows, pearl) — dreamy, cheap 6-tap ring
  vec3 gl = vec3(0.);
  for(int i=0;i<4;i++){ float a=float(i)*1.5708+.785; gl += max(scene(uv+vec2(cos(a)/uAspect,sin(a))*.007)-.80, 0.); }
  col += gl*(.35/4.);

  // ---- 2. headline
  vec2 qIn = toCanvas(uv - uOff);
  bool inRect = qIn.x>-.06 && qIn.x<1.06 && qIn.y>-.06 && qIn.y<1.06;   // text work only where text can be
  if(uTextOn>.5 && inRect){
    float f = uWake > .004 ? wake(uv, asp) : 0.;                                   // 0 idle … 1 under the cursor
    vec2 tuv = uv;
    tuv += (vec2(vn(uv*vec2(14.,26.)+uTime*.35), vn(uv*vec2(18.,12.)-uTime*.3))-.5)*.0008;   // barely-there liquid idle
    vec2 flow = vec2(vn(uv*vec2(26.,48.)+uTime*.7), vn(uv*vec2(31.,22.)-uTime*.55))-.5;
    tuv += flow*f*.0085*vec2(1.,1.4);                           // liquid smear under the wake

    float ca = f*.0028 + uVel*.0012;
    vec3 A = vec3(textA(tuv+vec2(ca,0.)), textA(tuv), textA(tuv-vec2(ca,0.)));

    // refraction through the pearl
    vec2 sd = (uv-uSphere.xy)*asp; float sl = length(sd)/uSphere.z;
    float inside = 0.;
    if(sl<1.){
      vec2 nrm = sd/uSphere.z;
      float k = (1.-sl*sl);
      vec2 off = -nrm*k*.04*vec2(1./uAspect,1.);
      vec3 R = vec3(textA(tuv+off*1.12), textA(tuv+off), textA(tuv+off*.88));
      inside = smoothstep(1.,.93,sl);
      A = mix(A, R*.82, inside);
      float ang = atan(sd.y,sd.x)+uTime*.2;
      vec3 irid = .5+.5*cos(6.283*(vec3(0.,.33,.67)+ang*.4+sl));
      col = mix(col, mix(col,irid,.10), inside*.5);
    }

    vec3 ink = uInk;
    ink = mix(ink, ink+vec3(.34,.30,.42), smoothstep(.55,1.,vn(uv*vec2(4.,7.)+vec2(uTime*.07,0.)))*.28); // faint sheen
    vec3 pale = vec3(.93,.89,1.) + cos(6.283*(vec3(0.,.33,.67)+uv.x*2.2+uTime*.12))*.07;   // lilac-white with a hint of spectrum
    ink = mix(ink, pale, smoothstep(.10,.75,f)*.9);             // letters turn pale lilac glass under the wake
    A *= 1. - f*.18;
    col = mix(col, ink, A);
  }

  // ---- 3. grain + vignette
  float g = h21(uv*resolution + fract(uTime)*91.7) - .5;
  col += g*uGrain*(1.-col*.35);
  col *= 1. - uVignette*smoothstep(.25,.95,r2*1.6);

  outputColor = vec4(col, 1.);
}`;

export class HeroEffect extends Effect {
  constructor() {
    super("HeroEffect", fragment, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, Uniform>([
        ["uTime", new Uniform(0)], ["uAspect", new Uniform(1.78)], ["uVel", new Uniform(0)], ["uWake", new Uniform(0)], ["uOff", new Uniform(new Vector2())],
        ["uReveal", new Uniform(0)], ["uCA", new Uniform(1)], ["uLeak", new Uniform(1)],
        ["uGrain", new Uniform(0.07)], ["uVignette", new Uniform(0.2)],
        ["uTrailR", new Uniform(0.03)], ["uTextOn", new Uniform(0)],
        ["uWordIdx", new Uniform(0)], ["uWordMix", new Uniform(0)],
        ["uRect", new Uniform(new Vector4(0.3, 0.2, 0.7, 0.6))], ["uEyeV", new Uniform(new Vector2(0.9, 1))],
        ["uWords", new Uniform(Array.from({ length: WORDS_N }, () => new Vector2()))],
        ["uTrail", new Uniform(Array.from({ length: TRAIL_N }, () => new Vector3()))],
        ["uSphere", new Uniform(new Vector3(0.65, 0.5, 0.1))],
        ["uInk", new Uniform(new Color("#241f26"))],
        ["uText", new Uniform<Texture | null>(null)], ["uAlt", new Uniform<Texture | null>(null)],
      ]),
    });
  }
  u<T = number>(k: string) { return this.uniforms.get(k)! as Uniform<T>; }
}
