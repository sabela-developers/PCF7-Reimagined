#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Driver de purga que lee los slugs de un fichero UTF-8 (uno por línea)
y los inyecta como argv de purge_estadios.py. Existe porque el slug de
Łódź lleva unicode literal y bash/Windows lo corrompe al pasarlo por
línea de comandos; leído desde fichero nunca se degrada.

Uso: python -X utf8 tools/db/purge_desde_fichero.py artifacts/media/purga_slugs.txt
"""

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit("uso: python -X utf8 tools/db/purge_desde_fichero.py <fichero_slugs>")
    slugs = [ln.strip() for ln in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()
             if ln.strip() and not ln.strip().startswith("#")]
    if not slugs:
        sys.exit("fichero sin slugs")
    print(f"purga desde fichero: {len(slugs)} slugs", flush=True)
    for s in slugs:
        print(f"  - {s}", flush=True)
    import purge_estadios
    sys.argv = ["purge_estadios.py"] + slugs
    purge_estadios.main()


if __name__ == "__main__":
    main()
