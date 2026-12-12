"""Reunește numai sunetele proprii folosite în montaj și timpii replicilor."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from voci import dubla,script,effects
import sys,os
folder=Path('build')
if os.getenv('JURIU')=='1':
    from muzica_juriu import dubla,starts as script,folder
p=Path(sys.argv[1])/('Sunet-Raman-cu-tine-60s.zip' if folder.name=='juriu' else 'Sunet-Raman-cu-tine.zip')
with ZipFile(p,'w',compression=ZIP_DEFLATED,compresslevel=5) as z:
    for k in [*script,*effects]:
        src=dubla(k)/(k+'.wav')
        z.write(src)
        if k in script:z.write(src.with_suffix('.json'))
    for src in ['master.wav','voci.wav','efecte.wav','partitura.wav','replici.json']:
        z.write(folder/src)
with ZipFile(p) as z:
    assert z.testzip() is None
print(p.name,p.stat().st_size)
