// Două mănunchiuri de fibre în spațiu. Acumulăm lumină, apoi adăugăm
// haloul și expunem filmul. Niciun pixel din produs nu trece prin acest cod.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

namespace {
constexpr int W=1920, H=1080, K=8, M=W/K, N=H/K;
constexpr double tau=6.283185307179586;
using std::sin;
using std::cos;
using Grid=std::vector<float>;

struct Light {
    Grid raw=Grid(W*H), bloom=Grid(M*N), far=Grid(M*N);
    void spark(float x, float y, float v) {
        if (x<0 || y<0 || x>=W-1 || y>=H-1) return;
        int i=int(x), j=int(y);
        float a=x-i,b=y-j;
        auto p=raw.data()+j*W+i;
        p[0]+=v*(1-a)*(1-b); p[1]+=v*a*(1-b);
        p[W]+=v*(1-a)*b; p[W+1]+=v*a*b;
    }
    void bead(float x,float y,float strength,float size) {
        int r=std::ceil(size*2);
        for (int j=int(y)-r;j<=y+r;j++) for(int i=int(x)-r;i<=x+r;i++){
            if (i<0 || j<0 || i>=W || j>=H) continue;
            float v=1-((x-i)*(x-i)+(y-j)*(y-j))/(4*size*size);
            if(v>0) raw[j*W+i]+=strength*v*v*v;
        }
    }
    static void blur(Grid &img, int range){
        Grid tmp(M*N);
        for(int pass=0; pass<2; ++pass) {
            for(int y=0;y<N;y++){
                float sum=0;
                for(int x=-range;x<M;x++){
                    if(x+range<M) sum+=img[y*M+x+range];
                    if(x>range) sum-=img[y*M+x-range-1];
                    if(x>=0) tmp[y*M+x]=sum/(range*2+1);
                }
            }
            for(int x=0;x<M;x++){
                float sum=0;
                for(int y=-range;y<N;y++){
                    if(y+range<N) sum+=tmp[(y+range)*M+x];
                    if(y>range) sum-=tmp[(y-range-1)*M+x];
                    if(y>=0) img[y*M+x]=sum/(range*2+1);
                }
            }
        }
    }
    void develop() {
        for(int y=0;y<H;y++) for (int x=0;x<W;x+=K) {
            float s=0;
            for(int j=0;j<K;j++) s+=raw[y*W+x+j];
            bloom[y/K*M+x/K]+=s/(K*K);
        }
        blur(bloom,1); far=bloom; blur(far,10);
        for(int y=0;y<H;y++){
            float u=(y+.5f)/K-.5f;
            int j=std::clamp(int(u),0,N-2);
            float fy=std::clamp(u-j,0.f,1.f);
            float row[M+1];
            for(int i=0;i<M;i++) {
                int a=j*M+i;
                row[i]=(bloom[a]*.64f+far[a]*1.18f)*(1-fy)
                      +(bloom[a+M]*.64f+far[a+M]*1.18f)*fy;
            }
            row[M]=row[M-1];
            for(int x=0;x<W;x++){
                int k=std::max(0,x-K/2);
                float fx=(k%K+.5f)/K;
                raw[y*W+x]+=row[k/K]*(1-fx)+row[k/K+1]*fx;
            }
        }
    }
};

float random01(uint32_t &seed){
    seed=1664525u*seed+1013904223u;
    return (seed>>8)*(1.f/16777216);
}

// Centru, rază, rotații, torsiune, expunere, fază
void loop(Light &l, const double *q, double t) {
    double r=q[2], yaw=q[3], tilt=q[4], roll=q[5], twist=q[6], level=q[7];
    if(level<.0001 || r<1) return;
    double ca=cos(yaw),sa=sin(yaw),cb=cos(tilt),sb=sin(tilt),cc=cos(roll),sc=sin(roll);
    const int steps=std::max(960,int(r*8));
    uint32_t seed=47;
    double p=t*.67+q[8];
    // Un fascicul oval, răsucit. Punctele apropiate se despart prin paralaxă.
    for(int i=0;i<80;i++){
        double theta=tau*i/80;
        double gain=(.38+.51*random01(seed))*(i%13==0?2.45:1);
        double h=.63+.37*random01(seed);
        double a=cos(theta)*h,b=sin(theta)*h;
        double lastx=0,lasty=0;
        for(int j=0;j<=steps;j++) {
            double u=tau*j/steps;
            double v=2*u+p+.24*sin(u*3-p);
            double radius=1+.088*twist*sin(3*u-p)+twist*(.255*a*cos(v)+.092*b*sin(v));
            double z=twist*(.156*sin(2*u-p)+.255*a*sin(v)-.092*b*cos(v));
            double x=radius*cos(u),y=radius*sin(u);
            double xx=x*ca+z*sa, zz=z*ca-x*sa;
            double yy=y*cb-zz*sb, depth=zz*cb+y*sb;
            double f=r/(1-.15*depth);
            double X=q[0]+(xx*cc-yy*sc)*f, Y=q[1]+(xx*sc+yy*cc)*f;
            double s=.5+.5*cos(u-1.6*p-.11*b);
            double spark=s*s; spark*=spark; spark*=spark; spark*=spark; spark*=spark;
            double d=.52+.43*cos(3*u+.8*p+.8*a);
            double light=(.5+.34*depth)*(.15+.65*d+1.6*spark);
            float amt=gain*level*light;
            if(j) {
                double dx=X-lastx,dy=Y-lasty;
                int n=1+int(std::max(std::abs(dx),std::abs(dy))*1.6);
                for(int k=0;k<n;k++) l.spark(lastx+dx*k/n,lasty+dy*k/n,amt/n);
            }
            if(i%5==0 && j%(steps/16)==0) l.bead(X,Y,amt*1.65,1.15);
            lastx=X; lasty=Y;
        }
    }
    // Particule marginale, la adâncimi diferite.
    for(int k=0;k<950;k++){
        double u=tau*random01(seed)+.11*t, spread=random01(seed);
        double R=r*(1.04+spread*spread*.93+.17*sin(2*u+t));
        double x=q[0]+R*cos(u),y=q[1]+R*sin(u);
        float size=.36f+1.08f*random01(seed);
        if(k%43==0) size*=3.2;
        l.bead(x,y,level*(.13+.12*cos(t+u*5))*(k%43==0?.48:1),size);
    }
}

// Traiectorii ilustrative. Între B și stație pleacă ambele culori.
void link(Light &l, double time, int first, int last, int lane, double brightness) {
    for(int k=0;k<23;k++){
        double n=(k-11)/11.;
        for(int i=first*2;i<=last*2;i++){
            double x=i*.5,u=(x-first)/(last-first),w=sin(tau*u/2);
            double off=u-(time-.17*lane)*.87;
            double c=(.5+.5*cos(tau*off));
            c*=c; c*=c; c*=c; c*=c;
            double y=532+lane*26+w*(13*sin(u*7-4*time+n*1.1)+n*11)*(1+.7*c);
            l.spark(x,y,(.14+.68*c)*brightness);
        }
    }
}

float tone(float v) {return v/(1+v);}
}

