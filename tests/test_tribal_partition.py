"""Dependency-free geometry regressions for the schematic Joshua layer."""
from pathlib import Path
import itertools,json,re,unittest
ROOT=Path(__file__).resolve().parents[1]
def integer(p):return tuple(round(v*10**7) for v in p)
def orient(a,b,c):return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
def on_edge(a,b,p):return orient(a,b,p)==0 and min(a[0],b[0])<=p[0]<=max(a[0],b[0]) and min(a[1],b[1])<=p[1]<=max(a[1],b[1])
def locate(p,r):
    # 0 = outside, 1 = boundary, 2 = strictly inside. No floating tolerances.
    inside=False
    for a,b in zip(r,r[1:]):
        if on_edge(a,b,p):return 1
        if (a[1]>p[1])!=(b[1]>p[1]):
            k=orient(a,b,p)
            if (k>0)==(b[1]>a[1]):inside=not inside
    return 2 if inside else 0
def cross(a,b,c,d):
    return orient(a,b,c)*orient(a,b,d)<0 and orient(c,d,a)*orient(c,d,b)<0
class TribalTopology(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        source=(ROOT/'integration/index.html').read_text()
        match=re.search(r'const historicalTerritories=(\{[^\n]+\});',source)
        assert match
        cls.data=json.loads(match.group(1))
        cls.regions={r['id']:r for r in cls.data['regions']}
    def test_source_and_city_assignments(self):
        self.assertEqual(self.data,json.loads((ROOT/'docs/tribal-atlas-territories.json').read_text()))
        self.assertEqual(len(self.regions),13)
        self.assertEqual(sum(len(r['anchors']) for r in self.regions.values()),114)
        self.assertEqual(len(self.data['enclaves']),7)
        self.assertEqual(len({c['id'] for c in self.data['enclaves']}),7)
        for c in self.data['enclaves']:
            self.assertTrue(c['source'].startswith('https://www.openbible.info/geo/'))
            self.assertIn(c['region'],self.regions)
            self.assertTrue(all(v.startswith('mt/wlc/Josh/17/') or v.startswith('mt/wlc/Josh/16/') for v in c['refs']['mt']))
        self.assertEqual(len(self.data['partitionMethod']['traces']),3)
    def test_adjoining_areas_without_interior_overlap(self):
        rings={}
        for k,r in self.regions.items():
            # Each current main region is one connected polygon without holes.
            self.assertEqual(len(r['displayPolygons']),1,k)
            self.assertEqual(len(r['displayPolygons'][0]),1,k)
            p=[integer(v) for v in r['displayPolygons'][0][0]]
            self.assertEqual(p[0],p[-1],k)
            self.assertGreater(len(set(p)),3,k)
            rings[k]=p
        for a,b in itertools.combinations([k for k in rings if k!='simeon'],2):
            x,y=rings[a],rings[b]
            self.assertFalse(any(locate(p,y)==2 for p in x[:-1]),(a,b,'vertex inside'))
            self.assertFalse(any(locate(p,x)==2 for p in y[:-1]),(b,a,'vertex inside'))
            self.assertFalse(any(cross(p,q,r,s) for p,q in zip(x,x[1:]) for r,s in zip(y,y[1:])),(a,b,'proper edge crossing'))
        self.assertTrue(all(locate(p,rings['judah']) in (1,2) for p in rings['simeon']))
        self.assertGreater(len(self.data['sharedBoundaries']),12)
if __name__=='__main__':unittest.main()
