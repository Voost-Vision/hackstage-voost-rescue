#pragma once
const char *sceneVS=R"(#version 300 es
precision highp float;
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec2 uv0;
layout(location=3) in vec3 x;
layout(location=4) in vec3 y;
layout(location=5) in vec3 z;
layout(location=6) in vec3 o;
layout(location=7) in vec4 paint;
layout(location=8) in vec2 style;
uniform vec3 E,X,Y,Z;
uniform float lens;
out vec3 W,N;
out vec2 uv;
flat out vec4 col;
flat out vec2 fx;
void main(){
    W=o+x*p.x+y*p.y+z*p.z;
    N=normalize(x*(n.x/dot(x,x))+y*(n.y/dot(y,y))+z*(n.z/dot(z,z)));
    vec3 d=W-E;
    float h=dot(d,Z);
    gl_Position=vec4(dot(d,X)*lens*.5625,dot(d,Y)*lens,1.00066689*h-.08002668,h);
    uv=uv0;col=paint;fx=style;
})";
const char *sceneFS=R"(#version 300 es
precision highp float;
in vec3 W,N;
in vec2 uv;
flat in vec4 col;
flat in vec2 fx;
uniform vec3 E,lamp,glint;
uniform float t,night,alt;
uniform sampler2D pane;
out vec4 outColor;
float sat(float v){return clamp(v,0.,1.);}
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){
    int k=int(fx.x+.1);
    vec3 c=col.rgb*col.rgb,v=E-W;
    float d=length(v);
    v/=d;
    if(k==5){
        float r=length(uv*2.-1.);
        outColor=vec4(0.,0.,.015,.72*max(0.,1.-r*r));return;
    }
    if(k==6){
        float y=1.-uv.y;
        float w=abs(2.*uv.x-1.)/(.024+.976*y);
        float a=pow(max(0.,1.-w*w),.6)*pow(1.-y,1.45);
        float band=.94+.06*sin(23.*y+fx.y+t*1.6);
        outColor=vec4(c*a*col.a*band,0.);return;
    }
    if(k==7){
        vec2 st=(uv-.5)*2.;
        float f=pow(max(0.,1.-length(st)),3.);
        outColor=vec4(c*f*col.a,0.);return;
    }
    if(k==3||k==4){
        if(k==3){
            vec2 q=abs((uv-.5)*vec2(1.,2.))-.5*vec2(.8,1.8);
            if(length(max(q,0.))>.1)discard;
        }
        vec3 s=texture(pane,uv).rgb;
        float shine=(1.-smoothstep(0.,.04,abs(uv.x+.35*uv.y-1.22-.12*sin(t))))*.016;
        outColor=vec4(s*s*1.21+shine+.0015,1.);return;
    }
    float fog=smoothstep(2.,69.,d);
    vec3 mist=mix(vec3(.017,.011,.058),vec3(.052,.012,.054),sat(1.-abs(W.y)*.083));
    vec3 a;
    if(k==1){
        // Wet ground, colored pools from the stage and strings of lamps.
        vec2 p=W.xz;
        float r=hash(floor(p*vec2(9.,95.)));
        float ripples=.72+.35*r+.11*sin(23.*p.y+sin(5.*p.x));
        float eddy=sin(p.x*.62+1.6*sin(.4*p.y));
        a=mix(vec3(.009,.014,.042),vec3(.08,.034,.105),.6+.4*eddy);
        a+=vec3(.73,.09,.13)*exp(-abs(p.x)*.41-abs(p.y+12.)*.083)*ripples;
        a+=vec3(.015,.39,.66)*exp(-abs(abs(p.x)-10.+.65*eddy)*.48-abs(p.y+10.)*.063)*ripples;
        a+=vec3(.58,.14,.04)*exp(-abs(abs(p.x)-15.)*.72)*ripples;
        a*=.68+.46*r;
    }else if(k==2){
        vec2 p=(uv-.5)*vec2(1.,-1.)*2.;
        if(dot(p,p)>1.)discard;
        float v0=p.y*.5+.5;
        float b=step(.16-.24*p.y,fract(p.y*8.-.16*t));
        if(p.y<.03&&b<.5)discard;
        a=mix(vec3(2.4,.022,.21),vec3(3.2,1.25,.25),v0);
        if(alt>.5)a=mix(vec3(.033,.073,.77),vec3(.21,2.4,1.83),v0);
    }else{
        vec3 n=normalize(N);
        vec3 light=normalize(vec3(-.43,.83,.47));
        float rim=pow(1.-sat(dot(v,n)),2.);
        vec3 dir=normalize(vec3(.35,.52,-.83));
        float blue=sat(dot(n,normalize(vec3(.84,.24,-.56))));
        float red=sat(dot(n,normalize(vec3(-.83,.24,-.47))));
        float key=sat(dot(n,light));
        float sky=.5+.5*n.y;
        vec3 l=vec3(.22,.24,.49)*(.42+sky)+key*vec3(.79,.62,.56);
        l+=vec3(1.,.10,.17)*(red*1.1+red*rim*2.7)+vec3(.12,.92,1.45)*(blue+blue*rim*2.);
        l+=sat(dot(dir,n))*vec3(.68,.24,.56);
        float spec=pow(sat(dot(normalize(v+light),n)),38.);
        vec3 refl=vec3(.08,.09,.17)*spec;
        refl+=rim*(vec3(.03,.022,.07)+pow(blue,3.)*vec3(.11,.53,.73)+pow(red,3.)*vec3(1.,.14,.11));
        vec3 dif=lamp-W;
        float strength=1./(1.+dot(dif,dif)*5.);
        l+=glint*strength*(.15+sat(dot(n,normalize(dif))));
        refl+=strength*glint*.16*pow(sat(dot(n,normalize(v+normalize(dif)))),22.);
        if(k==8){
            refl+=rim*rim*vec3(.4,.45,.6)+pow(sat(dot(n,normalize(v+light))),60.)*.38;
        }
        a=(c*l+refl)*mix(1.,night,smoothstep(2.,14.,d));
        if(col.a>0.)a=c*col.a;
    }
    outColor=vec4(mix(a,mist,fog*.78),1.);
})";
const char *quadVS=R"(#version 300 es
precision highp float;
out vec2 uv;
void main(){
    vec2 p=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
    uv=p;gl_Position=vec4(p*2.-1.,0.,1.);
})";
const char *skyFS=R"(#version 300 es
precision highp float;
in vec2 uv;
uniform vec3 X,Y,Z;
uniform float lens,t;
out vec4 outColor;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float field(vec2 q){
    vec2 p=floor(q),f=fract(q);f=f*f*(3.-2.*f);
    return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),mix(hash(p+vec2(0,1)),hash(p+1.),f.x),f.y);
}
void main(){
    vec2 p=2.*uv-1.;
    vec3 ray=normalize(Z*lens+X*p.x*1.777778+Y*p.y);
    float h=max(0.,ray.y);
    vec2 q=vec2(atan(ray.x,-ray.z),ray.y);
    vec2 s=q*vec2(3.7,10.)+t*.035;
    float clouds=field(s)*.54+field(s*2.2)*.28+field(s*5.)*.18;
    vec3 c=mix(vec3(.004,.006,.039),vec3(.15,.024,.094),exp(-11.*h+clouds-.5));
    c+=vec3(.014,.019,.058)*exp(-30.*(h-.16)*(h-.16))*clouds;
    vec2 grid=q*147.;float r=hash(floor(grid));
    if(r>.953)c+=vec3(.57,.57,.94)*max(0.,1.-length(fract(grid)-.5)*5.)*(.56+.4*sin(4.*t+100.*r));
    outColor=vec4(c,1.);
})";
const char *focusFS=R"(#version 300 es
precision highp float;
uniform sampler2D img,zbuf;
uniform float focus,iris,height;
in vec2 uv;
out vec4 outColor;
void main(){
    float z=texture(zbuf,uv).r;
    float radius=abs(25.-24.9916667*z-1./focus)*iris;
    radius=min(radius,.036);
    vec3 a=textureLod(img,uv,0.).rgb;
    if(radius*height>1.){
        float level=max(0.,log2(radius*height*.43));
        vec2 s=vec2(.5625,1.)*radius;
        vec2 w=vec2(.97,.24);
        vec3 sum=vec3(0.);
        float n=0.;
        for(int i=0;i<24;i++){
            w=mat2(-.73737,.67549,-.67549,-.73737)*w;
            vec3 c=textureLod(img,uv+w*s*sqrt((float(i)+.5)/24.),level).rgb;
            float b=1.+min(4.,dot(c,vec3(2.)));
            sum+=c*b;n+=b;
        }
        a=mix(a,sum/n,smoothstep(1.,2.3,radius*height));
    }
    outColor=vec4(a,1.);
})";
const char *finishFS=R"(#version 300 es
precision highp float;
uniform sampler2D img,plate,badge;
uniform float t,alpha,fade,level,alt;
in vec2 uv;
out vec4 outColor;
vec3 soft(vec2 p,float m){
    float l=m+level;
    vec2 u=exp2(l)*.54/vec2(textureSize(img,0));
    return (textureLod(img,p+u,l).rgb+textureLod(img,p-u,l).rgb+
            textureLod(img,p+vec2(-u.x,u.y),l).rgb+textureLod(img,p+vec2(u.x,-u.y),l).rgb)*.25;
}
void main(){
    vec2 p=vec2(uv.x,1.-uv.y);
    vec3 c=textureLod(img,p,0.).rgb;
    vec3 blur=soft(p,3.)*.28+soft(p,5.)*.4+soft(p,6.65)*.32;
    float halo=((t>=24.&&t<28.)||(t>=32.&&t<35.))?.27:.49;
    c+=max(vec3(0.),blur-.089)*halo*smoothstep(.0,.11,dot(c,vec3(.73)));
    float v=dot(uv-.5,uv-.5);
    c*=1.08-.97*v;
    if(alt>.5){
        float wide=(t<6.||t>=40.||(t>=18.&&t<24.))?1.:.33;
        vec3 cold=vec3(.54*c.r+.09*c.b,.79*c.g+.13*c.r,.95*c.b+.11*c.r);
        c=mix(c,cold,wide);
        c*=1.-wide*.19;
        c+=vec3(.001,.002,.006);
    }
    c=clamp((c*(1.71*c+.23))/(c*(1.53*c+.71)+.24),0.,1.);
    c=sqrt(c)*vec3(1.,.993,1.)+vec3(.014,.012,.029);
    vec4 ink=texture(plate,uv+vec2(0.,-.013*(1.-alpha)));
    c=mix(c,ink.rgb,ink.a*alpha)*fade;
    float grain=fract(52.982*fract(dot(vec2(.06711056,.00583715),gl_FragCoord.xy)+t*.301));
    c+=(grain-.5)*.021;
    vec4 text=texture(badge,uv);
    outColor=vec4(mix(c,text.rgb,text.a),1.);
})";
