#include "shots.h"
int main(int argc,char** argv){
    if(argc<4){fprintf(stderr,"movie width startFrame count [step]\n");return 2;}
    Studio s(atoi(argv[1]));int start=atoi(argv[2]),n=atoi(argv[3]),step=argc>4?atoi(argv[4]):1;
    auto tic=std::chrono::steady_clock::now();
    for(int i=0;i<n;i++){
        t=(start+i*step)/24.f;
        shoot();s.render();
        if(i%48==0||i==n-1)fprintf(stderr,"%4d/%d  t=%6.2f   %.2f sec\n",i+1,n,t,
            std::chrono::duration<double>(std::chrono::steady_clock::now()-tic).count());
    }
}
