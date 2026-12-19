# NOAA ETOPO 2022 offline relief
NOAA National Centers for Environmental Information. ETOPO 2022 Global Relief Model. DOI https://doi.org/10.25921/fd45-gt74. Accessed 2026-12-18. NOAA metadata explicitly dedicates the data worldwide using CC0-1.0. Not for navigation.
Pinned data: https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_bed_elev_gtif/ETOPO_2022_v1_60s_N90W180_bed.tif
SHA-256 source a2cc72f8a4292dee928f439069457cdefc1fba319876807c626edce40258ba7a (478386633 bytes).
SHA-256 output 61c966797c39798255c14d37faeed72de388f85e5d74df7bac8dfe4a8d4248d2 (932828 bytes).

Regenerate with Python, NumPy 2.3.5, SciPy 1.17.0 and Pillow 13.0.0:
python integration/public-relief/render.py ETOPO_2022_v1_60s_N90W180_bed.tif integration/public-relief/atlas-extent.json integration/public-relief/relief-etopo-v1.png

The pinned extent is the Web Mercator atlas context centered by the existing geography geometry functions. Lake/coast boundaries and online tiles are not replaced. The original raster remains excluded.
