// Minimal C ABI for the system EGL and GLES libraries, no window or server.
#pragma once
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <array>
#include <algorithm>
#include <cmath>
#include <string>
#include <cstdint>
using U = unsigned;
using P = void *;
extern "C" {
P eglGetPlatformDisplay(U,P,const intptr_t*);
U eglInitialize(P,int*,int*);
U eglChooseConfig(P,const int*,P*,int,int*);
P eglCreatePbufferSurface(P,P,const int*);
P eglCreateContext(P,P,P,const int*);
U eglMakeCurrent(P,P,P,P);
U eglGetError();
const unsigned char *glGetString(U);
void glGenTextures(int,U*);
void glBindTexture(U,U);
void glActiveTexture(U);
void glTexParameteri(U,U,int);
void glTexImage2D(U,int,int,int,int,int,U,U,const void*);
void glGenerateMipmap(U);
void glGenFramebuffers(int,U*);
void glBindFramebuffer(U,U);
void glFramebufferTexture2D(U,U,U,U,int);
U glCheckFramebufferStatus(U);
U glCreateShader(U);
void glShaderSource(U,int,const char**,const int*);
void glCompileShader(U);
void glGetShaderiv(U,U,int*);
void glGetShaderInfoLog(U,int,int*,char*);
U glCreateProgram();
void glAttachShader(U,U);
void glLinkProgram(U);
void glGetProgramiv(U,U,int*);
void glGetProgramInfoLog(U,int,int*,char*);
void glUseProgram(U);
int glGetUniformLocation(U,const char*);
void glUniform1f(int,float);
void glUniform1i(int,int);
void glUniform3f(int,float,float,float);
void glViewport(int,int,int,int);
void glClearColor(float,float,float,float);
void glClear(U);
void glEnable(U);
void glDisable(U);
void glBlendFunc(U,U);
void glDepthMask(unsigned char);
void glGenBuffers(int,U*);
void glBindBuffer(U,U);
void glBufferData(U,intptr_t,const void*,U);
void glGenVertexArrays(int,U*);
void glBindVertexArray(U);
void glEnableVertexAttribArray(U);
void glVertexAttribPointer(U,int,U,unsigned char,int,const void*);
void glVertexAttribDivisor(U,U);
void glDrawArrays(U,int,int);
void glDrawArraysInstanced(U,int,int,int);
void glReadPixels(int,int,int,int,U,U,void*);
U glGetError();
}
void check(bool ok, const char* message){
    if (!ok) { fprintf(stderr,"Error: %s (%x, %x)\n",message,eglGetError(),glGetError()); exit(1); }
}
void context(){
    P d=eglGetPlatformDisplay(0x31DD,nullptr,nullptr),cfg;
    check(eglInitialize(d,nullptr,nullptr),"surfaceless EGL");
    int n, format[]={0x3033,1,0x3040,64,0x3038}, profile[]={0x3098,3,0x3038}, size[]={0x3057,1,0x3056,1,0x3038};
    check(eglChooseConfig(d,format,&cfg,1,&n)&&n,"GLES3 config");
    P s=eglCreatePbufferSurface(d,cfg,size),c=eglCreateContext(d,cfg,nullptr,profile);
    check(c&&s&&eglMakeCurrent(d,s,s,c),"context");
    fprintf(stderr,"%s · %s\n",glGetString(0x1F01),glGetString(0x1F02));
}
U program(const char* vs,const char* fs){
    U p=glCreateProgram(); int ok; char log[4096];
    for(bool f:{false,true}){
        U s=glCreateShader(f?0x8B30:0x8B31);
        glShaderSource(s,1,f?&fs:&vs,nullptr); glCompileShader(s);
        glGetShaderiv(s,0x8B81,&ok);
        if(!ok){ glGetShaderInfoLog(s,sizeof log,nullptr,log); check(false,log); }
        glAttachShader(p,s);
    }
    glLinkProgram(p); glGetProgramiv(p,0x8B82,&ok);
    if(!ok){ glGetProgramInfoLog(p,sizeof log,nullptr,log); check(false,log); }
    return p;
}
constexpr U TEX=0xDE1, FB=0x8D40, RGBA=0x1908, BYTE_=0x1401, ARRAY=0x8892, DEPTH=0xB71, BLEND=0xBE2;
U texture(int w,int h,int kind=0,const void* bytes=nullptr){
    U t; glGenTextures(1,&t); glBindTexture(TEX,t);
    glTexParameteri(TEX,0x2801,kind==2?0x2600:0x2703); glTexParameteri(TEX,0x2800,kind==2?0x2600:0x2601);
    for(U wrap:{0x2802,0x2803}) glTexParameteri(TEX,wrap,0x812F);
    glTexImage2D(TEX,0,kind==2?0x81A6:kind==1?0x881A:0x8058,w,h,0,kind==2?0x1902:RGBA,kind==2?0x1405:kind==1?0x140B:BYTE_,bytes);
    if(bytes) glGenerateMipmap(TEX);
    return t;
}
U target(U rgb,U depth=0){
    U id; glGenFramebuffers(1,&id); glBindFramebuffer(FB,id);
    glFramebufferTexture2D(FB,0x8CE0,TEX,rgb,0);
    if(depth) glFramebufferTexture2D(FB,0x8D00,TEX,depth,0);
    check(glCheckFramebufferStatus(FB)==0x8CD5,"framebuffer");
    return id;
}
void bind(U p,const char *name,int slot,U tex){
    glActiveTexture(0x84C0+slot); glBindTexture(TEX,tex);
    glUniform1i(glGetUniformLocation(p,name),slot);
}
void set(U p,const char *k,float v){glUniform1f(glGetUniformLocation(p,k),v);}
