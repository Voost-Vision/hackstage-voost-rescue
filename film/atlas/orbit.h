#pragma once
#include <fstream>

// Reuse the tabletop once. Each stop only needs its moving devices and paths.
// Geometry is stored little-endian, positions at 1/3000 of a model unit.
void exportOrbit(const std::vector<States>& states){
    std::ofstream out("build/scene.bin",std::ios::binary);
    auto writeWord=[&](int n){out.put(n&255);out.put((n>>8)&255);};
    auto index=[&](){return long(out.tellp())/14;};
    std::ofstream offsets("build/offsets.txt");
    auto save=[&](){
        offsets<<index()<<"\n";
        for(const auto& f:scene) for(auto v:{f.a,f.b,f.c}){
            for(double x:{v.p.x,v.p.y,v.p.z}){
                if(fabs(x)>10)throw std::runtime_error("Vertex outside the tabletop");
                writeWord(lround(3000*x));
            }
            V color={255,255,255};
            if(f.color>=0)color=light(v.n,unit(V{.1,-.8,.52}),rgb(f.color),f.color);
            for(double x:{color.x,color.y,color.z})out.put(int(std::clamp(x,0.,255.)));
            out.put(f.color<0?-f.color:0);
            for(double x:{v.uv.x,v.uv.y})writeWord(lround(65535*sat(x)));
        }
        scene.clear();
    };
    festival(17);
    size_t base=scene.size();
    action(25,states.back());
    cast();
    std::ofstream deck("build/deck.rgb",std::ios::binary);
    deck<<S<<" "<<S<<"\n";
    for(int y=0;y<S;y++)for(int x=0;x<S;x++){
        int sx=int((.5+16.28*(x*1./S-.5)/20)*S),sy=int((.5+12.38*(.5-y*1./S)/20)*S);
        V c=V{247,244,235}-V{298,247,143}*shadow[sy*S+sx];
        for(double ch:{c.x,c.y,c.z})deck.put(int(std::clamp(ch,0.,255.)));
    }
    scene.resize(base);
    save();
    for(double t:{5.47,8.85,12.93,15.81,18.64,21.73,25.56}){
        States state=states.front();
        for(auto s:states)if(s.t<=t)state=s;
        action(t,state);
        save();
    }
    offsets<<index()<<"\n";
    if(!out||!deck||!offsets)throw std::runtime_error("Export interrupted");
}
