#pragma once
#include "gpu.h"
constexpr float PI=3.14159265f, TAU=2*PI;
float sat(float v){return std::clamp(v,0.f,1.f);}
float smooth(float v){v=sat(v);return v*v*(3-2*v);}
float mix(float a,float b,float v){return a+(b-a)*v;}
float sq(float a){return a*a;}
float noise(int i){
    U a=U(i)*2654435761u;
    a=(a^(a>>16))*2246822519u; a=(a^(a>>13))*3266489917u;
    return (a^(a>>16))*(1.f/4294967296.f);
}
struct V {
    float x=0,y=0,z=0;
    V operator*(float v) const {return {x*v,y*v,z*v};}
    V operator+(V v) const {return {x+v.x,y+v.y,z+v.z};}
    V operator-(V v) const {return {x-v.x,y-v.y,z-v.z};}
    float len() const {return sqrtf(x*x+y*y+z*z);}
    V unit() const {return *this*(1/std::max(.00001f,len()));}
    V cross(V b) const {return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
    float dot(V b) const {return x*b.x+y*b.y+z*b.z;}
};
V lerp(V a,V b,float u){return a+(b-a)*u;}
V rgb(int c){return V{float(c>>16),float((c>>8)&255),float(c&255)}*(1/255.f);}
void set(U p,const char *k,V a){glUniform3f(glGetUniformLocation(p,k),a.x,a.y,a.z);}
struct Basis {
    V a={1,0,0},b={0,1,0},c={0,0,1},o={};
    V dir(V v) const {return a*v.x+b*v.y+c*v.z;}
    V point(V v) const {return o+dir(v);}
    Basis operator*(const Basis& m) const {return {dir(m.a),dir(m.b),dir(m.c),point(m.o)};}
};
Basis at(V v){Basis f;f.o=v;return f;}
Basis size(V v){return {{v.x,0,0},{0,v.y,0},{0,0,v.z}};}
Basis zoom(float k){return size({k,k,k});}
Basis rx(float r){float s=sinf(r),c=cosf(r);return {{1,0,0},{0,c,s},{0,-s,c}};}
Basis ry(float r){float s=sinf(r),c=cosf(r);return {{c,0,-s},{0,1,0},{s,0,c}};}
Basis rz(float r){float s=sinf(r),c=cosf(r);return {{c,s,0},{-s,c,0},{0,0,1}};}
Basis along(V v){
    V b=v.unit(),a=b.cross(fabsf(b.z)>.98f?V{1,0,0}:V{0,0,1}).unit();
    return {a,b,a.cross(b)};
}
struct Vertex {V pos,n;float u,v;};
struct Model {Basis m;V col;float emit,fx,phase;};
struct Mesh {
    U vao,vbo,items;
    std::vector<Vertex> vv;
    std::vector<Model> queue;
    void tri(Vertex a,Vertex b,Vertex c){vv.insert(vv.end(),{a,b,c});}
    void quad(Vertex a,Vertex b,Vertex c,Vertex d){tri(a,b,c);tri(a,c,d);}
    void upload(){
        glGenVertexArrays(1,&vao);glBindVertexArray(vao);
        glGenBuffers(1,&vbo);glBindBuffer(ARRAY,vbo);
        glBufferData(ARRAY,vv.size()*sizeof(Vertex),vv.data(),0x88E4);
        glGenBuffers(1,&items);
        for(int i=0;i<9;i++){
            if(i==3)glBindBuffer(ARRAY,items);
            glEnableVertexAttribArray(i);
            glVertexAttribPointer(i,(i==2||i==8)?2:(i==7?4:3),0x1406,0,i<3?sizeof(Vertex):sizeof(Model),
                                  reinterpret_cast<void*>(sizeof(float)*(i==8?16:i<3?3*i:3*(i-3))));
            glVertexAttribDivisor(i,i>=3);
        }
    }
    void draw(){
        if(queue.empty())return;
        glBindVertexArray(vao);glBindBuffer(ARRAY,items);
        glBufferData(ARRAY,queue.size()*sizeof(Model),queue.data(),0x88E0);
        glDrawArraysInstanced(4,0,vv.size(),queue.size());
        queue.clear();
    }
    void face(Basis f={}){
        V n=f.c;
        quad({f.point({-1,-1,0}),n,0,1},{f.point({1,-1,0}),n,1,1},
             {f.point({1,1,0}),n,1,0},{f.point({-1,1,0}),n,0,0});
    }
    void lathe(int n,int layers=0){
        auto ring=[&](int i,int j){
            float a=TAU*i/n,v=float(j)/std::max(layers,1),p=PI*(v-.5f);
            V norm{cosf(a),0,sinf(a)},pt=norm+V{0,v*2-1,0};
            if(layers) pt=norm=norm*cosf(p)+V{0,sinf(p),0};
            return Vertex{pt,norm,float(i)/n,1-v};
        };
        for(int i=0;i<n;i++){
            for(int j=0;j<std::max(1,layers);j++)quad(ring(i,j),ring(i+1,j),ring(i+1,j+1),ring(i,j+1));
            if(!layers) for(int j:{0,1}){
                V up{0,2.f*j-1,0};
                tri({up,up,0,0},{ring(i,j).pos,up,0,0},{ring(i+1,j).pos,up,0,0});
            }
        }
    }
    // Rounded phone chassis. Both rims have a small elliptical chamfer.
    void phone(){
        auto point=[](int i,int edge){
            int k=(i/11)%4;float a=PI*.5f*(k+(i%11)*.1f),p=PI*.5f*(edge-1.5f);
            float sn=edge==0?-1:edge==3?1:sinf(p*.7f);
            V d{cosf(a),sinf(a),0},n=(d*(edge==0||edge==3?.12f:1.f)+V{0,0,sn}).unit();
            V pt=V{k==0||k==3?.81f:-.81f,k<2?.905f:-.905f,edge==0?-1.f:edge==1?-.7f:edge==2?.7f:1.f}
                +size({1,.5,1}).dir(d*((edge==0||edge==3)?.16f:.19f));
            return Vertex{pt,n,0,0};
        };
        for(int i=0;i<44;i++){
            for(int j=0;j<3;j++)quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1));
            for(int j:{0,3}){
                V n{0,0,j?1.f:-1.f};
                tri({n,n,0,0},{point(i,j).pos,n,0,0},{point(i+1,j).pos,n,0,0});
            }
        }
    }
};
enum Form {BOX,BALL,BEAD,CYL,CASE,FLAT,SCREEN,DESK,SHADOW,BEAM,GLOW,COUNT};
Mesh geo[COUNT];
void initGeometry(){
    for(int i=0;i<6;i++)geo[BOX].face((i<4?ry(i*PI*.5f):rx(i==4?PI*.5f:-PI*.5f))*at({0,0,1}));
    geo[BALL].lathe(24,16);geo[BEAD].lathe(9,6);geo[CYL].lathe(16);geo[CASE].phone();
    for(int i=FLAT;i<COUNT;i++)geo[i].face();
    for(auto& g:geo)g.upload();
}
Basis frame;
struct Scope {
    Basis parent;
    Scope(Basis m): parent(frame){frame=frame*m;}
    ~Scope(){frame=parent;}
};
void add(Form shape,Basis m,int c,float emit=0,float fx=0,float arg=0){
    geo[shape].queue.push_back({frame*m,rgb(c),emit,fx,arg});
}
void box(V p,V r,int c,float e=0,Basis rot={}){add(BOX,at(p)*rot*size(r),c,e);}
void egg(V p,V r,int c,float e=0,Basis rot={},bool high=true){add(high?BALL:BEAD,at(p)*rot*size(r),c,e);}
void dot(V p,float r,int c,float e=0){egg(p,{r,r,r},c,e,{},false);}
void rod(V a,V b,float r,int c,float e=0){
    V d=b-a; add(CYL,at((a+b)*.5)*along(d)*size({r,d.len()*.5f,r}),c,e);
}
void arc(V p,float r,float w,int c,float e,float from=0,float to=TAU,int n=64){
    auto pt=[&](float a){return p+V{r*cosf(a),r*sinf(a),0};};
    for(int i=0;i<n;i++)rod(pt(mix(from,to,float(i)/n)),pt(mix(from,to,float(i+1)/n)),w,c,e);
}
