import {openSet} from './browser.mjs';
import {writeFileSync,readFileSync,mkdirSync,renameSync} from 'node:fs';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';

const still=process.argv.includes('--stills');
const custom=process.argv.find(s=>s.endsWith('.json'));
const optical=process.argv.includes('--optic');
const hd=process.argv.includes('--hd');
const review=process.argv.includes('--detalii');
const compact=review||process.argv.includes('--mic');
if(optical&&(compact||still||custom))throw Error('Survolul optic are regie proprie.');
if(compact&&(still||custom))throw Error('Varianta mică folosește survolul festivalului.');
const [fps,width,height]=compact?[18,768,432]:hd?[24,1280,720]:[24,1920,1080];
mkdirSync('build',{recursive:true});
const {browser,page,errors}=await openSet(width,height);
async function getFrame(opts){
  const b64=await page.evaluate(opts=>film.frame(opts),opts);
  if(errors.length)throw Error(errors.join('\n'));
  return Buffer.from(b64,'base64');
}
try{
  if(still) {
    const specs=[
      ['poster',{shot:[-270,115,-207,-42,11,45,50],params:{night:.58,crowd:.95,haze:.61},t:4}],
      ['build/festival',{view:'Survol',params:{night:.11,crowd:.78,edition:'festival'},t:5}],
      ['build/parc',{shot:[-222,119,-271,-38,0,9,54],params:{night:.37,crowd:.53,edition:'park'},t:6}],
      ['build/vedere',{view:'Nord',params:{night:0,crowd:0,edition:'park'},t:0}],
      ['build/roata',{view:'Roată',params:{night:.61,crowd:.6,edition:'park'},t:7}],
      ['build/arena-noapte',{shot:[54,6.6,88,54,13,157,53],params:{night:.92,crowd:1,edition:'park'},t:3}],
      ['build/scena',{shot:[-186,18,3,-138,15,144,51],params:{night:.82,crowd:1,edition:'festival'},t:7}],
      ['build/standuri',{view:'Alee',params:{night:.46,crowd:.72,edition:'festival'},t:3}]
    ];
    for(const [name,opts] of specs)writeFileSync(name+'.jpg',await getFrame(opts));
  } else {
    let seconds=compact?10:16,baseTime=0;
    if(custom){
      const json=readFileSync(custom,'utf8');
      await page.evaluate(json=>film.restore(json),json);
      const project=JSON.parse(json);seconds=project.duration;baseTime=project.time;
      if(project.sequence==='mine'&&project.shots.length<2)throw Error('Traseul personal trebuie să aibă cel puțin două cadre.');
    }
    const n=Math.round(seconds*fps);
    const out=optical?'build/parc.mp4':review?'build/detalii.mp4':compact?'build/survol-mic.mp4':custom?'build/regie.mp4':'build/survol.mp4';
    const pending=out.replace('.mp4','-temporar.mp4');
    const start=Date.now();
    const ff=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-threads','1','-filter_threads','1',
      '-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0',
      '-an','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
      '-c:v','libx264','-preset','veryfast','-crf',compact?'24':'16','-threads','2','-movflags','+faststart',pending],
      {stdio:['pipe','ignore','inherit']});
    const result=once(ff,'close');
    try{
      for(let i=0;i<n;i++){
        const at=i/(n-1),t=baseTime+i/fps;
        const params=custom?undefined:optical?{night:.45,azimuth:0,crowd:.91,haze:.42,quality:'high',edition:'park'}:review?{night:.24,crowd:.84,haze:.47,quality:'low',edition:'park'}:
          {night:compact?.37:.33+.52*at,crowd:1,haze:.68,quality:compact?'low':'high'};
        const jpeg=await getFrame({t,at,params,sequence:optical?'flight':review?'detailsTour':undefined});
        if(!ff.stdin.write(jpeg))await once(ff.stdin,'drain');
        if(i===4||(i+1)%fps===0)console.log((i+1)+'/'+n,Math.round((Date.now()-start)/1000)+' s');
      }
    }finally{ff.stdin.end()}
    if((await result)[0]!==0)throw Error('FFmpeg a eșuat');
    const [stream]=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0',
      '-show_streams','-of','json',pending],{encoding:'utf8'})).streams;
    if(stream.width!==width||stream.height!==height||Number(stream.nb_frames)!==n||
       stream.codec_name!=='h264'||stream.pix_fmt!=='yuv420p')throw Error('Flux video incomplet');
    renameSync(pending,out);
    console.log(out,n+' cadre, '+fps+' fps');
  }
}finally{await browser.close()}
