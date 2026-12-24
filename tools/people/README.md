# Building js/peopledata.js

The game never runs these scripts. They make `js/peopledata.js`, the bodies, faces, hair and clothes that `js/people.js` moves.

Source: MakeHuman base mesh, targets, skins, hair and clothes, released by the MakeHuman project under CC0 (public domain), read from the
data files of the npm package `ara3d-data` (`npm pack ara3d-data`, then unpack; only its `assets/` folder is used and none of its code).

    pip install numpy pillow scipy
    export MH_ASSETS=/path/to/package/assets
    mkdir -p tex
    for k in pilot haimouni yoshi; do python3 pack.py $k; done
    python3 export.py ../../js/peopledata.js

- `people.py`: the shape of each face and body, and which clothes, shoes and hair they wear
- `pack.py`: colours of the clothes, patches on the flight suit, stubble and hairline
- `build.py`: which bone moves which part; `figs.py`, `body.py`, `pk.py`: reading the source files
- `export.py`: writes the compact file that the game reads
