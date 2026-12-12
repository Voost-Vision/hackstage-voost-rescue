#pragma once
#include "geometry.h"
#include "festival/stage.h"

constexpr int ink=0x152649, ivory=0xfaf8ef, dove=0xd7e3ef, blue=0x2349ef,
              fire=0xff6224, honey=0xffd26b, jade=0x00b993, steel=0x7787a7;
const V A{-4.72,-.12,0},B{-2.57,-.12,0},R{-.03,.45,0},Off{1.86,1.08,0},D{4.68,.04,0};
struct States {double t; int a,b,desk;};

void ring(V p,double radius,double r,int color,int seg=48){
    pipe3([&](double t){return p+circle(t*tau)*radius;},r,color,6,seg);
}
void turntable(){
    // Layered porcelain with an inset cobalt edge and machined registration marks.
    slab({0,0,-.55},16.26,12.36,.54,2.4,.15,0xacc2e0,0,18);
    slab({0,0,-.28},16.18,12.28,.19,2.35,.055,blue,0,18);
    slab({0,0,-.13},16.28,12.38,.26,2.4,.077,0xeaf0fd,-1,18);
    for(int i=-42;i<=42;i++){
        double x=i*.13;
        bool major=i%8==0;
        box({x,-5.84,.004},{.013,major?.18:.064,.008},major?steel:0xb8c9dd);
    }
    for(double x:{-7.6,7.6}){
        for(int i=-17;i<=17;i++)
            box({x,i*.19,.003},{i%5==0?.22:.075,.012,.006},0xc5cfe3);
    }
    for(int i=0;i<3;i++)
        ring({-3.48,3.8,.002},3.12+i*.11,.012,0xd3dfed,90);
    for(int i=0;i<2;i++)
        ring({3.84,4.1,.002},2.1+i*.11,.013,0xd3dfed,80);
    for(int j=0;j<3;j++)
        pipe3([&](double x){
          return V{-6.2+x*12.4,-3.63-.43*sin(x*tau-1)-.13*j,.002};
        },.015,j==0?0xabc4e5:0xd9e4ed);
}

void phone(V base,int texture,int accent,double turn,double lift,double scale,double time){
    Group location(base,turn,0,scale);
    rod({0,0,.01},{0,0,.105},.92,0xb5c6e0,52);
    rod({0,0,.105},{0,0,.17},.90,ivory,52);
    ring({0,0,.17},.834,.025,accent,64);
    // Precision metal frame, gasket, cover glass, camera, controls and speaker holes.
    Group tilt({0,.02,1.63+lift},0,1.294+.016*cos(time),1);
    slab({},1.4,2.785,.168,.218,.048,0x7286a9,0,10);
    slab({0,0,.018},1.409,2.785,.084,.219,.015,0xc0cce1,0,10);
    slab({0,0,.086},1.376,2.757,.038,.203,.016,0x091326,0,10);
    slab({0,0,.109},1.276,2.65,.012,.161,0,ink,-texture,10);
    slab({0,1.218,.12},.342,.088,.012,.044,0,0x0b1021);
    rod({.112,1.219,.125},{.112,1.219,.13},.028,0x323d64,16);
    rod({.112,1.219,.13},{.112,1.219,.133},.014,0x0e1c32,12);
    slab({0,-1.259,.118},.38,.018,.006,.009,0,0x79849b);
    for(double y:{.48,.13})
        box({-.71,y,.018},{.048,.237,.066},0x61799c,.02);
    box({.711,.27,.018},{.05,.43,.062},accent,.024);
    for(int j:{-1,1})for(int i=0;i<5;i++){
        V p={j*(.26+i*.049),-1.397,0};
        rod(p,p+Y*.018,.015,ink,8);
    }
}

void monitor(int status,double t){
    Group loc(D,-.095);
    slab({0,.18,.076},2.28,1.14,.152,.25,.057,0xaabbd5);
    slab({0,.17,.157},2.21,1.1,.04,.24,.018,ivory);
    box({0,.25,.84},{.58,.23,1.44},0xa6b6cc,.082);
    {
        Group tilt({0,0,1.74},0,1.406);
        slab({},3.64,2.148,.18,.185,.05,steel);
        slab({0,0,.065},3.68,2.17,.085,.189,.026,ivory);
        slab({0,0,.114},3.555,2.043,.044,.14,.018,ink);
        slab({0,0,.138},3.43,1.93,.014,.1,0,ink,-12-status);
        rod({0,1.043,.108},{0,1.043,.116},.014,ink,12);
        // A three-dimensional pointer presses only the first row.
        if(t>=19.45 && t<23.35){
            double s=smooth(19.65,21.32,t),click=smooth(21.33,21.5,t)-smooth(21.5,21.8,t);
            double shrink=1-smooth(21.95,22.58,t);
            V start{1.65,-.84,.27},end{1.095,.048,.221};
            V p=mix(start,end,s)+Z*(-.048*click);
            if(t>21.5&&t<22.21)
                ring(p-Z*(p.z-.155),.12+.39*smooth(21.5,22.21,t),
                     .023*(1-smooth(21.5,22.21,t)),jade);
            if(shrink>.001){
                Group pointer(p,.25,0,shrink);
                for(double off:{0.,.019}){
                    int col=off?ivory:ink;
                    double k=off?.74:1.;
                    V q{.014,-.042,off};
                    if(!off)q={0,0,0};
                    tri(q,q+V{.026,-.355,0}*k,q+V{.269,-.226,0}*k,col);
                    rod(q+V{.121,-.207,0}*k,q+V{.221,-.401,0}*k,.055*k,col);
                }
            }
        }
    }
    Group keys({0,-.94,.075},0,.065);
    slab({},2.38,.685,.114,.105,.044,0xb8c7d9);
    for(int j=0;j<4;j++)for(int i=0;i<15;i++){
        if(j==0&&i>4&&i<10)continue;
        bool space=j==0&&i==4;
        slab({(space?-.5:i-7)*.148,(j-1.5)*.145,.077},
             space?.87:.133,.121,.064,.022,.009,i==14&&j==2?blue:ivory,0,1);
    }
    ball({1.54,0,.035},{.19,.309,.115},ivory);
    box({1.54,.12,.141},{.022,.083,.012},steel);
}

