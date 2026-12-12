#pragma once
#include "people.h"
// Overshoulder camera and a second insert along the touch screen normal.
void dispatch(){
    bool front=t<25.5f,action=t>=32;
    float u=front?(t-24)/1.5f:action?(t-32)/3:(t-25.5f)/2.5f;
    V o={0,1.58,5.6};
    V eye=front?V{-1.98f+u*.36f,.25f,.155f}:action?V{-.19f+.27f*u,.08f-.12f*u,2.24f-.18f*u}:
                      V{1.18f-.55f*u,.28f-.21f*u,2.41f-.32f*u};
    V focus=front?V{.05f,.091f,1.004f}:action?V{-.028f,.097f,0}:V{-.18f+.13f*u,.104f,0};
    cam.aim(o+eye,o+focus,front?33:action?37:38,.025f-.039f*u,front?.044f:.025f,front?(eye-V{-.27,.16,1.04}).len():0);
    cam.night=.24;cam.lamp=o+V{0,.16,.35};cam.light={.36,.84,1.31};
    cam.other=action&&t>=34?"assigned":"desk";
    Scope place(at(o));
    // Rear and side wall light strips, roof, desk and a physical monitor.
    box({0,-.619,.24},{2.35,.052,.74},0x192139);
    box({0,-.563,.24},{2.35,.006,.74},0x252745);
    box({0,.077,3.41},{2.89,1.98,.038},0x11182a);
    box({0,1.43,.68},{2.28,.071,1.85},ink);
    box({0,.97,3.332},{2.17,.019,.023},cyan,2.9);
    for(float side:{-1.f,1.f}){
        box({side*1.67f,.12,3.35},{.036,1.35,.032},blue,1.9);
        box({side*2.15f,-.03,.47},{.095,1.57,1.83},metal);
        box({side*1.995f,.36,-.59},{.03,1.04,.02},cyan,1.66);
        box({side*1.12f,-.25,-.13},{.143,.297,.175},ink);
        for(int i=0;i<2;i++){
            V pos={side*1.12f,-.105f-.26f*i,.069};
            rod(pos,pos+V{0,0,.014},.108,metal);
            rod(pos,pos+V{0,0,.023},.078,ink);
            dot(pos+V{0,0,.024},.024,blue,.58);
        }
    }
    V centre={0,.092,0};
    box({0,-.541,0},{.346,.017,.145},ink);
    box({0,-.388,0},{.099,.213,.041},metal);
    box(centre,{.848,.548,.052},ink);
    box(centre+V{0,0,.052},{.827,.519,.004},metal);
    dot({.752,-.443,.055},.006,cyan,2.5);
    add(DESK,at(centre+V{0,0,.057})*size({.808,.505,1}),0,0,4);
    box({.0,-.527,.516},{.531,.025,.201},ink);
    for(int j=0;j<5;j++)for(int i=-7;i<=7;i++){
        V q={i*.068f,-.493f,.378f+.069f*j};
        box(q,{.029,.012,.028},i==-7&&j==0?coral:metal);
        box(q+V{0,.013,0},{.012,.002,.003},cyan,.59);
    }
    rod({-1.09,-.553,.38},{-1.09,-.245,.38},.129,0x353566);
    rod({-1.09,-.244,.38},{-1.09,-.226,.38},.142,ink);
    rod({-1.09,-.393,.38},{-1.09,-.369,.38},.131,cyan,1.5);
    if(!action)hero({front?-.34f:-.515f,-1.58f,1.28f},3,3.44f-.085f*sinf(t*1.37f));
    if(action&&t>=32.48&&t<34.78){
        // Button centre on the 1440 × 900 artwork is (380,720).
        V key={.808f*(380/720.f-1),.092f+.505f*(1-720/450.f),.057f};
        float move=smooth((t-32.48f)/1.45f)*(1-smooth((t-34.036f)/.72f));
        V tip=key+lerp({.414f,-.846f,.477f},{.021f,-.011f,.034f},move);
        tip.z+=.039f*(1-expf(-sq((t-34.f)*17)));
        V next=tip+V{.09,-.116,.122},wrist=next+V{.14,-.146,.11};
        capsule(tip,next,.041,0xe29b77,true);
        egg(tip+V{.009,-.005,.038},{.026,.036,.009},0xf3b599,0,rz(.64));
        capsule(next,wrist,.055,0xe29b77,true);
        egg(wrist,{.151,.155,.091},0xe29b77,0,rz(.57));
        capsule(wrist+V{.088,-.106,.02},wrist+V{.468,-.475,.06},.135,0x254872,true);
        for(int i=0;i<3;i++){
            V knuckle=next+V{.117f+.049f*i,-.023f-.029f*i,.054};
            capsule(knuckle,knuckle+V{.034f,-.132f,0},.041,0xe29b77,true);
        }
    }
    if(front)cam.caption("operator",23.89,25.61);
}
