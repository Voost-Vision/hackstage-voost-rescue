// Exercițiu · Reconstrucție 3D. Citiri proprii în pixeli nativi, fără imagini.
// Legenda, proveniența și ipotezele sunt în CALIBRARE.md.
const aripi = ['L1OT','L1OB','R1OT','R1OB','L2OT','L2OB','R2OT','R2OB']
const portal = ['LPOT','LPOB','LPIB','RPOT','RPOB','RPIB']

export const frames = [
  {
    name: 'Nebula X', scene: 'arena', width: 1600, height: 1066, eye: 1.8,
    start: [-7,70,5,-1,0], anchors: aripi,
    points: {
      L1OT: [25,408], L1OB: [26,461], R1OT: [1517,422], R1OB: [1516,471],
      L2OT: [225,345], L2OB: [225,395], R2OT: [1349,359], R2OB: [1348,406],
      L2KT: [529,348], L2KB: [530,397], R2KT: [1076,355], R2KB: [1075,403],
      L1KT: [524,412], L1KB: [523,463], R1KT: [1086,418], R1KB: [1084,467],
      L2IT: [580,388], L2IB: [580,425], R2IT: [1006,393], R2IB: [1006,427],
      L1IT: [580,444], L1IB: [580,481], R1IT: [1006,446], R1IB: [1006,482],
      DL: 655, DR: 933, DT: 229, CL: 581,
      CR: 1006, CT: 190
    }
  },
  {
    name: 'Retrograde', scene: 'arena', width: 1600, height: 1198, eye: 22,
    start: [36,100,-20,18,0], anchors: aripi,
    points: {
      L1OT: [385,326], L1OB: [388,357], R1OT: [1350,370], R1OB: [1345,409],
      L2OT: [477,287], L2OB: [478,317], R2OT: [1219,309], R2OB: [1216,345],
      L2KT: [641,291], L2KB: [640,323], R2KT: [996,301], R2KB: [995,338],
      L1KT: [634,337], L1KB: [633,367], R1KT: [990,353], R1KB: [989,390],
      L0KT: [615,394], L0KB: [614,428], R0KT: [978,418], R0KB: [977,455],
      L1IT: [705,328], L1IB: [705,355], DL: 753, DR: 962,
      DT: 160, DB: 382, CL: 705, CR: 1000,
      CT: 124
    }
  },
  {
    name: 'Rock Days', scene: 'arena', width: 1600, height: 1198, eye: 14,
    start: [31,75,-21,14,0], anchors: aripi,
    points: {
      L1OT: [252,340], L1OB: [254,377], R1OT: [1492,346], R1OB: [1486,399],
      L2OT: [359,287], L2OB: [360,325], R2OT: [1305,272], R2OB: [1303,325],
      L0OT: [125,400], L0OB: [128,436], DL: 705, DR: 960,
      DT: 130, DB: 410, CL: 648, CR: 1020,
      CT: 87
    }
  },
  {
    name: 'Front', scene: 'arena', width: 2100, height: 900, eye: 1.8,
    start: [2,75,-2,-6,0], anchors: aripi,
    points: {
      L1OT: [187,460], L1OB: [181,517], R1OT: [1984,464], R1OB: [1991,523],
      L2OT: [402,386], L2OB: [399,442], R2OT: [1751,387], R2OB: [1756,444],
      L2KT: [739,386], R2KT: [1402,386], L0KT: [695,558], L0KB: [693,623],
      R0KT: [1442,563], R0KB: [1444,628], DL: 899, DR: 1238,
      DT: 245, CL: 809, CR: 1336, CT: 196
    }
  },
  {
    name: 'Arena 00:06', scene: 'arena', width: 1080, height: 1080, eye: 3.5,
    start: [20,47,-22,14,-3], anchors: ['L1OT','L1OB','L2OT','L2OB','L2KT','L2KB','R2KT','R2KB','L1KT','L1KB','R1KT','R1KB'],
    points: {
      L1OT: [80,245], L1OB: [82,280], L2OT: [161,189], L2OB: [169,227],
      L2KT: [350,167], L2KB: [347,210], R2KT: [828,107], R2KB: [820,161],
      L1KT: [344,222], L1KB: [339,262], R1KT: [840,173], R1KB: [839,225],
      L2IT: [428,195], L2IB: [425,223], R2IT: [768,163], R2IB: [770,192],
      L1IT: [438,240], L1IB: [433,264], R1IT: [764,213], R1IB: [765,241],
      DL: 481, DR: 700, DT: 37
    }
  },
  {
    name: 'Promenada', scene: 'central', width: 1400, height: 1048, eye: 12,
    start: [-30,92,18,10,0], anchors: portal,
    points: {
      LPOT: [562,189], LPOB: [564,431], LPIB: [584,431], RPOT: [824,211],
      RPOB: [820,422], RPIB: [808,422], LSOT: [419,236], LSIT: [437,236],
      LSOB: [422,354], LSIB: [440,354], RSOT: [881,260], RSIT: [873,260],
      RSOB: [878,356], RSIB: [869,356], LMOT: [412,382], LMIT: [520,382],
      LMOB: [413,433], LMIB: [520,430], RMOT: [903,379], RMIT: [830,380],
      RMOB: [902,418], RMIB: [830,420], LA: [592,278], RA: [777,286]
    },
    curve: [[595,266],[600,260],[610,252],[620,246],[630,242],[640,239],[650,237],[660,236],[670,235],[680,235],[700,236],[710,237],[720,239],[730,242],[740,246],[750,251],[760,259],[770,275]]
  },
  {
    name: 'Centrală 00:09', scene: 'central', width: 1080, height: 1080, eye: 1.7,
    start: [13,20,-30,-24,0], anchors: portal,
    points: {
      LPOT: [254,352], RPOT: [928,82], LPOB: [187,877], LPIB: [229,877],
      RPIB: [974,846], RPOB: [1070,843], LMOT: [59,782], LMOB: [38,889]
    },
    curve: [[420,424],[540,360],[600,336],[660,322],[720,316]]
  }
]
