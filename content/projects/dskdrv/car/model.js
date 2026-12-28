// DSKDRV: the dimensions of the car, a rough model in millimetres, kept apart so that each panel can be checked and changed on its own.
// X runs from nose to tail, Y out to the car's left (and, mirrored, to its right), Z up from the road.
// Panel bounds on a side are in [X, Z]; on the top in [X from, X to] with a width; disks, chips and keys are in layout.js.
(function (g) {
  'use strict';
  const M = {
    car: { length: 4400, width: 1704, height: 1430, wheelbase: 2620, nose: 60, tail: 4250, cabin: [1200, 3720], sill: 217 },
    wheels: [{ x: 790, z: 280, r: 280 }, { x: 3410, z: 280, r: 280 }],
    arch: 312,
    // height of the middle line, of the belt under the windows, and of the roof's edge, along the car: [X, Z]
    topZ: [[5,600],[60,862],[135,884],[282,902],[555,915],[967,928],[1261,940],[1653,1210],[1980,1351],[2307,1405],[2765,1436],[3092,1421],[3330,1375],[3720,1095],[3925,1082],[4194,1058],[4273,1046]],
    beltZ: [[5,560],[60,848],[135,872],[282,892],[555,906],[967,920],[1261,926],[1621,910],[2291,932],[3288,983],[3862,1058],[3988,1046],[4273,1046]],
    roofEdge: [[1261,926],[1653,1172],[1980,1310],[2307,1358],[2765,1367],[3092,1342],[3330,1262],[3720,1075]],
    // half the width along the car, at the belt and at the roof's edge: [X, Y]
    halfW: [[0, 620], [60, 800], [170, 846], [330, 848], [700, 848], [1400, 852], [3400, 852], [3900, 838], [4250, 800], [4400, 740]],
    edgeW: [[180, 610], [700, 700], [1200, 770], [1500, 690], [1900, 605], [2350, 600], [2900, 590], [3250, 575], [3790, 730], [4400, 660]],
    // the underside at the two ends: the nose, and the tail, which reaches no lower than the sides
    ends: { noseLow: 575, noseTo: 170, tailLow: 258, tailFrom: 3760, lampLow: 640, lampFrom: 4180 },
    // the bumpers in plan, from the middle of the car's end round to where they meet its flank: [X, Y]
    bumpers: {
      f: [[0, 0], [5, 300], [15, 520], [35, 680], [65, 780], [110, 835], [170, 850]],
      r: [[4365, 0], [4355, 420], [4332, 650], [4290, 776], [4230, 836], [4178, 852]]
    },
    // on the side, [X, Z]
    outline: [[5,575],[30,720],[60,862],[135,884],[282,902],[555,915],[967,928],[1261,940],[1653,1210],[1980,1351],[2307,1405],[2765,1436],[3092,1421],[3330,1375],[3720,1095],[3925,1085],[4194,1065],[4228,1021],[4273,951],[4279,674],[4358,636],[4374,454],[4323,375],[4178,334],[3722,280],[3670,452],[3618,513],[3566,550],[3514,574],[3462,588],[3410,592],[3358,588],[3306,574],[3254,550],[3202,513],[3150,452],[3098,280],[3010,214],[1189,214],[1102,280],[1050,452],[998,513],[946,550],[894,574],[842,588],[790,592],[738,588],[686,574],[634,550],[582,513],[530,452],[478,280],[219,132],[51,183],[5,296]],
    windows: [
      [[1366,926],[1686,1159],[1980,1298],[2176,1329],[2399,1332],[2291,926]],   // front door
      [[2418,926],[2517,1332],[2814,1339],[2978,1320],[3128,1257],[3079,926]],   // back door
      [[3144,1251],[3243,1162],[3278,1112],[3292,926],[3095,926]]    // quarter light behind the back door's division bar
    ],
    headLamp: [[70,610],[180,600],[215,660],[215,800],[175,852],[70,850]],
    tailLamp: [[4099,894],[4178,904],[4248,898],[4279,876],[4285,775],[4146,771],[4051,777],[4064,824]],
    tailAmber: [[4055,825],[4282,825],[4285,775],[4146,771],[4051,777]],
    // boxes [X from, Z from, X to, Z to]
    rubStrip: [1094,473,3010,529],
    handles: [[2026,740,2190,797], [3043,740,3210,797]],
    // the side mirrors stand in the front corner of the front window, inside its ring of keys and clear of every disk:
    // their shape from the side [X, Z], and the rounded housing in the round (its middle and half sizes)
    mirror: [[1415, 946], [1600, 946], [1632, 966], [1642, 1010], [1638, 1055], [1615, 1078], [1585, 1064], [1530, 1022], [1470, 980]],
    mirrorBody: { x: 1560, y: 905, z: 1015, rx: 80, ry: 105, rz: 66 },
    fuelDoor: [3486,680,3669,856],
    antenna: { x: 2060, y: 545, z: 1350, tip: [2540, 570, 1800] },
    // the hood lid from above, [Y, X]: it narrows and arcs towards the nose, and scoops back in the middle of its far edge for the wipers
    hoodLid: [[-735, 1205], [-420, 1180], [0, 1172], [420, 1180], [735, 1205], [735, 900], [722, 600], [704, 360], [668, 170], [600, 40], [-600, 40], [-668, 170], [-704, 360], [-722, 600], [-735, 900]],
    // the wipers as they rest, each from its pivot to its tip, [Y, X]
    wipers: [[[560, 1222], [-90, 1300]], [[-70, 1218], [-640, 1288]]],
    // each headlamp round its corner, [X, Y], from the flank to the grille
    lampRun: [[220, 858], [150, 852], [95, 822], [52, 745], [34, 640], [26, 500], [22, 355]],
    keycap: 30,                                        // the margin of keys round every pane
    screen: [[-575, 1900], [575, 1900], [735, 1205], [-735, 1205]],   // windscreen, [Y, X]
    // the rear window, [Y, X]: its foot bows, furthest back in the middle
    rearGlass: [[555, 3225], [-555, 3225]].concat([-690, -460, -230, 0, 230, 460, 690].map(y => [y, Math.round(3832 - 65 * (y / 690) ** 2)])),
    // the trunk lid: half its width, the back edge of its top, and how far forward each of the nine columns of disks sits
    trunk: { half: 632, back: 4240, gap: 40, forward: [55, 33, 20, 8, 0, 8, 20, 33, 55], side: 138.6 },
    // the front bumper, unrolled: boxes [u, v, width, height] on its 2140 x 690 sheet
    nose: { grille: [700, 112, 740, 112], lamp: [340, 6], plate: [918, 332, 304, 156], sideGrille: [155, 516, 400, 500] },
    // the face of the trunk, in the pixels of the photograph from behind: [x0, y0, x1, y1]
    tail: { lamps: [[30, 738, 212, 826], [800, 738, 980, 826]], plate: [398, 742, 600, 848] },
    // the panels, numbered as they lie flat seen from above, nose up: top to bottom, left to right
    panels: [
      { n: 1, name: 'Front bumper', src: ['fbumper'] },
      { n: 2, name: 'Left hood side', side: 'L', bounds: [[210,1525],[1281,1525],[1281,876],[1248,800],[1222,674],[1225,517],[1238,186],[210,186]] },
      { n: 3, name: 'Hood', src: ['hood'], x: [25, 1205], width: 1700 },
      { n: 4, name: 'Right hood side', side: 'R', like: 2 },
      { n: 5, name: 'Left front door', side: 'L', bounds: [[1281,1525],[2291,1525],[2291,186],[1238,186],[1225,517],[1222,674],[1248,800],[1281,876]] },
      { n: 6, name: 'Roof and glass', src: ['windscreen', 'roof', 'rearwindow'], x: [1200, 3720], width: 1500 },
      { n: 7, name: 'Right front door', side: 'R', like: 5 },
      { n: 8, name: 'Left back door', side: 'L', bounds: [[2291,1525],[3174,1525],[3174,1323],[3265,1194],[3305,1084],[3311,910],[3295,753],[3259,680],[3161,630],[3072,554],[3020,454],[3010,186],[2291,186]] },
      { n: 9, name: 'Right back door', side: 'R', like: 8 },
      { n: 10, name: 'Left trunk side', side: 'L', bounds: [[3174,1525],[4374,1525],[4374,186],[3010,186],[3020,454],[3072,554],[3161,630],[3259,680],[3295,753],[3311,910],[3305,1084],[3265,1194],[3174,1323]] },
      { n: 11, name: 'Trunk top', src: ['trunktop'], x: [3790, 4270], width: 1400 },
      { n: 12, name: 'Right trunk side', side: 'R', like: 10 },
      { n: 13, name: 'Trunk back', src: ['trunkback'] },
      { n: 14, name: 'Rear bumper', src: ['rbumper'] },
      { n: 15, name: 'Hubcaps', src: ['hubcaps'] }
    ]
  };
  if (typeof module !== 'undefined') module.exports = M; else g.DSK_MODEL = M;
})(this);
