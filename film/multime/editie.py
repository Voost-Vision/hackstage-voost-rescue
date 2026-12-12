"""Aceleași opțiuni de montaj ca la randare."""
from pathlib import Path
import os

mesh=os.getenv('MESH')=='1'
original=os.getenv('MESH')=='2'
jury=mesh or (not original and os.getenv('JURIU')=='1')
folder=Path('build/mesh' if mesh else 'build/film' if original else 'build/juriu' if jury else 'build')
duration=64.5 if original else 60 if jury else 84
name=('Voost-Rescue-Mesh-60s' if mesh else 'Voost-Rescue-Mesh-64s5' if original
      else 'Voost-Raman-cu-tine-60s' if jury else 'Voost-Raman-cu-tine')
long_lines=('liceu','seara','singur','daca','imagine','aici','sos','mesh','primita','operator','raspuns',
            'persoana','raman','final')
