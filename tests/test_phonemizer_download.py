"""Fail closed on corrupt licenses; recover only bounded transient HTTP errors."""
import hashlib
import importlib.util
import io
import pathlib
import tarfile
import tempfile
import unittest
import urllib.error
from unittest import mock

ROOT = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "phonemizer_installer", ROOT / "integration/install-source-pinned-phonemizer.py")
installer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(installer)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def http_error(code):
    return urllib.error.HTTPError("https://example.invalid", code, "test", {}, None)


class PinnedPhonemizerDownloadTests(unittest.TestCase):
    def test_transient_http_retries_but_no_integrity_or_permission_retry(self):
        payload = b"exact source bytes"
        cases = [
            ([http_error(503), io.BytesIO(payload)], 2, None),
            ([http_error(503)] * 3, 3, urllib.error.HTTPError),
            ([http_error(403)], 1, urllib.error.HTTPError),
            ([io.BytesIO(b"wrong")], 1, ValueError),
        ]
        with tempfile.TemporaryDirectory() as td:
            path = pathlib.Path(td) / "asset"
            for responses, expected_calls, failure in cases:
                with self.subTest(failure=failure), mock.patch.object(
                    installer.urllib.request, "urlopen", side_effect=responses
                ) as fetch, mock.patch.object(installer.time, "sleep") as sleep:
                    if failure:
                        with self.assertRaises(failure):
                            installer.download("https://example.invalid", path, digest(payload))
                    else:
                        installer.download("https://example.invalid", path, digest(payload))
                        self.assertEqual(path.read_bytes(), payload)
                    self.assertEqual(fetch.call_count, expected_calls)
                    self.assertEqual(sleep.call_count, expected_calls - 1)

    def test_extract_single_hash_verified_license_only(self):
        data = b"Exact test license\n"
        with tempfile.TemporaryDirectory() as td:
            archive = pathlib.Path(td) / "source.tar.gz"
            license_path = pathlib.Path(td) / "LICENSE"
            with tarfile.open(archive, "w:gz") as tar:
                info = tarfile.TarInfo("offline-speech-" + installer.replacement.PIN + "/LICENSE")
                info.size = len(data)
                tar.addfile(info, io.BytesIO(data))
            with mock.patch.object(installer, "BUILD_SOURCE_SHA", digest(archive.read_bytes())), mock.patch.object(
                installer, "BUILD_LICENSE_SHA", digest(data)
            ):
                installer.copy_build_license(archive, license_path)
                self.assertEqual(license_path.read_bytes(), data)
                with mock.patch.object(installer, "BUILD_LICENSE_SHA", digest(b"other")):
                    with self.assertRaises(ValueError):
                        installer.copy_build_license(archive, license_path)
                archive.write_bytes(b"corrupt")
                with self.assertRaises(ValueError):
                    installer.copy_build_license(archive, license_path)
                self.assertEqual(license_path.read_bytes(), data)


if __name__ == "__main__":
    unittest.main()
