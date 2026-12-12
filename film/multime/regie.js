import * as T from 'three'
import {studio} from '../../festival/light.js'
import {houseLights,spill} from '../../festival/effects.js'
import {pathAt} from '../../festival/paths.js'
import {create as terrain} from '../../festival/sectors/terrain/index.js'
import {create as edge} from '../../festival/sectors/edge/index.js'
import {create as main} from '../../festival/sectors/main/index.js'
import {create as arena} from '../../festival/sectors/arena/index.js'
import {create as street} from '../../festival/sectors/street/index.js'
import {create as rides} from '../../festival/sectors/rides/index.js'
import {create as crowd} from '../../festival/sectors/crowd/index.js'
import {create as commons} from '../../festival/commons.js'
import {createTent} from '../../festival/exercitiu/corturi/index.js'
import {juryShot,meshShot} from './juriu.js'
import {actors} from './actori.js'

const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'})
renderer.setSize(innerWidth,innerHeight)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,16/9,.05,8400),V=T.Vector3
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
const state={camera,lamps:1,night:.9,azimuth:0,haze:.65,exposure:1,quality:'high',crowd:1,edition:'festival'}
const draw=studio(renderer,scene,camera,rng(12)),roots={},entries=[],ticks=[]
for(const [id,create] of Object.entries({terrain,edge,main,arena,street,rides,crowd,commons})){
 const root=new T.Group();scene.add(root);roots[id]=root
 const tick=create({root,edit:(label,node)=>entries.push({id,node,label}),rng:rng(id.split('').reduce((n,c)=>n*31+c.charCodeAt(0),11))})
 if(tick)ticks.push(tick)
}
ticks.push(houseLights(roots.crowd),spill(scene,entries))
const tent=createTent('medical');scene.add(tent.root);tent.root.position.set(-30,.05,47);tent.root.rotation.y=3.45
const play=actors(scene,camera)
const shots=[
 [0,.45,[[840,65,278,289,31,45,33,-2],[783,74,221,260,32,31,31,-.5]]],
 [5,.54,[[-320,151,-257,-38,3,44,51,-4],[-227,114,-178,-67,6,62,49,-2]]],
 [8,.91,[[-171,23,11,-141,21,144,42,1.3],[-155,13,48,-139,18,143,45,0]]],
 [11.5,.91,[[-195,6,99,-144,5,109,38,1.4],[-186,3.8,100,-142,4,107,34,0]]],
 [15.5,.91,[[-127,3.8,74,-141,12,142,47,-2],[-125,2.75,75,-140,12,143,44,0]]],
 [20,.91,[[-61,67,61,-102,1,83,42,-5],[-84,36,71,-102,1,83,38,-1],[-97,14,79,-102,1,83,36,1]]],
 [24.5,.91,[[-102.37,1.22,84.75,-101.76,.71,83,39],[-101.89,1.11,84.58,-101.76,.795,83,40]]],
 [28,.91,[[-102,1.3,82.67,-102,1.3,83,33],[-102,1.3,82.71,-102,1.3,83,33]]],
 [32.5,.91,[[-109,14,66,-96,2,80,40,-4],[-98,26,50,-81,2,75,43,-2],[-78,51,28,-65,2,65,41,0]]],
 [37,.91,[[-63,69,14,-63,2,62,38,0],[-34,34,17,-43,2,50,45,2]]],
 [40,.91,[[-37,4.8,37,-30,2,47,38,1],[-31.7,1.63,42.28,-30.7,1.57,47,34,0]]],
 [44,.91,[[-102,1.3,82.66,-102,1.3,83,34],[-102,1.3,82.71,-102,1.3,83,34]]],
 [49,.91,[[-176,12,87,-118,6,97,32,1],[-165,7,82,-116,6,96,33,-1]]],
 [52,.91,[[-102.4,1.72,81.49,-102,1.66,83,37],[-101.65,1.69,81.37,-102,1.79,83,34]]],
 [56,.91,[[-101.9,2.72,86,-102,1.74,83,24],[-102.22,2.91,87,-102,1.74,83,22]]],
 [60,.91,[[-113,22,82,-112.74,22.09,84,38],[-110,23,83,-110.04,23.12,85,35]]],
 [64,.91,[[-96,13,99,-102,1.5,83,29,-3],[-100,10,95,-102,1.5,83,22,0]]],
 [68.5,.91,[[-144,27,118,-129,1,39,48,-3],[-139,19,111,-124,1,35,52,-1]]],
 [72.5,.91,[[-101.95,1.11,84.5,-101.65,.85,83,32],[-101.64,1.09,84.22,-101.65,.927,83,36]]],
 [77,.91,[[-151,43,13,-133,19,136,51,0],[-180,88,-97,-80,10,62,47,0],[-209,99,-121,-67,7,47,46,0]]],
 [84,.91,[[-70,144,65,-70,0,65.05,46],[-70,144,65,-70,0,65.05,46]]], [85]
]
window.cadre=(t)=>{
 const j=shots.findLastIndex(([start])=>start<=t), base=shots[j]
 const {start,n,path,u,actor=t,cut,monitor}=window.mesh?meshShot(t,shots):window.jury?juryShot(t,shots):{
  start:base[0],n:base[1],path:base[2],u:(t-base[0])/(shots[j+1][0]-base[0])}
 const shot=pathAt(path,u*.7+.3*u*u*(3-2*u)),[x,y,z,tx,ty,tz,fov,roll=0]=shot
 const at=actor+2.1
 state.night=n;state.haze=start===0?.85:.57
 camera.position.set(x,y,z);camera.near=Math.max(.025,Math.min(15,y*.018));camera.fov=fov;camera.updateProjectionMatrix()
 camera.lookAt(tx,ty,tz);camera.rotateZ(T.MathUtils.degToRad(roll));camera.updateMatrixWorld()
 tent.update(true,n)
 window.focal=0
 const markers=play(actor,start,u,cut,t)
 if(monitor)window.focal=camera.position.distanceTo(new V(tx,ty,tz))
 if(cut===26||cut===47.25||cut===33.5)window.focal=camera.position.distanceTo(new V(-30.98,1.88,46.84))
 if(window.jury)state.exposure=monitor?1.07:1.16
 for(const fn of ticks)fn(at,state)
 draw(at,state)
 const project=([x,y,z])=>{const p=new V(x,y,z).project(camera);return [(p.x+1)*960,(1-p.y)*540]}
 return {data:canvas.toDataURL('image/jpeg',.965).split(',')[1],markers:markers.map(project)}
}
