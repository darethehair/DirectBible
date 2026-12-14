# Native-numbered Swete Ecclesiastes

The XML in this directory comes from the CC0 [OpenLXX diplomatic transcription of Swete, vol. II (third edition, 1907)](https://github.com/openlxx/openlxx.org/tree/3cdcb910b1574976428fc24c1914f42267411c47/data/sources/swete). Verify the XML against `sources/pilot-lock.json`. The existing source-fetch command copies and verifies this bundled artifact like every other locked input.

To reproduce the XML in a scratch directory, copy `derive-eccl-swete.py` and `eccl-pages.sha256` to it. Download leaves `v2-0500.txt` through `v2-0525.txt` from the pinned revision's `data/sources/swete/pages/eccl/` into `pages/`, and its `data/sources/swete/28-eccl.tsv` into the scratch directory. From there run:

```sh
sha256sum -c eccl-pages.sha256
python derive-eccl-swete.py
sha256sum swete-ecclesiastes.xml
```

The final digest must agree with the source lock. Only the leaves supply the native verse boundaries. The publisher's TSV independently checks the ordered lexical token stream, not the original verse numbers. Its English numbering and any editorial numbering in parentheses are not used. Three running words broken across printed lines are rejoined; section marks present in the transcription are retained.
