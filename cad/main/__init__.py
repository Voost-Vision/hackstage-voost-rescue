"""Scena temporară Beach, Please! 2026 în grila studioului, în metri."""

from . import _audience, _stage
from ._parts import AXIS


def build(s):
    """Înregistrează piesele detașabile ale ediției de festival."""
    def group(key, name, confidence, source):
        return s.group("main-" + key, name, "festival", confidence, source)

    _audience.floor(group("sol", "Peluză, rond și podea de concert", "photo", "F1 02:44 · F2 05:38"))
    _stage.deck(group("scena", "Scenă, pupitru și acoperiș", "estimate", "d233936 · stage.js"))
    _stage.fronton(group("fronton", "Triunghi înclinat și suspensii", "photo", "A și B · facade.js"))
    _stage.screens(
        group("led-portret", "Patru ecrane verticale", "photo", "A și B · facade.js"),
        group("led-fundal", "Fundal și benzi LED la bază", "estimate", "d233936 · screens.js"),
        group("rame-led", "Casete și tiranți pentru ecrane", "estimate", "d233936 · screens.js"),
    )
    _audience.runway(group("podium", "Pasarelă, octogon și scară", "photo", "B · F2 58:19"))
    _audience.fences(group("bariere", "Bariere cu treceri la regie", "estimate", "F1 05:48 · audience.js"))
    _audience.booth(group("regie", "Regie de sunet și lumini", "photo", "F1 02:44 · F2 05:38"))
    for sign, side in ((-1, "vest"), (1, "est")):
        _stage.wing(group("aripa-" + side, "Aripă de " + side, "photo", "A și B · facade.js"), sign)
        _audience.stand(
            group("tribuna-" + side, "Tribună de " + side, "estimate", "d233936 · audience.js"),
            AXIS + sign * 95, sign,
        )
        for z, row in ((20, "nord"), (122, "sud")):
            corner = row + "-" + side
            _audience.tower(
                group("turn-" + corner, "Turn de sunet " + corner, "estimate", "F2 05:38 · index.js"),
                AXIS + sign * 88, z,
            )
