from pathlib import Path
from backend.naming import sanitize_segment, validate_template, render_relative_path
import pytest
def test_sanitize(): assert sanitize_segment('a/b:c*?')=='a b c'; assert sanitize_segment('CON')=='_CON'; assert sanitize_segment('')=='unnamed'
def test_template_traversal():
    with pytest.raises(ValueError): validate_template('../x',allow_slashes=True)
    with pytest.raises(ValueError): validate_template('{unknown}',allow_slashes=False)
def test_render():
    rel,name=render_relative_path(root=Path('downloads/x'),index=1,msg_id=2,caption='Intro',original_stem='lec',ext='.mp4')
    assert name=='0000000001 - Intro.mp4' and rel==name
