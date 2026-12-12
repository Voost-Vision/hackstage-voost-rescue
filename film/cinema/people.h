#pragma once
#include "festival.h"
constexpr V A={-5.0,0,6},R={2.25,0,4.7},B={-7,0,7.6},station={13,0,1.3};
constexpr int coral=0xf04328, teal=0x0c8e89,black=0x190f21, skin=0xc37758;
int coats[]={0x684387,0x214771,0x347384,0xe68831,0xc43259,0x43263d,0x727581,0x25183c,0x3f57b9};
int hairs[]={0x161225,0x492533,0x1e1b31,0xac5447,0x281a21};
int skins[]={0xaa5840,0xd78d5d,0x814537,0xc87b5c,0x693738};
void capsule(V from,V to,float r,int c,bool close=false){
    V d=to-from;
    if(close){
        rod(from,to,r,c);
        egg(from,{r,r,r},c);egg(to,{r,r,r},c);
    }else{
        egg((from+to)*.5,{r,d.len()*.5f+.052f,r},c,0,along(d),false);
    }
}
void dancer(V p,int i,bool dj=false){
    float distance=(cam.E-p).len();
    if(distance<.5f||cam.Z.dot(p-cam.E)<-.5)return;
    float phase=TAU*noise(i*50),a=PI*t*(i%4?2:4)+phase;
    float hop=.075*sinf(a)+.045f;
    float move=.088*sinf(a*.5f);
    Scope local(at(p)*ry((dj?0:PI)+.37f*sinf(phase)+move)*zoom(.87f+.22f*noise(i*11)));
    if(!dj)shadow({0,.008,0},.65,.43);
    int coat=coats[i%9],face=skins[(i/5)%5],hair=hairs[(i/7)%5];
    V h={move,1.58f+hop,0};
    for(float k:{-1.f,1.f}){
        V foot={k*.16f,.09f,.07f*k};
        capsule(foot,{.1f*k+move*.3f,.93f+hop,0},.102,ink);
        egg(foot,{.111,.09,.19},i%3?ink:0xb9a699,0,{},false);
    }
    egg({move*.65f,1.066f+hop,0},{.273,.404,.195},coat,0,rz(-move),false);
    egg(h,{.21,.244,.21},face,0,{},false);
    egg(h+V{0,.064,-.048},{.229f,.237f,.237f},hair,0,{},false);
    if(i%4==0)dot(h+V{-.05f,.24f,-.11f},.116,hair);
    if(i%5==1)egg(h+V{0,-.08,-.13},{.26,.355,.18},hair,0,{},false);
    if(i%6==0||dj){
        rod(h+V{-.245,0,0},h+V{.245,0,0},.118,ink);
        for(float k:{-1.f,1.f})dot(h+V{k*.246f,0,0},.071,cyan,2.1);
    }
    for(float side:{-1.f,1.f}){
        bool up=dj?side>0:(i%4==0||noise(i*7+(side>0))>.67);
        V shoulder={side*.214f+move,1.279f+hop,0};
        V elbow=shoulder+V{side*(up?.21f:.128f),up?.19f:-.243f,.038f};
        V end=elbow+V{up?.169f*sinf(a*.5f):.023f,up?.312f+.04f*sinf(a):-.199f,.107f};
        capsule(shoulder,elbow,.102,coat);capsule(elbow,end,.074,face);
        dot(end,.071,face);
        if(up||i%4==0)dot(lerp(elbow,end,.71f),.081,i%3==0?cyan:amber,1.95);
        if(up&&side>0&&i%3==0){
            box(end+V{0,.128,0},{.073,.142,.019},ink,0,rz(move));
            box(end+V{0,.136,-.022},{.058,.114,.005},0x9fe0ff,1.8,rz(move));
        }
    }
}
void crowd(){
    dancer({0,1.56,-16.24},67,true);
    for(int j=0;j<21;j++)for(int k=0;k<26;k++){
        int i=j*26+k+1;
        V p={k*.916f-11.6f+noise(i*41)*.46f,0,-12.9f+j*.97f+noise(i*9)*.58f};
        if((p-station).len()<2.74||(p-A).len()<1.56||(p-R).len()<1.41||(p-B).len()<.99||noise(i*13)<.128)continue;
        if(t>=6&&t<18&&((p-A).len()<3.35||(p-R).len()<3.18))continue;
        dancer(p,i);
    }
}
void handset(int cover,bool second=false,bool back=false){
    add(CASE,size({1,1.97,.115}),cover,0,8);
    add(CASE,at({0,0,.052})*size({.98,1.935,.092}),0x080a13,0,8);
    if(!back)add(second?DESK:SCREEN,at({0,0,.148})*size({.922,1.844,1}),0,0,3);
    box({1,.42,0},{.023,.22,.038},0x9ca6c8);
    for(float y:{.2f,.65f})box({-1,y,0},{.023,.162,.042},0x9ca6c8);
    for(float x:{-.72f,-.35f}){
        rod({x,1.44,-.11},{x,1.44,-.182},.157,ink);
        rod({x,1.44,-.18},{x,1.44,-.192},.089,0x263953);
        dot({x-.025f,1.478f,-.19f},.018,cream,1);
    }
}
void hero(V p,int who,float turn,float rise=1){
    bool relay=who==1, op=who==3;
    int hair=relay?0x241322:op?0x522837:0x20172e;
    int face=relay?0x95482e:op?0xe59a75:skin;
    int jacket=relay?teal:op?0x274370:who==2?0x5040b0:coral;
    int trim=relay?cyan:op?blue:amber;
    float shift=.015f*sinf(t*3+who);
    Scope local(at(p)*ry(turn));
    shadow({0,.01,0},.62,.49);
    for(float k:{-1.f,1.f}){
        capsule({k*.13f,.19f,.065f*k},{k*.12f,.88f+shift,0},.119,0x171626,true);
        egg({.134f*k,.098f,.09f+.07f*k},{.133,.096,.212},ink);
    }
    Scope bob(at({0,shift,0}));
    // Sculpted collar, zipper and a lanyard on the operator.
    egg({0,1.075,0},{.316,.432,.233},jacket);
    egg({0,1.17,.202},{.149,.299,.051},ink);
    rod({0,1.28,0},{0,1.61,0},.116,face);
    egg({0,1.4,-.085},{.32,.154,.24},jacket);
    for(float k:{-1.f,1.f}){
        capsule({k*.22f,1.377f,.071f},{k*.09f,1.10f,.207f},.048,jacket,true);
        rod({k*.154f,1.29f,.19f},{k*.088f,1.053f,.249f},.009,trim);
    }
    if(op)box({0,1.082,.253},{.072,.081,.013},cream);
    {
        float look=op?-.04f:.04f+rise*.28f;
        Scope head(at({0,1.718,0})*ry(op?0:-.29f+.064f*sinf(t*1.6f))*rx(look));
        egg({0,0,.015},{.292,.32,.282},face);
        egg({0,.082,-.071},{.315,.331,.31},hair);
        if(relay||op){
            for(int j=0;j<12;j++){
                float a=j*TAU/12;
                egg({.234f*sinf(a),.219f+.034f*sinf(3*a),.201f*cosf(a)-.017f},
                    {.107f,.118f,.116f},hair);
            }
            egg({0,.29,-.019},{.234,.154,.242},hair);
        }else{
            egg({0,.358,-.233},{.2,.212,.208},hair);
            egg({0,.311,-.163},{.167,.106,.176},coral);
            egg({-.143,.216,.147},{.181,.104,.129},hair,0,rz(.51f));
            egg({.136,.193,.157},{.203,.102,.127},hair,0,rz(-.58f));
            for(float k:{-1.f,1.f})egg({.251f*k,.078,.099},{.056,.157,.088},hair);
        }
        for(float k:{-1.f,1.f}){
            egg({.275f*k,-.045,0},{.064,.092,.057},face);
            float blink=1-.91f*powf(std::max(0.f,cosf(t*2.35f+.48f)),160);
            egg({.112f*k-.01f,-.035f,.267f},{.025f,.045f*blink,.019f},black);
            if(blink>.5f)dot({.112f*k-.015f,-.02f,.284f},.007,cream,1);
            capsule({.075f*k,.065f+.032f*rise,.282f},{.165f*k,.059f,.238f},.013,hair,true);
            if(!relay)dot({k*.284f,-.121f,.01f},.026,cream,1.4);
            rod({k*.281f,0,0},{k*.367f,0,0},.137,ink);
            rod({k*.36f,0,0},{k*.382f,0,0},.108,jacket);
            rod({k*.38f,0,0},{k*.389f,0,0},.069,trim,1.9);
            rod({k*.387f,0,0},{k*.39f,0,0},.048,ink);
        }
        arc({0,.018,-.015},.353,.031,ink,0,0,PI,32);
        egg({0,-.074,.278},{.036,.033,.036},face);
        capsule({-.035,-.158,.26},{.035,-.158,.26},.009,0x622930,true);
        if(op){rod({-.35,0,.02},{-.24,-.151,.262},.011,ink);dot({-.24,-.151,.262},.024,metal);}
    }
    V mobile={-.16f,1.065f+.289f*rise,.513f};
    for(float k:{-1.f,1.f}){
        V shoulder={k*.269f,1.316,0};
        V elbow={k*.359f,1.05f,.179f};
        V hand=op?V{k*.29f,.98f,.504f}:k<0?mobile+V{-.066f,-.064f,-.02f}:
                    mobile+V{.103f,-.059f,-.06f};
        capsule(shoulder,elbow,.116,jacket,true);
        capsule(elbow,lerp(elbow,hand,.74),.101,jacket,true);
        rod(lerp(elbow,hand,.69),lerp(elbow,hand,.82),.104,trim,1.36);
        egg(hand,{.082,.085,.064},face);
    }
    if(!op){
        Scope phone(at(mobile)*ry(PI-.28f)*rx(-.35f)*zoom(.103));
        handset(relay?teal:coral,false,true);
    }
}
void hand(int index,bool finger=false){
    int coat=index==0?coral:index==1?teal:0x5148c2;
    int flesh=index==0?skin:index==1?0x945535:0xefa671;
    int cuff=index==0?amber:index==1?cyan:violet;
    // Dimensions in half-widths of the phone.
    egg({-.13,-1.06,-.45},{1.21,1.32,.41},flesh,0,rz(.21));
    capsule({-1.42,-3.65,-.65},{-.6,-1.76,-.71},.609,flesh,true);
    capsule({-1.86,-4.76,-.64},{-1.14,-2.98,-.69},.77,coat,true);
    rod({-1.03,-2.79,-.68},{-.97,-2.645,-.68},.71,cuff,1.55);
    for(int j=0;j<4;j++){
        float y=.103f-j*.391f;
        V a={.72f-j*.037f,y-.21f,-.514f},b={1.021f+.077f*sinf(j*1.29f),y,-.16f};
        capsule(a,b,.197,flesh,true);
        capsule(b,{.994f+.056f*sinf(j),y-.003f,.075f},.166f,flesh,true);
    }
    capsule({-1.039,-1.347,-.135},{-1.153,-.75,.143},.239,flesh,true);
    capsule({-1.153,-.75,.143},{-.997,-.258,.224},.198,flesh,true);
    egg({-1.02,-.35,.392},{.116,.165,.05},index==1?0xbc7c65:0xe49981,0,rz(-.272));
    handset(coat,index==2);
    if(finger){
        float tap=smooth((t-9.47f)/.51f)*(1-smooth((t-10.025f)/.49f));
        V tip=lerp({2.27,-1.88,.97},{.035,-.61,.327},tap);
        V joint=tip+V{.621,-.398,.38};
        capsule(tip,joint,.175,flesh,true);
        capsule(joint,joint+V{.64,-.6,.176},.21,flesh,true);
        egg(joint+V{.983,-1.08,.136},{.81,.94,.46},flesh,0,rz(.64));
        egg(tip+V{.04,-.01,.161},{.14,.097,.03},0xefaf99,0,rz(-.61));
    }
}
