#pragma once
#include "people.h"
void booth(){
    Scope base(at(station)*ry(-.49f));
    box({0,.19,0},{2.63,.19,1.9},metal);
    box({0,1.97,-1.69},{2.48,1.62,.12},ink);
    box({0,3.8,0},{2.78,.184,1.94},ink);
    box({0,3.68,0},{2.81,.033,1.97},cyan,2.5);
    for(float k:{-1.f,1.f}){
        box({k*2.39f,2,.07},{.126,1.82,1.79},metal);
        box({k*2.39f,2.01,1.89},{.042,1.69,.035},cyan,2.2);
        for(int i=0;i<5;i++){
            box({k*2.54f,1.16f+.33f*i,-.37},{.03,.099,1.09},ink);
            box({k*2.55f,1.16f+.33f*i,-.61},{.03,.022,.78},blue,1.6f);
        }
    }
    box({0,.88,.92},{2.27,.53,.58},ink);
    box({0,1.44,.92},{2.27,.04,.58},metal);
    box({0,1.32,1.53},{2.27,.035,.02},cyan,1.82);
    box({0,1.93,.75},{1.19,.46,.042},metal);
    box({0,1.93,.69},{1.12,.41,.018},cyan,1.13);
    hero({0,.4,-.17},3,0);
    rod({0,3.87,0},{0,5.48,0},.072,metal);
    dot({0,5.21,0},.208,cyan,4);glow({0,5.21,0},1.3,cyan,1.95);
    for(float side:{-1.f,1.f})for(float r:{.494f,.81f})
        arc({0,5.21,0},r,.058,cyan,2.17,side*PI*.5f+.78f,side*PI*.5f+2.36f,20);
}
void ripple(V p,float ft,float spread,int c){
    float u=sat(ft);
    if(u<=0||u>=1)return;
    Scope ripple(at(p)*rx(-PI*.5));
    arc({},spread*(.17+.83*u),.031,c,3.74*(1-u)+.16,0,TAU,55);
}
void link(V a,V b,float u,float rise,int c){
    if(u<0)return;
    auto curve=[&](float v){return lerp(a,b,v)+V{0,rise*4*v*(1-v),0};};
    float tail=sat(u);
    for(int j=0;j<90;j++){
        float f=j/90.f;
        if(f>=tail)break;
        float intensity=expf(-5.f*(u-f));
        V p=curve(f),q=curve(std::min((j+1)/90.f,tail));
        rod(p,q,.024f+.068f*intensity,c,1.96f+3*intensity);
        glow(p,.46f+.34f*intensity,c,.09f+.29f*intensity);
    }
    if(u>1)return;
    V pos=curve(tail);
    dot(pos,.177,cream,6);glow(pos,.84,c,2.9);
    for(int j=1;j<=38;j++){
        float v=u-noise(j*31)*.193f;
        if(v<0)continue;
        float q=TAU*(j*.16f+u*3.1f),r=.037f+.242f*noise(j*5);
        V p=curve(v)+V{0,r*cosf(q),r*sinf(q)};
        dot(p,.016f+.023f*noise(j*14),j%3?cream:c,3.8);
    }
    cam.lamp=pos;cam.light=rgb(c)*13;
}
void relayShot(){
    V start=A+V{-.17,1.53,.45},mid=R+V{-.17,1.53,.45},end=station+V{0,5.21,0};
    float x=(t-18)/6;
    float ease=smooth(x);
    V focus=lerp({-3.9f,2.48f,5.5f},{10.81,3.31,2.89},ease);
    float boom=sinf(PI*x);
    V pos=focus+V{-1.67f-2.f*ease,2.21f+5.25f*boom,6.12f+4.18f*boom+2.47f*ease};
    cam.aim(pos,focus,48-6*ease,.043f-.09f*ease,.083);
    if(nocturne){
        // A top shot moves from the participant, through the relay and into the booth.
        float v=smooth((x-.08f)/.82f);
        V overhead=lerp({-4.9f,10.36f,9.78f},{11.84f,12.3f,7.1f},v);
        overhead.y+=5.84f*boom;
        V aim=lerp({-2.6f,1.19f,5.67f},{10.81f,2.98f,1.96f},v);
        cam.aim(overhead,aim,49.f-5.f*v,.105f-.19f*ease,.043f);
    }
    cam.night=.24;
    hero(A,0,-.17f);hero(R,1,.29f);
    booth();
    link(start,mid,(t-18)*.5f,2.35,amber);
    link(mid,end,(t-20)/3,2.77,cyan);
    for(int i=0;i<3;i++){
        float lag=i*.49f;
        ripple(A+V{0,.032,0},(t-17.8f-lag)*.58f,2.2,amber);
        ripple(R+V{0,.032,0},(t-19.96f-lag)*.59f,2.48,cyan);
        ripple(end,(t-22.97f-lag)*.92f,2.04,cyan);
    }
    for(int i=0;i<2;i++){
        V p=i?mid:start;
        int c=i?cyan:amber;
        if(i&&t<20)continue;
        glow(p,1.21,c,1.4);
        dot(p,.113,c,4);
        beam(p,p+V{0,5.22,0},.51,c,.48);
    }
    if(t>=23){cam.lamp=end;cam.light=V{.1,2.3,2.6}*(1+4*expf(-sq((t-23.06f)*5)));}
}
