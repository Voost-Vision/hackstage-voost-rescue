#pragma once
#include "geometry.h"
#include <cstdio>
#include <stdexcept>
#include <string>

struct Image {
    int w,h;
    std::vector<uint8_t> data;
    void read(int index){
        std::string path="build/"+std::to_string(index)+".rgb";
        FILE *f=fopen(path.c_str(),"rb");
        if(!f) throw std::runtime_error(path);
        if(fscanf(f,"%d %d",&w,&h)!=2||fgetc(f)!='\n') throw std::runtime_error(path);
        data.resize(w*h*3);
        if(fread(data.data(),1,data.size(),f)!=data.size()) throw std::runtime_error(path);
        fclose(f);
    }
    V color(int i) const {
        return {double(data[i]),double(data[i+1]),double(data[i+2])};
    }
    V lookup(double u,double v) const {
        double x=sat(u)*(w-1.0001),y=sat(v)*(h-1.0001);
        int i=int(x),j=int(y),a=(j*w+i)*3,b=a+3*w;
        return mix(mix(color(a),color(a+3),x-i),mix(color(b),color(b+3),x-i),y-j);
    }
};
Image prints[48];
struct Camera {
    V target;
    double span, yaw, elevation, cx, cy, lens, aperture;
};
Camera blend(Camera a,Camera b,double t){
    return {mix(a.target,b.target,t),mix(a.span,b.span,t),mix(a.yaw,b.yaw,t),
        mix(a.elevation,b.elevation,t),mix(a.cx,b.cx,t),mix(a.cy,b.cy,t),
        mix(a.lens,b.lens,t),mix(a.aperture,b.aperture,t)};
}
struct Point {
    double x,y,d;
    V c,uv;
};
struct Pixel {float r,g,b,d;};
std::vector<Pixel> canvas;
int W,H;
V eye,right,up,away;
double ox,oy,focal,distance3;
V key=unit({-.58,-.52,1}),fill=unit({.5,.9,.42});
void setView(Camera cam,int width,int height){
    W=width;H=height;
    canvas.resize(W*H);
    double turn=cam.yaw*pi/180, rise=cam.elevation*pi/180;
    right=circle(turn);
    away=cross(right,Z)*cos(rise)+Z*sin(rise);
    up=cross(away,right);
    distance3=cam.span*cam.lens;
    eye=cam.target+away*distance3;
    focal=W*cam.lens;
    ox=W*cam.cx;oy=H*cam.cy;
}
Point project(V p){
    V q=p-eye;
    double d=-dot(q,away);
    return {ox+dot(q,right)*focal/d,oy-dot(q,up)*focal/d,1/d,{},{}};
}
template<class F> void scan(Point a,Point b,Point c,int width,int height,F fn){
    double p=b.x-a.x,q=b.y-a.y,r=c.x-a.x,s=c.y-a.y,det=p*s-r*q;
    if(fabs(det)<1.e-6)return;
    int x0=std::max(0,(int)ceil(std::min({a.x,b.x,c.x})));
    int x1=std::min(width-1,(int)floor(std::max({a.x,b.x,c.x})));
    int y0=std::max(0,(int)ceil(std::min({a.y,b.y,c.y})));
    int y1=std::min(height-1,(int)floor(std::max({a.y,b.y,c.y})));
    if(x1<x0||y1<y0)return;
    double ux=s/det,uy=-r/det,vx=-q/det,vy=p/det;
    for(int y=y0;y<=y1;y++){
        double u=ux*(x0-a.x)+uy*(y-a.y),v=vx*(x0-a.x)+vy*(y-a.y);
        for(int x=x0;x<=x1;x++,u+=ux,v+=vx)
            if(u>=-1.e-7&&v>=-1.e-7&&u+v<=1.0000001) fn(x+y*width,1-u-v,u,v);
    }
}
// Layered penumbras on the table. The contact layer fades out with height.
constexpr int S=1024;
float shadow[S*S],mask[S*S],work[S*S];
void blur(const float *a,float *b,int radius){
    double k=1./(2*radius+1);
    for(int i=0;i<S;i++){
        const float *row=a+i*S;
        double sum=0;
        for(int j=0;j<radius;j++)sum+=row[j];
        for(int j=0;j<S;j++){
            if(j+radius<S)sum+=row[j+radius];
            if(j>radius)sum-=row[j-radius-1];
            b[i+j*S]=float(sum*k);
        }
    }
}
void cast(){
    std::fill_n(shadow,S*S,0.f);
    for(int pass=0;pass<2;pass++){
        std::fill_n(mask,S*S,0.f);
        auto map=[&](V p){
            double h=p.z;
            p=p-key*(p.z*(pass?.84:.08));
            return Point{S*(.5+p.x/20),S*(.5+p.y/20),h,{},{}};
        };
        for(auto &f:scene){
            if(f.a.p.z<.018&&f.b.p.z<.018&&f.c.p.z<.018)continue;
            auto a=map(f.a.p),b=map(f.b.p),c=map(f.c.p);
            scan(a,b,c,S,S,[&](int i,double x,double y,double z){
                double h=a.d*x+b.d*y+c.d*z;
                float alpha=pass?.155f:float(.42/(1.+std::max(0.,h)*3.2));
                mask[i]=std::max(mask[i],alpha);
            });
        }
        int r=pass?10:4;
        for(int n=0;n<3;n++){ blur(mask,work,r);blur(work,mask,r);}
        for(int i=0;i<S*S;i++)shadow[i]+=mask[i];
    }
}
V light(V normal,V view,V base,int mat){
    V n=unit(normal);
    if(dot(n,view)<0)n=n*(-1);
    double a=dot(n,key),b=dot(n,fill);
    double amount=.716+.23*a+.06*n.z+.054*b;
    double edge=1-sat(dot(n,view)),rim=edge*edge*edge;
    double sheen=sat(dot(n,unit(view+key)));
    double soft=sat(dot(n,unit(view+fill)));
    for(int i=0;i<5;i++){sheen*=sheen;soft*=soft;}
    double spec=mat==-1?0:47*sheen+53*soft+13*rim;
    return base*V{amount+.036*a,amount+.026,amount+.065-.02*a}+V{spec,spec,spec}
        +V{1,4,10}*(1-a);
}
void draw(const Face &f){
    Point a=project(f.a.p),b=project(f.b.p),c=project(f.c.p);
    if(a.d<=0||b.d<=0||c.d<=0)return;
    if(std::max({a.y,b.y,c.y})<0||std::min({a.y,b.y,c.y})>=H||
       std::max({a.x,b.x,c.x})<0||std::min({a.x,b.x,c.x})>=W)return;
    int m=f.color;
    V base=rgb(m);
    auto prep=[&](Point &p,Vertex v){
        if(m==-1) p.uv=v.p*p.d;
        else if(m<0) p.uv=v.uv*p.d;
        else p.c=light(v.n,unit(eye-v.p),base,m);
    };
    prep(a,f.a);prep(b,f.b);prep(c,f.c);
    scan(a,b,c,W,H,[&](int i,double x,double y,double z){
        double d=x*a.d+y*b.d+z*c.d;
        Pixel &p=canvas[i];
        if(d<=p.d)return;
        V col;
        if(m>=0) col=a.c*x+b.c*y+c.c*z;
        else{
            V uv=(a.uv*x+b.uv*y+c.uv*z)*(1/d);
            if(m==-1){
                double t=shadow[int(S*sat(.5+uv.x/20))+S*int(S*sat(.5+uv.y/20))];
                col=V{247,244,235}*(1.-uv.x*.004-uv.y*.002)-V{298,247,143}*t;
            }else{
                col=prints[-m].lookup(uv.x,uv.y);
                double u=uv.x+uv.y*.78+.35*away.x-.24*away.z;
                double glint=smooth(.17,.61,u)*smooth(.87,.64,u);
                double clearcoat=glint*.066+.026*smooth(.12,.19,u)*smooth(.41,.21,u);
                col=mix(col,V{227,240,255},clearcoat);
            }
        }
        p={float(col.x),float(col.y),float(col.z),float(d)};
    });
}
// Opposed taps cancel the slope of continuous faces and leave contact shadows.
float shade(int i,int stride,float f){
    float a=canvas[i+stride].d,b=canvas[i-stride].d,d=canvas[i].d;
    float x=(a-d)*f,y=(b-d)*f;
    return std::max(0.f,x/(1.f+x*x)+y/(1.f+y*y)-.04f);
}
std::vector<Pixel> reduced;
std::vector<uint8_t> bytes;
void finish(int width,int height,Camera cam,int aa){
    reduced.resize(width*height);
    bytes.resize(width*height*3);
    int n=std::max(2,W/320),m=3*n;
    double factor=focal*distance3;
    for(int y=0;y<height;y++)for(int x=0;x<width;x++){
        int i=y*aa*W+x*aa;
        float red=0,green=0,blue=0;
        for(int j=0;j<aa;j++)for(int k=0;k<aa;k++){
            Pixel a=canvas[i+j*W+k];
            red+=a.r;green+=a.g;blue+=a.b;
        }
        int q=i+aa/2*(W+1);
        float ao=1;
        if(x*aa>m&&y*aa>m&&x*aa<W-m-2&&y*aa<H-m-2){
            float f=factor*.48f/n;
            ao-=.10f*(shade(q,n,f)+shade(q,n*W,f)+shade(q,n*W+n,f)+shade(q,n*W-n,f))
              +.062f*(shade(q,m,f/3)+shade(q,m*W,f/3)+shade(q,m*W+m,f/3)+shade(q,m*W-m,f/3));
        }
        float k=ao/(aa*aa);
        reduced[y*width+x]={red*k,green*k,blue*k,canvas[q].d};
    }
    // A Gaussian pyramid approximates a tilt-shift lens. Keep a sharp focus band
    // around the target for the characters printed on the glass.
    const int levels=5;
    std::array<std::vector<Pixel>,levels> mip;
    mip[0].swap(reduced);
    int w[levels]={width},h[levels]={height};
    for(int k=1;k<levels;k++){
        w[k]=w[k-1]/2; h[k]=h[k-1]/2;
        mip[k].resize(w[k]*h[k]);
        for(int y=0;y<h[k];y++)for(int x=0;x<w[k];x++){
            Pixel s{};
            for(int j=-1;j<3;j++)for(int i=-1;i<3;i++){
                int a=std::clamp(x*2+i,0,w[k-1]-1),b=std::clamp(y*2+j,0,h[k-1]-1);
                auto p=mip[k-1][b*w[k-1]+a];
                float weight=((i==0||i==1)?3:1)*((j==0||j==1)?3:1)/64.f;
                s.r+=weight*p.r;s.g+=weight*p.g;s.b+=weight*p.b;
            }
            mip[k][y*w[k]+x]=s;
        }
    }
    for(int y=0;y<height;y++)for(int x=0;x<width;x++){
        int i=y*width+x;
        Pixel p=mip[0][i];
        double rad=width*std::min(.012,cam.aperture*std::max(0.,fabs(1-distance3*p.d)-.032));
        if(rad>.45){
            auto sample=[&](int k){
                double a=(x+.5)/(1<<k)-.5,b=(y+.5)/(1<<k)-.5;
                int u=std::clamp(int(a),0,w[k]-2),v=std::clamp(int(b),0,h[k]-2);
                auto c=[&](int idx){auto col=mip[k][idx];return V{col.r,col.g,col.b};};
                int q=v*w[k]+u;
                return mix(mix(c(q),c(q+1),sat(a-u)),mix(c(q+w[k]),c(q+w[k]+1),sat(a-u)),sat(b-v));
            };
            double lod=std::clamp(log2(1+rad*.67)-.38,0.,levels-1.0001);
            int k=int(lod);
            V q=mix(sample(k),sample(k+1),lod-k);
            p={float(q.x),float(q.y),float(q.z),p.d};
        }
        auto channel=[](float v){return uint8_t(std::clamp(v+.5f,0.f,255.f));};
        bytes[3*i]=channel(p.r);bytes[3*i+1]=channel(p.g);bytes[3*i+2]=channel(p.b);
    }
    mip[0].swap(reduced);
}
void render(Camera cam,int width,int height,int aa){
    setView(cam,width*aa,height*aa);
    for(int y=0;y<H;y++)for(int x=0;x<W;x++){
        float k=std::hypot(float(x)/W-.34f,float(y)/H-.32f);
        canvas[y*W+x]={248-42*k,250-29*k,255-15*k,.01f};
    }
    cast();
    for(const Face &f:scene)draw(f);
    finish(width,height,cam,aa);
}
