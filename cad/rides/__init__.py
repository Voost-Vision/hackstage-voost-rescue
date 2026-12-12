"""Atracții comune decorurilor Beach, Please! și NIBIRU 2026, în metri."""

from .common import FLOOR, part
from .machines import bumper_cars, carousel, pendulum, plazas
from .playground import climbing, inflatables, low_games, shade_court
from .slides import flumes, pink_slides
from .vr import vr
from .wheel import wheel


def build(s):
    ground = part(s, "pavaje", "Pavajele celor trei zone de atracții",
                  "rides/index.js · cele trei suprafețe comune")
    for x, z, w, d in ((-135, -72, 140, 54), (-144.5, -147, 109, 86), (188.5, 121.5, 117, 123)):
        ground.box(x, z, 0, w, d, FLOOR, "#beb5ab")
    wheel(s)
    plazas(s)
    pendulum(s)
    carousel(s)
    bumper_cars(s)
    inflatables(s)
    low_games(s)
    climbing(s)
    shade_court(s)
    flumes(s)
    pink_slides(s)
    vr(s)
