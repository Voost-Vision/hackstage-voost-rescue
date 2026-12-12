"""Decor comun Beach, Please! și NIBIRU 2026, în metri (X, Z, înălțime)."""

from .brewery import brewery
from .grounds import camping, parking, terminal
from .perimeter import enclosure, market
from .swings import swings


def build(s):
    """Înregistrează grupurile direct în scena CAD, înainte de georeferențiere."""
    enclosure(s)
    market(s)
    brewery(s)
    parking(s)
    terminal(s)
    camping(s)
    swings(s)
