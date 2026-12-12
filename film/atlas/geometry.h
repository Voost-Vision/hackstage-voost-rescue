#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <vector>

// The tabletop is the XY plane. Extending the camera does not deform the models.
constexpr double pi = 3.141592653589793, tau = 2*pi;
struct V {
    double x=0, y=0, z=0;
    V operator+(V b) const {return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b) const {return {x-b.x,y-b.y,z-b.z};}
    V operator*(double k) const {return {x*k,y*k,z*k};}
    V operator*(V b) const {return {x*b.x,y*b.y,z*b.z};}
};
constexpr V X{1,0,0}, Y{0,1,0}, Z{0,0,1};
double dot(V a,V b){ return a.x*b.x+a.y*b.y+a.z*b.z; }
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
V unit(V a){return a*(1/std::sqrt(std::max(1e-22,dot(a,a))));}
double sat(double x){return std::clamp(x,0.,1.);}
double linear(double a,double b,double t){return sat((t-a)/(b-a));}
double smooth(double a,double b,double t){double v=linear(a,b,t);return v*v*(3-2*v);}
template<class T> T mix(T a,T b,double t){return a+(b-a)*t;}
V circle(double t){return {cos(t),sin(t),0};}
V rgb(int c){return {double(c>>16&255),double(c>>8&255),double(c&255)};}
struct Transform {
    V pos={},x=X,y=Y,z=Z;
    V turn(V a) const {return x*a.x+y*a.y+z*a.z;}
    V point(V a) const {return pos+turn(a);}
} world;
struct Group {
    Transform saved;
    Group(V p,double angle=0,double tilt=0,double k=1): saved(world){
        V u=circle(angle),v=cross(Z,u);
        world={saved.point(p),saved.turn(u*k),saved.turn((v*cos(tilt)+Z*sin(tilt))*k),
               saved.turn((Z*cos(tilt)-v*sin(tilt))*k)};
    }
    ~Group(){world=saved;}
};
struct Vertex {V p, n, uv={};};
struct Face {Vertex a,b,c; int color;};
std::vector<Face> scene;
Vertex vertex(V p,V n,V uv={}){
    return {world.point(p),world.turn(n),uv};
}
void face(Vertex a,Vertex b,Vertex c,int color){scene.push_back({a,b,c,color});}
void patch(Vertex a,Vertex b,Vertex c,Vertex d,int color){
    face(a,b,c,color);face(c,d,a,color);
}
void tri(V a,V b,V c,int color){
    V n=unit(cross(b-a,c-a));
    face(vertex(a,n),vertex(b,n),vertex(c,n),color);
}
void quad(V a,V b,V c,V d,int color){
    V n=unit(cross(b-a,c-a));
    patch(vertex(a,n),vertex(b,n),vertex(c,n),vertex(d,n),color);
}
void rod(V a,V b,double r,int color,int sides=12){
    V w=unit(b-a),u=unit(cross(w,fabs(w.z)<.92?Z:X)),v=cross(w,u);
    V s=u;
    for(int i=1;i<=sides;i++){
        double t=i*tau/sides;
        V e=u*cos(t)+v*sin(t);
        patch(vertex(a+s*r,s),vertex(b+s*r,s),vertex(b+e*r,e),vertex(a+e*r,e),color);
        face(vertex(a,w),vertex(a+s*r,w),vertex(a+e*r,w),color);
        face(vertex(b,w),vertex(b+s*r,w),vertex(b+e*r,w),color);
        s=e;
    }
}
void ball(V p,V r,int color,int count=12){
    auto ring=[&](int i,int j){
        double t=pi*(double(j)/(count/2)-.5);
        V n=circle(i*tau/count)*cos(t)+Z*sin(t);
        return vertex(p+r*n,unit({n.x/r.x,n.y/r.y,n.z/r.z}));
    };
    for(int i=0;i<count;i++){
        auto a=ring(i,0),b=ring(i+1,0);
        for(int j=1;j<=count/2;j++){
            auto c=ring(i+1,j),d=ring(i,j);
            patch(a,b,c,d,color);a=d;b=c;
        }
    }
}
// Rounded rectangular extrusion. The top can be assigned a print or a display.
void slab(V p,double width,double height,double depth,double rad,double lip,
          int color,int print=0,int steps=6){
    rad=std::min({rad,width*.5,height*.5});
    lip=std::min({rad,depth*.5,lip});
    double w=width*.5-rad,h=height*.5-rad;
    std::array<Vertex,128> prev;
    auto layer=[&](double angle,int side,bool first,bool last){
        double z=(depth*.5-lip)*side+lip*sin(angle);
        Vertex begin{},before{},oldFirst{},oldBefore{};
        auto flat=[&](Vertex a){
            a.n=world.turn(Z*side);
            V q=a.p-world.point(p);
            a.uv={.5+dot(q,world.x)/dot(world.x,world.x)/width,
                  .5-dot(q,world.y)/dot(world.y,world.y)/height,0};
            return a;
        };
        int n=4*(steps+1);
        for(int i=0;i<=n;i++){
            int k=i/(steps+1);
            V u=circle((k+double(i%(steps+1))/steps)*pi/2);
            V c={(k==1||k==2)?-w:w,(k==2||k==3)?-h:h,0};
            Vertex f=vertex(p+c+u*(rad-lip+lip*cos(angle))+Z*z,u*cos(angle)+Z*sin(angle));
            if(i==n) f=begin;
            Vertex old=first?Vertex{}:(i==n?oldFirst:prev[i]);
            if(i==0){begin=f;oldFirst=old;}
            else {
                if(!first) patch(before,f,old,oldBefore,color);
                if(last||first) face(vertex(p+Z*z,Z*side,{.5,.5,0}),flat(before),flat(f),
                                    last&&print?print:color);
            }
            if(i<n)prev[i]=f;
            before=f;oldBefore=old;
        }
    };
    if(lip>0){
        layer(-pi/2,-1,true,false);layer(-pi/4,-1,false,false);
        layer(0,-1,false,false);layer(0,1,false,false);
        layer(pi/4,1,false,false);layer(pi/2,1,false,true);
    }else{
        layer(0,-1,true,false);layer(0,1,false,true);
    }
}
void box(V p,V size,int color,double bevel=0){
    if(bevel>0){slab(p,size.x,size.y,size.z,bevel,bevel*.72,color,0,3);return;}
    V a=X*(size.x*.5),b=Y*(size.y*.5),c=Z*(size.z*.5);
    for(int sign:{-1,1}){
        V d=p+c*sign;
        quad(d-a-b,d+a-b,d+a+b,d-a+b,color);
        d=p+a*sign;
        quad(d-b-c,d+b-c,d+b+c,d-b+c,color);
        d=p+b*sign;
        quad(d-a-c,d+a-c,d+a+c,d-a+c,color);
    }
}
template<class F> void pipe3(F fn,double radius,int color,int sides=8,int steps=48){
    std::array<Vertex,48> prev,now;
    V w=Z;
    for(int i=0;i<=steps;i++){
        double t=double(i)/steps;
        V p=fn(t),dir=unit(fn(t+.0001)-fn(t-.0001));
        if(fabs(dot(dir,w))>.999) w=X;
        V v=unit(cross(dir,w));
        w=cross(v,dir);
        for(int j=0;j<=sides;j++){
            V normal=w*cos(j*tau/sides)+v*sin(j*tau/sides);
            now[j]=vertex(p+normal*radius,normal);
            if(i&&j)patch(prev[j-1],prev[j],now[j],now[j-1],color);
        }
        prev=now;
    }
}
