# Builds reference trajectories with py-ballisticcalc for the app's test suite.
import json, sys, math
from py_ballisticcalc import (Ammo, Atmo, Calculator, DragModel, Shot, Weapon, Wind,
    TableG1, TableG7, TableRA4)
from py_ballisticcalc.unit import Distance, Velocity, Weight, Temperature, Pressure, Angular, Unit

GA = [[0,0.250],[0.1,0.235],[0.2,0.221],[0.3,0.207],[0.4,0.196],[0.5,0.189],[0.6,0.189],[0.7,0.202],[0.8,0.241],[0.9,0.329],[1.0,0.488],[1.1,0.597],[1.2,0.649],[1.3,0.669],[1.4,0.672],[1.5,0.667],[1.6,0.657],[1.7,0.644],[1.8,0.630],[1.9,0.616],[2.0,0.602],[2.1,0.589],[2.2,0.577],[2.3,0.566],[2.4,0.556],[2.5,0.548],[2.6,0.540],[2.7,0.534],[2.8,0.529],[2.9,0.524],[3.0,0.521],[3.1,0.521],[3.2,0.517],[3.3,0.514],[3.4,0.510],[3.5,0.507],[3.6,0.503]]
TABLES = {'G1': TableG1, 'G7': TableG7, 'RA4': TableRA4, 'GA': [{'Mach': m, 'CD': c} for m, c in GA]}

cases = [
 dict(id='GA-jsb-std', model='GA', bc=0.030, v0=275, gr=15.89, h=0.05, zero=20, tC=15, hPa=1013.25, rh=0, wind=0, wdir=0, angle=0, maxR=100),
 dict(id='G1-pellet-highalt', model='G1', bc=0.025, v0=240, gr=14.3, h=0.045, zero=25, tC=20, hPa=856, rh=0, wind=0, wdir=0, angle=0, maxR=80),
 dict(id='G1-slug-wind', model='G1', bc=0.100, v0=290, gr=25.0, h=0.055, zero=30, tC=10, hPa=870, rh=0, wind=4, wdir=90, angle=0, maxR=150),
 dict(id='G7-slug', model='G7', bc=0.050, v0=300, gr=30.0, h=0.05, zero=40, tC=25, hPa=1000, rh=0, wind=3, wdir=270, angle=0, maxR=150),
 dict(id='RA4-slug', model='RA4', bc=0.120, v0=320, gr=34.0, h=0.05, zero=50, tC=15, hPa=950, rh=0, wind=0, wdir=0, angle=0, maxR=150),
 dict(id='GA-humid-hot', model='GA', bc=0.034, v0=262, gr=18.13, h=0.052, zero=20, tC=30, hPa=850, rh=50, wind=2, wdir=60, angle=0, maxR=80),
 dict(id='GA-uphill30', model='GA', bc=0.030, v0=275, gr=15.89, h=0.05, zero=20, tC=15, hPa=1013.25, rh=0, wind=0, wdir=0, angle=30, maxR=80),
 dict(id='GA-downhill20-slow', model='GA', bc=0.0183, v0=171, gr=16.9, h=0.038, zero=30, tC=15, hPa=1013.25, rh=0, wind=0, wdir=0, angle=-20, maxR=70),
]

calc = Calculator(engine='rk4_engine', config={'cStepMultiplier': 0.05, 'cMinimumVelocity': 0, 'cZeroFindingAccuracy': 1e-7})
out = []
for c in cases:
    dm = DragModel(c['bc'], TABLES[c['model']], weight=Weight.Grain(c['gr']), diameter=Distance.Millimeter(5.5), length=Distance.Millimeter(6))
    ammo = Ammo(dm, Velocity.MPS(c['v0']))
    weapon = Weapon(sight_height=Distance.Meter(c['h']), twist=0)
    zatmo = Atmo(altitude=Distance.Meter(0), pressure=Pressure.hPa(c['hPa']), temperature=Temperature.Celsius(c['tC']), humidity=c['rh'])
    zshot = Shot(weapon=weapon, ammo=ammo, atmo=zatmo)
    elev = calc.set_weapon_zero(zshot, Distance.Meter(c['zero']))
    winds = [Wind(Velocity.MPS(c['wind']), Angular.Degree(c['wdir']))] if c['wind'] else []
    shot = Shot(weapon=weapon, ammo=ammo, atmo=zatmo, winds=winds, look_angle=Angular.Degree(c['angle']))
    res = calc.fire(shot, trajectory_range=Distance.Meter(c['maxR'] * 1.2), dense_output=True)
    rows = []
    for R in range(5, c['maxR'] + 1, 5):
        # slant distance along the line of sight
        p = res.get_at('slant_distance', Distance.Meter(R)) if hasattr(res, 'get_at') else None
        if p is None:
            continue
        rows.append(dict(range=R,
            slant_height_cm=p.slant_height >> Distance.Centimeter,
            hold_mrad=-(p.drop_angle >> Angular.Mil) if False else (p.drop_angle >> Angular.MRad),
            windage_cm=p.windage >> Distance.Centimeter,
            v=p.velocity >> Velocity.MPS, t=p.time,
            dist_x=p.distance >> Distance.Meter, slant=p.slant_distance >> Distance.Meter))
    out.append(dict(case=c, bore_mrad=elev >> Angular.MRad, rows=rows,
                    rho=zatmo.density_metric, mach=zatmo.mach >> Velocity.MPS))
    print(c['id'], 'bore', round(elev >> Angular.MRad, 4), 'rows', len(rows), 'rho', round(zatmo.density_metric, 5))
json.dump(dict(tool='py-ballisticcalc 3.1.1 (RK4, step x0.05)', results=out), open(sys.argv[1], 'w'), indent=1)