extern "C" void draw(unsigned char *dst, double t, const double *q, int count,
                     double left, double right) {
    Light a,b;
    for(int i=0;i<count;i++,q+=10) loop(q[9]>0?b:a,q,t);
    if(t>=25) {
        // La întoarcere urmărim numai vestea preluării pentru A.
        if (right>0) link(a,26.0-t,1080,1555,0,right);
        if (left>0) link(a,26.9-t,367,835,0,left);
    } else if(left>0) link(a,t-12.5,367,835,0,left);
    if(right>0 && t<25) {
        link(a,t-13.53,1080,1555,-1,right);
        link(b,t-13.53,1080,1555,1,right);
    }
    a.develop(); b.develop();
    uint32_t seed=252;
    for(int j=0;j<H;j++) for(int i=0;i<W;i++){
        int id=j*W+i;
        float x=(i-990)*.001f,y=(j-550)*.0015f;
        float vignette=std::max(0.f,1.f-x*x-y*y);
        float grain=(random01(seed)+random01(seed)-1)*3.f;
        // Păstrăm contrastul genericului și al marcajului de exercițiu.
        float mask=std::clamp(std::min((j-48)*.006f,(1015-j)*.006f),0.f,1.f);
        mask=.04f+.96f*mask*mask*(3.f-2.f*mask);
        float s=a.raw[id]*mask,p=b.raw[id]*mask;
        float red=5+7*vignette+grain+250*tone(.29*s+.76*p);
        float green=10+12*vignette+grain+244*tone(2.4*s+.34*p);
        float blue=21+17*vignette+grain+234*tone(1.63*s+3.46*p);
        dst[id*3]=std::min(255.f,red);
        dst[id*3+1]=std::min(255.f,green);
        dst[id*3+2]=std::min(255.f,blue);
    }
}
