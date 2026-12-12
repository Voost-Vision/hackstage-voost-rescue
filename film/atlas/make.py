"""Repeatable local production of the film, the poster and the stills."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import os
import subprocess as sp
import sys
import time
import zipfile

from PIL import Image
from printwork import create
from titles import title

ROOT=Path(__file__).resolve().parent
os.chdir(ROOT)
os.environ["OPENBLAS_NUM_THREADS"]="1"
W,H,FPS,SECONDS=1440,810,30,30
FRAMES=FPS*SECONDS
BUILD=Path("build")
MOVIE=BUILD/"voost-atlas.mp4"


def run(*cmd):
    sp.run([str(s) for s in cmd],check=True)


def prep():
    BUILD.mkdir(exist_ok=True)
    run("node","story.cjs")
    create()
    run("g++","-Wall","-Wextra","-std=c++17","-O3","-march=native","atlas.cpp","-o","build/atlas")
    run("python3","audio/score.py","build/score.wav")
    run("python3","audio/check.py","build/score.wav")


def frames(items,w,h,aa):
    with sp.Popen(["build/atlas",str(w),str(h),str(aa)],stdin=sp.PIPE,stdout=sp.PIPE) as engine:
        for i in items:
            engine.stdin.write(f"{i}\n".encode())
            engine.stdin.flush()
            frame=engine.stdout.read(w*h*3)
            if len(frame)!=w*h*3:
                raise RuntimeError(f"Cadru incomplet la {i}")
            yield Image.frombytes("RGB",(w,h),frame)
        engine.stdin.close()
        if engine.wait()!=0:
            raise RuntimeError("Randare întreruptă")


def photo():
    t=28.74
    image,=frames([t],1920,1080,2)
    title(image,t).save("poster.jpg",quality=96,subsampling=0,optimize=True)


def movie_frames():
    started=time.monotonic()
    (BUILD/"rgb").mkdir(exist_ok=True)
    def worker(j):
        indexes=range(j,FRAMES,3)
        for i,im in zip(indexes,frames((i/FPS for i in indexes),W,H,2),strict=True):
            (BUILD/"rgb"/f"{i:04d}").write_bytes(im.tobytes())
            if i%60==0:
                print(f"{i}/{FRAMES} · {time.monotonic()-started:.1f} s",flush=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(worker,range(3)))


def encode():
    out=BUILD/"atlas-part.mp4"
    cmd=["ffmpeg","-v","warning","-nostdin","-y","-filter_threads","1",
         "-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","pipe:0",
         "-i","build/score.wav","-vf","scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
         "-c:v","libx264","-threads:v","3","-preset","fast","-crf","15","-profile:v","high",
         "-colorspace","bt709","-color_trc","bt709","-color_primaries","bt709",
         "-c:a","aac","-b:a","224k","-movflags","+faststart","-metadata",
         "title=Voost Rescue Mesh · EXERCIȚIU · SIMULARE 3D",str(out)]
    with sp.Popen(cmd, stdin=sp.PIPE) as ffmpeg:
        for i in range(FRAMES):
            raw=(BUILD/"rgb"/f"{i:04d}").read_bytes()
            im=Image.frombytes("RGB",(W,H),raw)
            ffmpeg.stdin.write(title(im,i/FPS).tobytes())
        ffmpeg.stdin.close()
        if ffmpeg.wait()!=0:
            raise RuntimeError("Codarea a eșuat")
    out.replace(MOVIE)


def orbit():
    run("python3","explore.py")


def verify():
    run("python3","verify.py")
    with zipfile.ZipFile(BUILD/"atlas-prezentare.zip","w") as archive:
        for path in (MOVIE,BUILD/"atlas.html",BUILD/"atlas-cadre.png",Path("poster.jpg")):
            archive.write(path,path.name)
    with zipfile.ZipFile(BUILD/"atlas-prezentare.zip") as archive:
        if archive.testzip() is not None:
            raise RuntimeError("Arhivă deteriorată")


if __name__=="__main__":
    if os.getpriority(os.PRIO_PROCESS,0)<12:
        os.setpriority(os.PRIO_PROCESS,0,12)
    tasks={"prep":prep,"poster":photo,"frames":movie_frames,"encode":encode,
           "orbit":orbit,"verify":verify}
    for task in sys.argv[1:] or tasks:
        tasks[task]()
