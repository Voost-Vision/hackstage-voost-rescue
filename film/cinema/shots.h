#pragma once
#include "signal.h"
#include "desk.h"
#include "people.h"
void portrait(bool relay){
    V base=relay?R:A;
    float u=relay?(t-14)*.5f:(t-6)/2.25f;
    float theta=relay?.34f:-.13f;
    float lift=smooth(1.63f*u);
    float h=1.58f;
    V pos=base+V{0,h,0};
    float azimuth=nocturne?.39f-.63f*u:-.8f+.38f*u;
    V eye=pos+ry(theta+azimuth).dir({.0f,.17f-.134f*u,2.26f-.39f*u});
    V right=(pos-eye).cross({0,1,0}).unit();
    cam.aim(eye,pos-right*(.66f-.12f*u),40-3*u,.022f-.037f*u,.038,(pos-eye).len()-.105f);
    cam.night=.44;cam.lamp=base+V{-.29f,1.50f,.53f};
    cam.light=relay?V{.18,1.02,1.65}:V{1.33,.36,.15};
    hero(base,relay,theta,lift);
    cam.caption(relay?"stranger":"offline",relay?14.0f:6.0f,relay?16.1f:8.33f);
}
void closeup(){
    bool dual=t>=35, relay=t>=14&&t<18,received=t>=28&&t<32;
    float u=dual?(t-35)/5:relay?(t-16)*.5f:received?(t-28)*.25f:(t-8.25f)/5.75f;
    V origin={0,2.66,6.8};
    float a=dual?.023f*sinf(t):.12f-.24f*u;
    if(nocturne&&!dual)a=-a;
    float range=dual?.952f+.03f*u:relay?.937f-.061f*u:.963f-.111f*u;
    V eye=origin+V{range*sinf(a),.035f-.065f*u,range*cosf(a)};
    V target=origin+V{dual?0.f:(received?1.f:-1.f)*(.189f-.022f*u),.003,0};
    cam.aim(eye,target,dual?32.f:30.f,dual?0:.023f*sinf(.66f*t),.023f,(origin-eye).dot((target-eye).unit())-.016f);
    cam.night=.53f;
    cam.display=relay?"relay":dual?(t<36?"received":"taken"):received?"received":t<10?"start":"wait";
    cam.other=dual?"second":"badge";
    for(int k=0;k<=(int)dual;k++){
        float angle=t*1.86f+2.84f*k;
        V offset={dual?(k?.301f:-.301f):0.f,.004f*sinf(angle),.003f*cosf(angle)};
        float spin=dual?(k?-.065f:.052f):-.08f+.16f*u;
        float nod=(!dual&&!relay&&!received)?.05f*expf(-sq((t-10)*8)):0;
        Scope hold(at(origin+offset)*ry(spin)*rx(-.063f+.046f*sinf(angle)+nod)*rz((k?-.047f:.051f)+.017f*cosf(angle))*zoom(.1));
        hand(k?2:relay?1:0,t>9.37f&&t<10.65f);
    }
    cam.lamp=origin+V{0,0,.137};cam.light={.048,.136,.244};
    if(dual){
        cam.caption("both",36.03,39.98);
        float pulse=expf(-sq((t-36.15f)*4));
        glow(origin+V{-.301,0,-.013},.434,cyan,2*pulse);
    }else if(relay)cam.caption("near",16,18.1);
    else if(received)cam.caption("receipt",28,32);
    else if(t<10)cam.caption("send",8.25f,10);
    else cam.caption("pending",10.22f,14);
}
void shoot(){
    cam={};
    if(t<6||t>=40){
        cam.night=.69f;
        float u=t>=40?1-.96f*(t-40)*.25f:sat(t/6);
        cam.aim(lerp({-8,10,19},{3,2.93,6},u),lerp({0,3,-8},{0,4.0,-13},u),44-u*6,.045-.085*u,.10f);
        if(nocturne){
            cam.night=.48f;
            float drift=smooth(u);
            V eye=lerp({13.8,7.43,14.7},{-2.8,3.04,3.72},drift);
            V aim=lerp({-8.67,4.2,-6.8},{-.9,4.6,-14},drift);
            cam.aim(eye,aim,39.8f-5.8f*u,-.065f+.12f*u,.135f);
        }
        if(t<6)cam.caption(nocturne?"question":"intro",.33,4.63);
        else {cam.caption("outro",40.1,43.98);cam.fade=smooth((44-t)*2.6);}
    }else if(t<8.25)portrait(false);
    else if(t>=14&&t<16)portrait(true);
    else if(t>=18&&t<24)relayShot();
    else if((t>=24&&t<28)||(t>=32&&t<35))dispatch();
    else closeup();
    fair();
    if(!((t>=24&&t<28)||(t>=32&&t<35))){crowd();sparks();}
}
