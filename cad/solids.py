"""Expresii analitice Open CASCADE. Unitatea STEP este milimetrul."""

import re
from math import asin, dist
from pathlib import Path

from OCP.Bnd import Bnd_Box
from OCP.BRepBndLib import BRepBndLib
from OCP.BRepBuilderAPI import (
    BRepBuilderAPI_MakeEdge,
    BRepBuilderAPI_MakeFace,
    BRepBuilderAPI_MakePolygon,
    BRepBuilderAPI_MakeWire,
)
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.BRepGProp import BRepGProp
from OCP.BRepPrimAPI import (
    BRepPrimAPI_MakeBox,
    BRepPrimAPI_MakeCylinder,
    BRepPrimAPI_MakePrism,
    BRepPrimAPI_MakeSphere,
    BRepPrimAPI_MakeTorus,
)
from OCP.gp import gp_Ax2, gp_Circ, gp_Dir, gp_Pnt, gp_Vec
from OCP.GProp import GProp_GProps
from OCP.IFSelect import IFSelect_RetDone
from OCP.Quantity import Quantity_Color, Quantity_TOC_sRGB
from OCP.STEPCAFControl import STEPCAFControl_Writer
from OCP.STEPControl import STEPControl_Reader
from OCP.TCollection import TCollection_ExtendedString
from OCP.TDataStd import TDataStd_Name
from OCP.TDocStd import TDocStd_Document
from OCP.TopAbs import TopAbs_SOLID
from OCP.TopExp import TopExp_Explorer
from OCP.TopLoc import TopLoc_Location
from OCP.XCAFDoc import XCAFDoc_ColorType, XCAFDoc_DocumentTool

from .model import box_corners

MM = 1000


def point(x, z, h):
    return gp_Pnt(x * MM, -z * MM, h * MM)


def polygon_wire(points):
    wire = BRepBuilderAPI_MakePolygon()
    for xyz in points:
        wire.Add(point(*xyz))
    wire.Close()
    return wire.Wire()


def slab(points, height):
    face = BRepBuilderAPI_MakeFace(polygon_wire(points)).Face()
    return BRepPrimAPI_MakePrism(face, gp_Vec(0, 0, height * MM)).Shape()


def prism(points, h, height):
    return slab([(x, z, h) for x, z in points], height)


def solid(p):
    match p.kind:
        case "box":
            x, z, h, w, d, height, yaw = p.args
            if yaw == 0:
                return BRepPrimAPI_MakeBox(
                    point(x - w / 2, z + d / 2, h), w * MM, d * MM, height * MM
                ).Shape()
            return prism(box_corners(x, z, w, d, yaw), h, height)
        case "ring":
            x, z, h, outer, inner, thickness = p.args
            plane = gp_Ax2(point(x, z, h), gp_Dir(0, 0, 1))

            def loop(radius):
                edge = BRepBuilderAPI_MakeEdge(gp_Circ(plane, radius * MM)).Edge()
                return BRepBuilderAPI_MakeWire(edge).Wire()

            face = BRepBuilderAPI_MakeFace(loop(outer))
            hole = loop(inner)
            hole.Reverse()
            face.Add(hole)
            return BRepPrimAPI_MakePrism(face.Face(), gp_Vec(0, 0, thickness * MM)).Shape()
        case "cylinder":
            x, z, h, r, height = p.args
            return BRepPrimAPI_MakeCylinder(
                gp_Ax2(point(x, z, h), gp_Dir(0, 0, 1)), r * MM, height * MM
            ).Shape()
        case "beam":
            a, b, r = p.args
            axis = gp_Ax2(point(*a), gp_Dir(gp_Vec(point(*a), point(*b))))
            return BRepPrimAPI_MakeCylinder(axis, r * MM, dist(a, b) * MM).Shape()
        case "panel":
            return slab(*p.args)
        case "perforated":
            outer, holes, h, depth = p.args

            def horizontal(loop):
                return polygon_wire((x, z, h) for x, z in loop)

            face = BRepBuilderAPI_MakeFace(horizontal(outer))
            for hole in holes:
                face.Add(horizontal(hole))
            return BRepPrimAPI_MakePrism(face.Face(), gp_Vec(0, 0, depth * MM)).Shape()
        case "prism":
            return prism(*p.args)
        case "sphere":
            x, z, h, r, low, high = p.args
            return BRepPrimAPI_MakeSphere(point(x, z, h), r * MM, asin(low), asin(high)).Shape()
        case "hoop":
            c, r, t, (nx, nz, nh) = p.args
            return BRepPrimAPI_MakeTorus(gp_Ax2(point(*c), gp_Dir(nx, -nz, nh)), r * MM, t * MM).Shape()
        case _:
            raise ValueError(p.kind)


