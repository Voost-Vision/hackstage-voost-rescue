#pragma once
#include "shapes.h"
#include "lights.h"
#include <map>
#include <fstream>
#include <chrono>
float t;
const bool nocturne=std::getenv("VOOST_NOCTURNE")!=nullptr;
struct Camera {
    V E,X,Y,Z,lamp={0,-7,0},light={};
    float lens,focus,iris,night=1,fade=1,alpha=0;
    std::string plate="badge",display="badge",other="badge";
    void aim(V eye,V target,float degrees,float roll,float aperture,float focal=0){
        E=eye;V ray=target-E;Z=ray.unit();
        X=Z.cross({0,1,0}).unit();Y=X.cross(Z);X=X*cosf(roll)+Y*sinf(roll);Y=X.cross(Z);
        lens=1/tanf(degrees*PI/360);iris=aperture;focus=focal>0?focal:ray.len();
    }
    void uniforms(U prog){
        set(prog,"E",E);set(prog,"X",X);set(prog,"Y",Y);set(prog,"Z",Z);
        set(prog,"lens",lens);set(prog,"t",t);
    }
    void caption(const char* name,float in,float out){
        plate=name;alpha=smooth((t-in)*3.2f)*smooth((out-t)*3.2f);
    }
} cam;
void glow(V p,float r,int c,float e){
    V q=frame.point(p);float w=r*frame.a.len();
    geo[GLOW].queue.push_back({{cam.X*w,cam.Y*w,cam.Z,q},rgb(c),e,7,0});
}
void beam(V a,V b,float w,int c,float e){
    V p=frame.point(a),q=frame.point(b),d=q-p;
    V x=d.cross(cam.E-p).unit();
    geo[BEAM].queue.push_back({{x*w,d*.5f,x.cross(d).unit(),(p+q)*.5f},rgb(c),e,6,p.x});
}
void shadow(V p,float w,float h){
    add(SHADOW,at(p)*rx(-PI*.5f)*size({w,h,1}),0,0,5);
}
struct Studio {
    int w,h;
    U sky,scene,focus,finish,color,z,coc,output,sharp,blur,final;
    std::map<std::string,U> maps;
    std::vector<unsigned char> image;
    U get(std::string name){
        if(maps.count(name))return maps[name];
        std::string path="build/"+name+".rgba";
        std::ifstream file(path,std::ios::binary);
        int a=0,b=0;
        file.read((char*)&a,4);file.read((char*)&b,4);
        check(file.good()&&a>0&&b>0,path.c_str());
        std::vector<char> buf(a*b*4);file.read(buf.data(),buf.size());
        check(file.good(),"image data");
        return maps[name]=texture(a,b,0,buf.data());
    }
    Studio(int width): w(width),h(width*9/16),image(w*h*4){
        context(); initGeometry();
        sky=program(quadVS,skyFS);scene=program(sceneVS,sceneFS);
        focus=program(quadVS,focusFS);finish=program(quadVS,finishFS);
        color=texture(w,h,1);z=texture(w,h,2);coc=texture(w,h,1);output=texture(w,h);
        sharp=target(color,z);blur=target(coc);final=target(output);
        glViewport(0,0,w,h);
    }
    void render(){
        U phone=get(cam.display),other=get(cam.other),plate=get(cam.plate),badge=get("badge");
        glBindFramebuffer(FB,sharp);
        glClear(0x4100);
        glUseProgram(sky);cam.uniforms(sky);
        glDrawArrays(4,0,3);
        glEnable(DEPTH);glUseProgram(scene);cam.uniforms(scene);
        set(scene,"alt",nocturne?1.f:0.f);
        set(scene,"lamp",cam.lamp);set(scene,"glint",cam.light);set(scene,"night",cam.night);
        bind(scene,"pane",0,phone);
        for(int i=0;i<=SCREEN;i++)geo[i].draw();
        bind(scene,"pane",0,other);geo[DESK].draw();
        glEnable(BLEND);glDepthMask(0);glBlendFunc(0x302,0x303);geo[SHADOW].draw();
        glBlendFunc(1,1);geo[BEAM].draw();geo[GLOW].draw();
        glDepthMask(1);glDisable(BLEND);glDisable(DEPTH);
        glBindFramebuffer(FB,blur);glUseProgram(focus);
        bind(focus,"img",0,color);glGenerateMipmap(TEX);
        bind(focus,"zbuf",1,z);set(focus,"height",float(h));set(focus,"iris",cam.iris);set(focus,"focus",cam.focus);
        glDrawArrays(4,0,3);
        glBindFramebuffer(FB,final);glUseProgram(finish);
        bind(finish,"img",0,coc);glGenerateMipmap(TEX);
        bind(finish,"plate",1,plate);bind(finish,"badge",2,badge);
        set(finish,"alt",nocturne?1.f:0.f);
        set(finish,"t",t);set(finish,"alpha",cam.alpha);set(finish,"fade",cam.fade);set(finish,"level",log2f(h/1080.f));
        glDrawArrays(4,0,3);
        glReadPixels(0,0,w,h,RGBA,BYTE_,image.data());
        check(glGetError()==0,"render");
        check(fwrite(image.data(),1,image.size(),stdout)==image.size(),"write frame");
    }
};
