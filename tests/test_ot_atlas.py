"""Bounded OT atlas data structure and existing native baseline membership."""
import copy
import importlib.util
from pathlib import Path
import unittest
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("atlas",ROOT/"integration/audit-ot-atlas.py")
atlas=importlib.util.module_from_spec(spec);spec.loader.exec_module(atlas)
class OTAtlas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data=atlas.get_data(ROOT/"integration/index.html")
        cls.corpus=ROOT/"preservation/reader-baseline/ot/corpus"
    def test_native_membership_and_provenance(self):
        atlas.verify(self.data,self.corpus/"index.json",[self.corpus])
    def test_reject_ambiguous_coordinate_and_dangling_reference(self):
        data=copy.deepcopy(self.data)
        x=next(s for s in data['sites'] if s['confidence']=='unknown')
        x['lat']=32.0;x['lon']=35.0
        with self.assertRaises(AssertionError):atlas.verify(data,self.corpus/"index.json",[self.corpus])
        data=copy.deepcopy(self.data);data['journeys'][0]['stops'][0]['siteId']='not-an-atlas-site'
        with self.assertRaises(AssertionError):atlas.verify(data,self.corpus/"index.json",[self.corpus])
        data=copy.deepcopy(self.data);data['sites'][0]['refs']['mt'].append('lxx/swete/Gen/1/1')
        with self.assertRaises(AssertionError):atlas.verify(data,self.corpus/"index.json",[self.corpus])
if __name__=="__main__":unittest.main()