def label(node, text):
    TDataStd_Name.Set_s(node, TCollection_ExtendedString(text, True))


def bounds(shape):
    box = Bnd_Box()
    BRepBndLib.AddOptimal_s(shape, box, False, False)
    return [*box.CornerMin().Coord(), *box.CornerMax().Coord()]


def save_step(groups, path):
    doc = TDocStd_Document(TCollection_ExtendedString("XmlXCAF"))
    shapes = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
    colors = XCAFDoc_DocumentTool.ColorTool_s(doc.Main())
    root = shapes.NewShape()
    label(root, "VOOST / " + Path(path).stem + " / STUDY MODEL")
    count = 0
    for g in groups:
        node = shapes.NewShape()
        label(node, g.id)
        for i, p in enumerate(g.parts, 1):
            shape = solid(p)
            if shape.IsNull() or shape.ShapeType() != TopAbs_SOLID or not BRepCheck_Analyzer(shape).IsValid():
                raise ValueError((g.id, i, p))
            tag = shapes.AddShape(shape, False)
            label(tag, f"{g.id}.{i:03d}")
            rgb = [int(p.color[j : j + 2], 16) / 255 for j in (1, 3, 5)]
            colors.SetColor(tag, Quantity_Color(*rgb, Quantity_TOC_sRGB), XCAFDoc_ColorType.XCAFDoc_ColorGen)
            component = shapes.AddComponent(node, tag, TopLoc_Location())
            label(component, f"{g.id}.{i:03d}")
            count += 1
        label(shapes.AddComponent(root, node, TopLoc_Location()), g.id)
    shapes.UpdateAssemblies()
    writer = STEPCAFControl_Writer()
    writer.SetColorMode(True)
    writer.SetNameMode(True)
    if not writer.Transfer(doc) or writer.Write(str(path)) != IFSelect_RetDone:
        raise OSError(path)
    labels = {g.id for g in groups}
    labels.update(f"{g.id}.{i:03d}" for g in groups for i in range(1, len(g.parts) + 1))
    with Path(path).open("rb") as stream:
        actual = {
            match[1].decode()
            for line in stream
            if (match := re.search(rb" PRODUCT\(\s*'([a-z0-9.-]+)'", line))
        }
    if actual != labels:
        raise ValueError(f"Identificatori STEP modificați {sorted(actual ^ labels)[:4]}")
    return {
        "solids": count,
        "groups": len(groups),
        "labels": len(labels),
        "bounds_mm": bounds(shapes.GetShape_s(root)),
    }


def inspect_step(path, expected):
    reader = STEPControl_Reader()
    if reader.ReadFile(str(path)) != IFSelect_RetDone or not reader.TransferRoots():
        raise ValueError(path)
    shape = reader.OneShape()
    actual = bounds(shape)
    delta = max(abs(a - b) for a, b in zip(actual, expected["bounds_mm"], strict=True))
    it, count = TopExp_Explorer(shape, TopAbs_SOLID), 0
    smallest = float("inf")
    while it.More():
        if not BRepCheck_Analyzer(it.Current()).IsValid():
            raise ValueError(f"Solid invalid după import {path} la {count + 1}")
        props = GProp_GProps()
        BRepGProp.VolumeProperties_s(it.Current(), props)
        if not props.Mass() > 0:
            raise ValueError(f"Volum nul sau negativ {path} la {count + 1}")
        smallest = min(smallest, props.Mass())
        count += 1
        it.Next()
    if count != expected["solids"] or delta > 0.01:
        raise ValueError((path, count, actual, expected))
    return {"solids": count, "min_volume_mm3": smallest, "bounds_mm": actual, "max_bounds_error_mm": delta}
