#include "render.h"
#include "models.h"
#include <fstream>
#include <iostream>

Camera camera(double t){
    // Position, horizontal gate, azimuth, elevation, framing, focal length, aperture.
    struct Shot {double t; Camera view;};
    const Shot path[]={
        {0,  {{.26,.78,1.04},22.18,-33,29,.668,.522,1.79,.019}},
        {2.7,{{.26,.78,1.04},21.48,-18,36,.667,.504,1.76,.018}},
        {3.8,{{-4.92,-.13,1.72},6.25,28,12,.54,.483,1.63,.042}},
        {5.9,{{-4.86,-.18,1.74},6.92,12,16,.527,.489,1.53,.042}},
        {7.45,{{.88,.59,1.48},7.31,26,22,.494,.451,1.7,.047}},
        {9.42,{{.78,.41,1.55},7.29,9,14,.5,.47,1.65,.042}},
        {10.5,{{-2.28,-.04,.89},9.45,-13,36,.48,.444,1.76,.027}},
        {11.43,{{-1.6,.01,1.02},10.72,-9,34,.473,.44,1.71,.025}},
        {12.87,{{1.56,.23,.95},12.4,6,36,.496,.446,1.62,.023}},
        {13.84,{{.29,-.16,.54},16.77,14,55,.503,.479,1.82,.012}},
        {16.03,{{.29,-.16,.54},16.29,2,49,.503,.473,1.82,.012}},
        {18.7,{{.1,-.38,.89},15.84,-11,35,.505,.466,1.86,.017}},
        {19.93,{{4.697,-.13,1.626},6.52,-16,16,.497,.455,1.51,.045}},
        {22.33,{{4.68,-.13,1.638},5.67,1,10,.5,.444,1.67,.04}},
        {23.19,{{.03,-.2,.96},15.7,7,28,.50,.443,1.71,.021}},
        {24.46,{{-3.65,-.08,1.69},6.91,13,16,.498,.475,1.81,.041}},
        {26.98,{{-3.65,-.08,1.71},6.69,-5,13,.497,.475,1.76,.039}},
        {27.99,{{.28,.6,1.15},21.54,-21,38,.664,.492,1.7,.015}},
        {30,{{.28,.6,1.15},22.06,-26,34,.664,.490,1.7,.015}}
    };
    for(unsigned i=1;i<std::size(path);i++)if(t<=path[i].t){
        auto a=path[i-1],b=path[i];
        double u=linear(a.t,b.t,t);
        double k=(a.t==0||b.t==30)?.68:.08;
        return blend(a.view,b.view,mix(u*u*(3-2*u),u,k));
    }
    return path[std::size(path)-1].view;
}

