"""给 Blender 自带的 Python 装 shapely,只装到 blender/_pylibs,不动 Blender 本身"""
import os, sys, subprocess
HERE=os.path.dirname(os.path.abspath(__file__)); LIB=os.path.join(HERE,'_pylibs'); sys.path.append(LIB)
try:
    import shapely
except ImportError:
    c=[os.path.join(sys.prefix,'bin','python.exe'),os.path.join(sys.prefix,'python.exe'),os.path.join(sys.prefix,'bin','python3'),sys.executable]
    py=next(p for p in c if os.path.exists(p) and 'python' in os.path.basename(p).lower())
    subprocess.check_call([py,'-m','ensurepip'],stdout=subprocess.DEVNULL) if subprocess.call([py,'-m','pip','--version'],stdout=subprocess.DEVNULL) else None
    subprocess.check_call([py,'-m','pip','install','--no-deps','--target',LIB,'shapely>=2.0'])
    import importlib; importlib.invalidate_caches(); import shapely
print('shapely',shapely.__version__)
