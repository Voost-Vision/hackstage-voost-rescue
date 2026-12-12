"""Arhive locale ale decorului. Din directorul festival, după generare și commit."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

BUILD = Path('build')
FULL = BUILD / 'Voost-Rescue-Mesh-Studio-3D-decor-2026.zip'
LITE = BUILD / 'Voost-Studio-3D-offline.zip'
ARTIFACTS = """
    lumina.html comparatie.png decor.glb parc.glb geometry.json glb-validation.json glb-validation-parc.json
    reimport.json studio.jpg studio-panou.jpg studio-ansamblu.jpg mobil-ansamblu.jpg mobil.jpg
    mobil-panou.jpg festival.jpg vedere.jpg parc.jpg scena.jpg roata.jpg arena-noapte.jpg standuri.jpg
    test.webm test-cadru.png test-regie.json probe.json extins-sheet.jpg
    optica/ui-fileu.jpg optica/ui-martor.jpg optica/ui-mobil.jpg
    exercitiu/primire.jpg exercitiu/selectiv.jpg exercitiu/medical.jpg exercitiu/securitate.jpg
    exercitiu/mobil-parc.jpg exercitiu/fara-relee.jpg exercitiu/festival.jpg
    exercitiu/primire.json exercitiu/selectiv.json exercitiu/manual.json
""".split()
CLIPS = ('survol','parc','survol-mic','parc-mic')

def command(*args):
    return subprocess.check_output(args, encoding='utf8').strip()

def checked(path):
    if (path.is_absolute() or '..' in path.parts or path.resolve()!=Path.cwd()/path
            or not path.is_file() or path.name.startswith('.') or 'node_modules' in path.parts):
        raise ValueError(f'Fișier în afara selecției locale · {path}')
    return path

def selection():
    root = Path(__file__).resolve().parent
    if root!=Path.cwd() or root.name!='festival':
        raise ValueError('Rulează din directorul festival.')
    if command('git','status','--porcelain','--untracked-files=normal','--','.'):
        raise ValueError('Verifică și înregistrează modificările locale din festival înaintea arhivării.')
    sources=[Path(item) for item in command('git','ls-files','-z','--','.').split('\0') if item]
    for path in sources:
        if path.suffix not in {'.js','.mjs','.py','.sh','.json','.md','.html','.css','.csv','.jsonc','.jpg'} and path!=Path('publicare/_headers'):
            raise ValueError(f'Tip de fișier neverificat · {path}')
    files=sources+[BUILD/name for name in ARTIFACTS]
    views=json.loads(command('node','--input-type=module','-e',
        "import {places} from './paths.js';console.log(JSON.stringify(places.flatMap(a=>a[1].map(s=>s[0]))))"))
    assert len(views)==len(set(views))==67
    files.extend(BUILD/'extins'/(key+'.jpg') for key in views)
    report=json.loads((BUILD/'probe.json').read_text())
    assert set(report)==set(CLIPS)
    for name in CLIPS:
        clip=BUILD/(name+'.mp4')
        digest=sha256(checked(clip).read_bytes()).hexdigest()
        assert digest==report[name]['sha256']
        index=checked(Path(report[name]['index']))
        directory=index.parent
        assert index.name=='index.csv' and directory.parent==BUILD
        assert directory.name.startswith('cadre-'+digest[:12]+'-')
        sheets=sorted(directory.glob('plansa-[0-9][0-9].png'))
        assert sheets and digest in (directory/'fisa.md').read_text()
        files.extend([clip,BUILD/('proba-'+name+'.jpg'),index,directory/'fisa.md',*sheets])
    assert len(set(files))==len(files)
    return [checked(p) for p in files]

def archive():
    paths=selection()
    rev=command('git','rev-parse','HEAD')
    html=checked(BUILD/'publicare/site/public/index.html').read_bytes()
    approved=json.loads(Path('publicare/aprobat.json').read_text())
    assert sha256(html).hexdigest()==approved['public/index.html']
    with ZipFile(LITE.with_suffix('.tmp'),'w',compression=ZIP_DEFLATED,compresslevel=9) as z:
        z.writestr('Voost-Studio-3D.html',html)
    with ZipFile(LITE.with_suffix('.tmp')) as z:
        assert z.testzip() is None and z.read('Voost-Studio-3D.html')==html
    LITE.with_suffix('.tmp').replace(LITE)
    manifest=[]
    with ZipFile(FULL.with_suffix('.tmp'),'w',compression=ZIP_DEFLATED,compresslevel=2) as z:
        for path in paths:
            blob=path.read_bytes()
            manifest.append(sha256(blob).hexdigest()+'  '+path.as_posix()+'\n')
            raw=path.suffix in {'.mp4','.webm','.png','.jpg'}
            z.writestr('festival/'+path.as_posix(),blob,compress_type=ZIP_STORED if raw else ZIP_DEFLATED)
        z.writestr('festival/SHA256SUMS.txt',''.join(manifest))
        z.writestr('festival/REVIZIE.txt','Voost Rescue Mesh · Exercițiu · Reconstrucție 3D · Fără date radio\n'+rev+'\n')
    with ZipFile(FULL.with_suffix('.tmp')) as z:
        assert len(z.namelist())==len(paths)+2 and z.testzip() is None
        for line in manifest:
            digest,rel=line.rstrip().split('  ',1)
            assert sha256(z.read('festival/'+rel)).hexdigest()==digest
    FULL.with_suffix('.tmp').replace(FULL)
    print(rev,len(paths)+2,'fișiere în arhiva integrală')
    for out in (LITE,FULL):
        print(out,out.stat().st_size,'octeți')

if __name__=='__main__':
    archive()
