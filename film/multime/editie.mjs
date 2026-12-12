// Păstrează cadrele celor patru montaje în directoare independente.
export const mesh=process.env.MESH==='1'
export const original=process.env.MESH==='2'
export const jury=mesh||(!original&&process.env.JURIU==='1')
export const out=mesh?'build/mesh':original?'build/film':jury?'build/juriu':'build'
export const count=original?1548:jury?1440:2016
export const clockFrame=i=>original&&i>=49*24?i+468:i
