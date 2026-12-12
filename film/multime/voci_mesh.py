"""Duble de legătură pentru filmul despre releul SOS."""
from pathlib import Path
import voci_juriu

extra={
 'sosire':'Mai întâi, pe telefonul tău apare o veste. Alerta a ajuns la dispecerat.',
 'inapoi':'Acum, confirmarea lui face drumul înapoi, prin mulțime.',
 'ramai':'Și tu n-ai plecat nicio clipă de lângă el.'
}
def dubla(k):
    return Path('build/mesh/duble') if k in extra else voci_juriu.dubla(k)
if __name__=='__main__':
    voci_juriu.record(extra,dubla,9077)
