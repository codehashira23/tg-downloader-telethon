import json
from tg_downloader import Manifest
from backend.analytics import Analytics,size_bucket
def test_manifest(tmp_path):
    p=tmp_path/'manifest.json'; m=Manifest(p); m.mark_done(1,'a.mp4',3); m.save()
    m2=Manifest(p); assert m2.filename_for(1)=='a.mp4'; assert json.loads(p.read_text())['1']['status']=='done'
def test_analytics_default_off():
    assert Analytics(enabled=False,api_key='x').capture('app_opened') is False
    assert Analytics(enabled=True,api_key='').capture('app_opened') is False
    assert Analytics(enabled=True,api_key='x').capture('channel_name_leak') is False
    assert size_bucket(5*1024*1024)=='<10MB'
