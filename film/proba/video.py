"""Exportul imaginii, fără server, browser, dispozitive sau acces la rețea."""
import subprocess
from cadre import BUILD, HERE, W, H, FPS, SECONDS, render


def encode():
    cmd = [
        'ffmpeg', '-v', 'error', '-nostdin', '-y', '-filter_threads', '1',
        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-video_size', f'{W}x{H}',
        '-framerate', str(FPS), '-i', 'pipe:0',
        '-vf', 'scale=iw:ih:out_color_matrix=bt709:out_range=tv,format=yuv420p',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '15', '-threads', '2',
        '-profile:v', 'high', '-level:v', '4.1', '-g', str(2*FPS),
        '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
        '-an', str(BUILD/'imagine.mp4')
    ]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
        for i in range(FPS*SECONDS):
            if i % (FPS*2) == 0:
                print(f'Imagine {i // FPS:02d}/{SECONDS} s', flush=True)
            frame = render(i)
            if i == 2*FPS:
                frame.save(HERE/'poster.jpg', quality=97, subsampling=0)
            encoder.stdin.write(frame.tobytes())
        encoder.stdin.close()
        if encoder.wait():
            raise SystemExit('Exportul imaginii s-a oprit.')


if __name__ == '__main__':
    encode()
