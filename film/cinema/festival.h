#pragma once
#include "camera.h"
constexpr int ink=0x12132b,metal=0x30344a,amber=0xff9951,cream=0xffdfac,
              red=0xff463d,pink=0xff2866,cyan=0x1afcdf,blue=0x348bff,violet=0x8242ff;
float kick(){return expf(-8.f*fmodf(t,.5f));}
void stage(){
    Scope here(at({0,0,-17}));
    float pulse=kick();
    box({0,.74,0},{12,.75,3},ink);
    box({0,1.52,0},{12,.06,3.05},metal);
    for(int i=0;i<3;i++)box({0,.42f+.49f*i,3.04},{11.9,.026,.03},i?red:cyan,2.f);
    box({0,2.1,1.44},{3.2,.64,.62},ink);
    for(int j=-20;j<=20;j++){
        float h=.16+.16*sinf(t*5+.59*j)+.10*pulse;
        box({.15f*j,1.74f+h,2.08},{.045,h,.03},j%3?amber:red,2);
    }
    // A rotating crown with a cut-through solar disc.
    add(FLAT,at({0,6.45,-1.62})*size({3.66,3.66,1}),cream,0,2);
    arc({0,6.45,-1.68},4.06,.044,amber,3);
    arc({0,6.45,-1.71},4.28,.092,ink,0);
    for(int i=0;i<60;i++){
        float a=TAU*i/60+.065*t;
        V p={cosf(a),sinf(a),0};
        V h={0,6.45,-1.83};
        rod(h+p*4.43,h+p*(i%5==0?5.18:4.7),.033,i%5==0?cream:red,2.5);
    }
    for(float side:{-1.f,1.f}){
        // Lattice masts anchor the strands of bulbs on either side.
        for(float offset:{-.22f,.22f})
            rod({8*side+offset,1.45f,2.9},{8*side+offset,10.36f,2.9},.046,metal);
        for(int j=0;j<20;j++){
            float y=1.51f+.444f*j,dx=j%2?.22f:-.22f;
            rod({8*side-dx,y,2.9},{8*side+dx,y+.444f,2.9},.026,metal);
        }
        rod({8*side-.22f,10.36f,2.9},{8*side+.22f,10.36f,2.9},.062,metal);
        for(int n=0;n<7;n++){
            float a=side*(-.19f-.093f*n);
            float h=4.4-.37*n+sin(t*2+.6*n)*.36;
            Scope fin(at({side*(3.52f+n*1.1f),1.61f,-.5f+.07f*n})*rz(a));
            box({0,h,0},{.43,h,.5},ink);
            box({-.39f*side,h,.54},{.05,h,.02},n%2?pink:cyan,2.1);
            for(int j=0;j<int(h*5);j++){
                float s=.45f+.55f*sinf(n*.84f-j*.25f+t*4);
                box({0,.4f*j+.1f,.56f},{.285,.12,.02},n<3?red:n<5?violet:blue,.16f+2.6f*s*s);
            }
        }
        for(int n=0;n<2;n++){
            float x=side*(8.4f+1.54f*n);
            for(int j=0;j<5-n;j++){
                box({x,2.18f+j*1.24f,1.85},{.76,.605,.83},ink);
                rod({x,2.18f+j*1.24f,2.68},{x,2.18f+j*1.24f,2.82},.46,metal);
                rod({x,2.18f+j*1.24f,2.81},{x,2.18f+j*1.24f,2.86},.36,ink);
            }
        }
        for(int j=0;j<6;j++){
            float phase=t*.77f+.37f*j;
            V p={side*(3.5f+1.5f*j),1.89,2.43};
            V q=p+V{side*(19*cosf(phase)+4.f*j-7.f),23+8*sinf(phase),-3+15*sinf(phase+.3f)};
            int c=j%3==0?cream:j%3==1?cyan:pink;
            if(nocturne)c=j%3==0?0xafccff:j%3==1?blue:cyan;
            rod(p,p+V{0,.23,0},.2,metal);dot(p+V{0,.26,0},.154,c,5);
            beam(p,q,1.78,c,.54f+.34f*pulse);glow(p,.92,c,1.9);
        }
        if(t>=40){
            // Gold sequins from the stage scatter, tumble and fall on the closing chord.
            for(int j=0;j<630;j++){
                float age=t-40.f-noise(j*2)*2.16f;
                if(age<0)continue;
                float px=side*(4.1f+(j%3)*3.11f+age*(noise(j+156)*6.f-2.7f));
                float py=1.84f+age*(6.2f+noise(j+22)*7.68f-4.9f*age);
                if(py<1.6f)continue;
                float pz=2.49f+age*(noise(j*72)*5.1f-.98f);
                V pos={px,py,pz};
                box(pos,{.021,.067,.007},j%5?cream:amber,3.f-.48f*age,rz(j+age*7)*rx(t*6+j));
                if(j%7==0)glow(pos,.34,amber,.94);
            }
        }
        for(int j=0;j<3;j++){
            V p={side*(4.7f+j*3.23f),9.5f-j*.8f,1.26};
            int c=j==0?amber:blue;
            beam(p,p+V{side*(15+18*sinf(t*.54f+j)),17.f,2+8*sinf(t*.62f+j)},1.25,c,.52);
            dot(p,.11,c,5);glow(p,1.26,c,3);
        }
    }
    glow({0,6.4,-1.59},10,red,.42);
}
void wheel(){
    Scope here(at({-22,7,-11})*ry(.48f));
    for(float d:{-1.f,1.f})rod({d*3,-7,1.45},{0,0,0},.27,metal);
    arc({0,0,0},6,.094,amber,1.7);
    arc({0,0,0},5.7,.06,pink,2.3);
    arc({0,0,0},1.6,.07,pink,2);
    for(int j=0;j<20;j++){
        float a=TAU*j/20+t*.117f;
        V q={6*cosf(a),6*sinf(a),0};
        rod({},q,.034,j%2?pink:amber,.93);
        box(q+V{0,-.46,.06},{.44,.27,.39},metal);
        box(q+V{0,-.24,.08},{.4,.15,.4},j%2?amber:cyan,1.6);
        dot(q,.13,cream,2.5);
    }
    rod({0,0,-.4},{0,0,.4},.64,amber,2.5);
}
void fair(){
    stage();wheel();
    for(float k:{-1.f,1.f}){
        for(int i=0;i<7;i++){
            float z=-11+5.25*i;
            V o={k*15,0,z};
            rod(o,o+V{0,8.3f,0},.076,metal);
            if(i<6)for(int j=0;j<12;j++){
                auto point=[&](int n){float f=n/12.f;return o+V{0,8.3f-4.8f*f*(1-f),5.25f*f};};
                rod(point(j),point(j+1),.012,ink);dot(point(j),.073,cream,3.8);
            }
            if(k>0&&i>=2&&i<=4) continue;
            Scope tent(at({k*17,0,z})*ry(PI*.5f));
            box({0,1.52,0},{2.28,1.51,2.44},ink);
            box({0,2.03,0},{2.14,.6,2.48},amber,1.6);
            for(float b:{-1.f,1.f}){
                box({b*1.21f,3.69,0},{1.45,.09,2.69},i%2?0xa73b67:0x35578e,0,rz(-b*.55f));
                box({b*2.37f,2.95,0},{.1,.063,2.7},cream,2.5);
            }
        }
        for(int i=0;i<18;i++){
            float x=noise(i+1)*29,z=-32-noise(i+300)*13;
            float h=2+noise(i+55)*5;
            egg({k*x,1,z},{4,h,4},0x142443,0,{},false);
        }
        for(int j=0;j<36;j++){
            auto cord=[&](int i){float f=i/36.f;return V{k*(15.f-7.f*f),8.3f+2*f-3*f*(1-f),10.0f-24*f};};
            rod(cord(j),cord(j+1),.016,ink);
            dot(cord(j),.084,j%4?cream:red,4);glow(cord(j),.54,amber,1);
        }
    }
    add(FLAT,at({0,-.01,0})*rx(-PI*.5f)*size({66,66,1}),ink,0,1);
}
void sparks(){
    for(int i=1;i<=950;i++){
        float x=noise(i)*30-15,z=noise(i+2000)*30-17;
        float y=fmodf(noise(i+4000)*14+44-t*(.36f+.48f*noise(i+290)),14);
        V p={x+.5f*sinf(1.7f*t+i),y,z};
        if((p-cam.E).len()<1.2)continue;
        float r=.009+.022*noise(i*3);
        box(p,{r*1.68f,r*.18f,r},(i%4==0?cyan:i%3?amber:pink),1.55f+1.38f*sinf(t*3+i),rx(i+2*t)*ry(i+3*t));
    }
}
