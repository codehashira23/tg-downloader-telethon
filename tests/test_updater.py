from backend.updater import parse_version,is_newer_version,parse_sha256sums,download_and_launch_update
def test_version(): assert parse_version('v0.5.1-beta')==(0,5,1); assert is_newer_version('v0.6.0','0.5.0'); assert not is_newer_version('v0.5.0','0.5.0')
def test_sums(): assert parse_sha256sums('a'*64+'  Shelfline-Setup-x64.exe')=='a'*64; assert parse_sha256sums('x') is None
def test_untrusted(): assert download_and_launch_update('https://evil.example/x.exe','0.5.0','a'*64)['ok'] is False
