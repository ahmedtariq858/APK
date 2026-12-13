if __package__ in (None, ""):  # run as a plain script, e.g. by PyInstaller
    import os
    import sys

    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    from pdf2image.app import main
else:
    from .app import main

main()
