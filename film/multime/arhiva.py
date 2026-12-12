"""Reunește numai sunetele proprii folosite în montaj și timpii replicilor."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from voci import dubla,script,effects
import sys
from editie import mesh,original,jury,folder,long_lines
if mesh:
    from muzica_mesh import dubla,starts as script
elif jury:
    from muzica_juriu import dubla,starts as script
elif original:
    script=long_lines
if mesh or original:effects=[k for k in effects if k!='rotor']
archive='Sunet-Rescue-Mesh-60s.zip' if mesh else 'Sunet-Rescue-Mesh-64s5.zip' if original else 'Sunet-Raman-cu-tine-60s.zip' if jury else 'Sunet-Raman-cu-tine.zip'
p=Path(sys.argv[1])/archive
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