void ferris(double t){
    Group placement({3.92,4.08,0},-.215);
    slab({},2.82,1.28,.22,.21,.095,0xd2e0ed);
    V c{0,0,2.206};
    for(double side:{-.33,.33}){
        for(double s:{-.83,.83})
            rod({s,side,.105},c+Y*side,.083,blue,12);
        rod({-.64,side,.592},{.64,side,.592},.04,blue);
    }
    rod(c-Y*.48,c+Y*.48,.194,ink,24);
    rod(c-Y*.516,c-Y*.481,.147,fire,24);
    double spin=.154*t+.067;
    for(double y:{-.2,.2}){
        Group wheel(c+Y*y,0,pi/2);
        ring({},1.81,.056,ivory,84);
        ring({},1.60,.028,0x759cff,84);
        ring({},.46,.024,ink);
        for(int i=0;i<16;i++){
            double a=spin+i*tau/16;
            rod(circle(a)*1.8,circle(a+.39)*.18,.016,dove,6);
            rod(circle(a)*1.8,circle(a-.39)*.18,.016,dove,6);
            rod(circle(a)*1.8,circle(a+pi/16)*1.6,.019,ivory,6);
            rod(circle(a)*1.8,circle(a-pi/16)*1.6,.019,ivory,6);
        }
    }
    for(int i=0;i<16;i++){
        double a=spin+i*tau/16;
        V p=c+X*(cos(a)*1.8)+Z*(sin(a)*1.8);
        rod(p-Y*.22,p+Y*.22,.042,steel,8);
        int color=i%4==0?fire:i%4==1?blue:i%4==2?honey:ivory;
        Group gondola(p);
        rod({},Z*(-.104),.024,ink);
        slab({0,0,-.242},.34,.285,.136,.07,.041,color,0,2);
        slab({0,0,-.133},.304,.248,.111,.063,0,ink,0,2);
        slab({0,0,-.073},.34,.284,.054,.06,.021,color,0,2);
    }
}

void crowd(V center,int count,int seed){
    auto random=[&](){seed=(seed*109+313)%65521;return seed/65521.;};
    for(int i=0;i<count;i++){
        double a=i*2.39,r=.177*sqrt(i+.15);
        V p=center+circle(a)*r;
        int shirt=std::array<int,7>{blue,ink,ivory,0x8db5df,fire,0x96aacc,ivory}[i%7];
        Group here(p,random()*2-1,0,.83+random()*.37);
        rod({-.035,0,.018},{-.035,0,.147},.026,ink,6);
        rod({.035,0,.018},{.035,0,.147},.026,ink,6);
        rod({0,0,.128},{0,0,.267},.067,shirt,8);
        ball({0,0,.278},{.067,.067,.046},shirt,8);
        ball({0,0,.37},{.064,.064,.069},i%3?0xffbe88:0x9d542e,8);
        ball({0,.008,.406},{.067,.063,.042},i%5?ink:honey,8);
        for(double j:{-1.,1.})
            rod({j*.051,0,.26},{j*.094,.02,i%4==1?.383:.156},.022,shirt,6);
    }
}
void grove(V p,double k){
    Group g(p,0,0,k);
    rod({0,0,.04},{0,0,.5},.057,steel,8);
    ball({0,0,.69},{.32,.32,.49},0xaac7d4);
    rod({0,0,0},{0,0,.054},.234,dove,12);
}

void festival(double t){
    turntable();
    ferris(t);
    {Group here({-3.53,4.16,0},.034);stage();}
    {Group here({-3.53,2.934,.324},.034,1.32);
        slab({},3.21,.439,.059,.047,.005,ink,-18);}
    for(int i:{-1,0,1}){
        Group left({-6.64,-.52+i*1.632,0},-.22,0,.84);
        canopy();
    }
    for(int i:{0,1,2}){
        Group rightSide({-1.72+1.57*i,-4.76,0},.15,0,.83);
        canopy();
    }
    for(V p:std::array<V,6>{{{-6.25,2.3,0},{-1,2.46,0},{-2.61,-4.75,0},
                            {5.83,2.93,0},{-5.62,-2.36,0},{5.94,-2.64,0}}}){
        Group stand(p,.25+.1*sin(t));flag();
    }
    for(V p:std::array<V,10>{{{-6.8,-3.29,0},{-6.24,-3.48,0},{-5.74,-3.91,0},
        {6.86,1.783,0},{6.58,2.318,0},{6.12,2.85,0},{-1.04,5.08,0},{-.36,4.85,0},
        {5.38,-3.77,0},{4.78,-3.86,0}}})
        grove(p,1.063+.21*sin(p.y*8));
    crowd({-4.01,1.924,0},13,15);crowd({-2.51,1.887,0},9,637);
    crowd({-4.36,-3.306,0},8,121);
    crowd({.14,3.23,0},9,809);crowd({2.937,-3.77,0},7,94);
}
