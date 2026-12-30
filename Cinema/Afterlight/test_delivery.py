"""Run with python Cinema/Afterlight/test_delivery.py."""
from pathlib import Path
import json
import unittest
from unittest.mock import patch
from unicodedata import normalize

from delivery import TITLES, files, runtime


class Delivery(unittest.TestCase):
    def test_film_folder(self):
        cut = json.loads(Path(__file__).with_name('cut.json').read_text())
        self.assertEqual(set(TITLES), set(cut))
        exported = [name for film in cut for name in vars(files(film)).values()]
        self.assertEqual(len(exported), len({normalize('NFD', f).casefold() for f in exported}))

    def test_runtime_uses_compressed_copy(self):
        for film in TITLES:
            with self.subTest(film=film):
                local = files(film)
                routes = runtime(film)
                self.assertEqual(routes[film+'.mp4'], local.game)
                self.assertEqual(routes[film+'-hd.mp4'], local.hd)
                self.assertEqual(routes[film+'.vtt'], local.vtt)
                self.assertNotIn(local.screen, routes.values())

    def test_reject_case_only_collision_before_encode(self):
        with patch.dict(TITLES, {'daybreak': 'Daybreak-Game'}):
            with self.assertRaisesRegex(ValueError, 'Conflicting export paths'):
                files('daybreak')


if __name__ == '__main__':
    unittest.main()
