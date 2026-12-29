"""The FHIR server puts its own address in the links to the next page of a search.

It only listens on HTTPS, so any other address stops every search with more than one page.
"""

from pathlib import Path
import re
import unittest


ROOT = Path(__file__).resolve().parents[2]
ADDRESS = "https://fhir.openelis.org:8443/fhir/"


class FhirServerAddressTest(unittest.TestCase):
    def test_published_and_build_stacks_announce_the_https_address(self):
        for name in ("docker-compose.yml", "build.docker-compose.yml"):
            with self.subTest(name):
                compose = (ROOT / name).read_text(encoding="utf-8")
                self.assertEqual([ADDRESS], re.findall(r'FHIR_SERVER_ADRESS:\s*"([^"]+)"', compose))

    def test_image_default_is_the_https_address(self):
        config = (ROOT / "fhir/hapi_application.yaml").read_text(encoding="utf-8")
        self.assertIn('server_address: "${FHIR_SERVER_ADRESS: ' + ADDRESS + '}"', config)


if __name__ == "__main__":
    unittest.main()