V bezier(V a,V b,V c,V d,double u){
    V q=mix(b,c,u);
    return mix(mix(mix(a,b,u),q,u),mix(q,mix(c,d,u),u),u);
}
V pathA(double u){
    if(u<.5)return bezier(A+V{.16,-.72,.23},{-2.8,-2.36,.62},{-.92,-1.62,.52},R+V{0,-.72,.31},u*2);
    return bezier(R+V{0,-.72,.31},{1.36,-1.42,.97},{2.54,-1.45,.32},D+V{-1.61,-.165,.87},2*u-1);
}
V pathB(double u){
    return bezier(B+V{.28,-.74,.19},{-1.1,-3.73,.23},{2.96,-3.74,.64},D+V{-.91,-.223,.762},u);
}
void route(V (*path)(double),double progress,double back,int col,int tag,double labelT){
    if(progress<.002)return;
    for(int half=0;half<(tag==16?2:1);half++){
        double x=half*.5,y=std::min(progress,tag==16?(half+1)*.5:1.);
        if(y<=x+.001)break;
        pipe3([&](double u){return path(mix(x,y,u));},.063,col,10,42);
    }
    for(double u:{0.,.5,1.}){
        if((u==.5&&tag==17)||progress<u)continue;
        V p=path(u);
        ball(p,{.111,.111,.111},col,16);
        ball(p-Z*(-.057)-Y*.051,{.064,.064,.064},ivory,12);
    }
    if(progress<1){
        V p=path(progress);
        ball(p,{.167,.167,.167},col,20);
        ball(p+V{0,-.072,.061},{.113,.113,.113},ivory,16);
    }
    if(back>0&&back<1){
        for(int i=0;i<5;i++){
            double u=1-back+i*.017;
            if(u>1)continue;
            double size=.194-i*.024;
            ball(path(u),{size,size,size},i==0?jade:ivory,16);
        }
    }
    if(progress>labelT){
        double k=smooth(labelT,labelT+.12,progress);
        if(k>.01){
            Group label(path(labelT)+V{0,-.038,.232*k},.012,1.02,k);
            slab({},.85,.352,.075,.078,.018,ivory);
            slab({0,0,.044},.794,.30,.012,.05,0,col,-tag);
        }
    }
}
void action(double t,States state){
    double activate=smooth(7.7,8.52,t);
    phone(A,2+state.a,blue,.12,.099+.042*cos(t*1.72),1,t);
    phone(B,6+state.b,fire,-.08,.099+.042*cos(t*1.72+.65),1,t+.9);
    phone(R,10+(t>=8.17),activate>.5?blue:steel,.05,
          .042+.344*activate+.041*cos(t*2.18),.92,t+2);
    phone(Off,10,steel,-.156,.027,.79,t);
    monitor(state.desk,t);
    if(t>3.53&&t<7.03){
        double grow=smooth(3.69,4.76,t)*(1-smooth(6.26,7.03,t));
        // Interrupted amber path suspended from the edge of A.
        auto failed=[](double u){return bezier({-5.31,-.23,2.31},{-5.91,-.57,2.98},
                                             {-6.64,-.96,2.87},{-6.84,-1.23,2.09},u);};
        for(int i=0;i<9;i++){
            double a=i*.102,b=std::min(a+.051,grow);
            if(b>a)rod(failed(a),failed(b),.036,fire,10);
        }
        if(grow>.82){
            Group crossMark(failed(1),0,1.36,smooth(.82,1,grow));
            rod({0,0,-.05},{0,0,.05},.342,fire,40);
            for(double s:{-.15,.15})rod({s,-.15,.058},{-s,.15,.058},.039,ivory);
        }
    }
    if(t>8.14&&t<10.88){
        for(int j=0;j<3;j++){
            double u=(t-8.14-j*.38)/1.62;
            if(u>0&&u<1)ring(R+Z*(.183+.061*u),.8+.79*u,.035*sin(pi*u),blue,64);
        }
    }
    double replyA=linear(15.84,16.5,t);
    if(t>22.35)replyA=linear(22.35,24.2,t);
    route(pathA,linear(10.03,12.8,t),replyA,blue,16,.34);
    route(pathB,linear(13.2,15.8,t),linear(16.82,18,t),fire,17,.47);
    for(double start:{16.5,18.,24.2}){
        double u=linear(start,start+.91,t);
        if(u<=0||u>=1)continue;
        for(V p:{A,B}){
            if((start==18.)!=(p.x==B.x))continue;
            ring(p+Z*.193,.83+.4*u,.047*sin(pi*u),jade);
        }
    }
}
#include "orbit.h"

int main(int argc,char **argv){
    bool orbit=argc==2&&std::string(argv[1])=="--orbit";
    if(!orbit&&argc!=4)return 2;
    std::ifstream input("build/states.txt");
    std::vector<States> steps;
    States s;
    while(input>>s.t>>s.a>>s.b>>s.desk)steps.push_back(s);
    if(steps.empty())throw std::runtime_error("Run node story.cjs first");
    if(orbit){exportOrbit(steps);return 0;}
    int width=std::stoi(argv[1]),height=std::stoi(argv[2]),aa=std::stoi(argv[3]);
    if(width<320||height<180||aa<1||aa>4)return 2;
    for(int i=2;i<=18;i++)prints[i].read(i);
    scene.reserve(160000);
    double t;
    while(std::cin>>t){
        scene.clear();
        States state=steps[0];
        for(auto q:steps)if(q.t<=t)state=q;
        festival(t);
        action(t,state);
        render(camera(t),width,height,aa);
        if(fwrite(bytes.data(),1,bytes.size(),stdout)!=bytes.size())return 1;
        fflush(stdout);
    }
}
