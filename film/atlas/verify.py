"""Check the encoded movie, collect real decoded stills, and report on the local rehearsal."""
import base64
import gzip
import hashlib
import json
import os
import re
import subprocess as sp
from PIL import Image, ImageChops, ImageStat

from make import BUILD, MOVIE, FRAMES, FPS, SECONDS, W, H, run
from titles import title

def check(condition, message):
    if not condition:
        raise RuntimeError(message)


def probe():
    info=json.loads(sp.check_output(["ffprobe","-v","error","-show_streams","-show_format",
                                    "-of","json",MOVIE]))
    streams={s["codec_type"]:s for s in info["streams"]}
    v,a=streams["video"],streams["audio"]
    check((v["codec_name"],v["width"],v["height"],v["pix_fmt"])==("h264",W,H,"yuv420p"),
          "Format video greșit")
    check(v["avg_frame_rate"]==f"{FPS}/1" and int(v["nb_frames"])==FRAMES,"Cadre lipsă")
    check(a["codec_name"]=="aac" and int(a["sample_rate"])==48000 and a["channels"]==2,
          "Pistă audio greșită")
    for s in (v,a):
        check(float(s["start_time"])==0 and abs(float(s["duration"])-SECONDS)<.001,
              "Duratele pistelor nu corespund")
    data=MOVIE.read_bytes()
    check(0<data.find(b"moov")<data.find(b"mdat"),"Indexul MP4 la final")
    (BUILD/"ffprobe.json").write_text(json.dumps(info,ensure_ascii=False,indent=2)+"\n")
    return {"video":v["codec_name"],"audio":a["codec_name"],"seconds":float(v["duration"])}


def stills():
    # Compare only the opaque interior of the mark against the original titles.
    area=(68,37,381,67)
    reference=title(Image.new("RGB",(W,H)),1).crop(area).convert("L")
    wanted=[51,158,267,340,474,562,636,664,768]
    contact=Image.new("RGB",(3*640+12,3*360+12),"#d0dbed")
    errors=[]
    checks={}
    with sp.Popen(["ffmpeg","-v","error","-xerror","-nostdin","-threads","2","-filter_threads","1",
                   "-i",MOVIE,"-map","0:v:0","-threads:v","1","-pix_fmt","rgb24","-f","rawvideo","pipe:1"],
                  stdout=sp.PIPE) as pipe:
        for i in range(FRAMES):
            raw=pipe.stdout.read(W*H*3)
            check(len(raw)==W*H*3,f"Decodare oprită la cadrul {i}")
            im=Image.frombytes("RGB",(W,H),raw)
            diff=ImageChops.difference(im.crop(area).convert("L"),reference)
            errors.append(ImageStat.Stat(diff).mean[0])
            check(errors[-1]<7,f"Marcaj diferit la cadrul {i}")
            if i in wanted or i in (0,494,495,539,540,644,645,725,726,899):
                im.save(BUILD/f"cadru-{i:03}.jpg",quality=95,subsampling=0)
                if i in wanted:
                    j=wanted.index(i)
                    contact.paste(im.resize((640,360),Image.Resampling.LANCZOS),(646*(j%3),366*(j//3)))
                rgb=BUILD/"rgb"/f"{i:04d}"
                if rgb.exists():
                    source=title(Image.frombytes("RGB",(W,H),rgb.read_bytes()),i/FPS)
                    mae=ImageStat.Stat(ImageChops.difference(source,im).convert("L")).mean[0]
                    check(mae<5,f"Imagine diferită de randare la cadrul {i}")
                    checks[i]=round(mae,3)
        check(not pipe.stdout.read(1) and pipe.wait()==0,"Flux video invalid")
    contact.save(BUILD/"atlas-cadre.png")
    return {"decoded_frames":len(errors),"worst_label_luma_mae":round(max(errors),3),
            "frame_luma_mae":checks}


def check_audio():
    # Match the decoded action cue to the frame on which A is selected.
    import numpy as np
    track=sp.check_output(["ffmpeg","-v","error","-xerror","-nostdin","-i",MOVIE,
                           "-map","0:a:0","-f","f32le","pipe:1"])
    data=np.frombuffer(track,dtype="<f4").reshape(-1,2)
    check(abs(len(data)-48000*SECONDS)<1024,"Număr greșit de eșantioane")
    event=int(21.5*48000)
    attack=np.max(abs(data[event:event+480]))
    background=np.max(abs(data[event-2400:event-96]))
    check(attack>5*background,"Gest sonor deplasat")
    check(np.max(abs(data))<1,"Vârf audio tăiat")
    return {"decoded_peak_dbfs":round(float(20*np.log10(np.max(abs(data)))),2),
            "operator_frame":event*FPS//48000}


def check_story():
    run("node","story.cjs")
    trace=json.loads((BUILD/"states.json").read_text())
    pre=next(s for s in trace if s["t"]==21.5)
    check([pre["A"],pre["B"]]==["primită","primită"],"Preluare afișată înainte de confirmare")
    end=trace[-1]
    check([end["A"],end["B"]]==["preluată","primită"],"Destinatar greșit")
    check(end["cases"]==[{"slot":0,"taken":True},{"slot":1,"taken":False}],"Caz suplimentar")
    html=(BUILD/"atlas.html").read_text()
    check("EXERCIȚIU · SIMULARE 3D" in html and "https://" not in html,"Resursă externă sau marcaj lipsă")
    offsets=json.loads(re.search(r"const offsets=(\[.*?\]);",html)[1])
    blob=gzip.decompress(base64.b64decode(re.search(r'const geometry="([^"]+)"',html)[1],validate=True))
    check(len(offsets)==9 and len(blob)==offsets[-1]*14,"Geometrie WebGL incompletă")
    return {"A":end["A"],"B":end["B"],"cases":len(end["cases"]),"chapters":len(offsets)-2}


if __name__=="__main__":
    if os.getpriority(os.PRIO_PROCESS,0)<12:
        os.setpriority(os.PRIO_PROCESS,0,12)
    result={**probe(),**check_story(),**check_audio(),**stills(),
            "sha256":hashlib.sha256(MOVIE.read_bytes()).hexdigest()}
    report=json.dumps(result,ensure_ascii=False,indent=2)
    (BUILD/"raport.json").write_text(report+"\n")
    print(report)
