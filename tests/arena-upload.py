"""Check the exact caller. The pinned shared implementation owns provider tests."""
from hashlib import sha256
from pathlib import Path
import unittest


class ArenaDelivery(unittest.TestCase):
    def test_isolated_owner_dispatch(self):
        root = Path(__file__).resolve().parents[1] / ".github/workflows"
        self.assertFalse((root / "arena-upload.yml").exists())
        data = (root / "arena-delivery.yml").read_bytes()
        self.assertEqual(sha256(data).hexdigest(), "5c050402a96e8cae011822240e73f614ea34a78569af6d5ed4172c954cb869b8")
        self.assertIn(b"workflow_dispatch:", data)
        self.assertIn(b"worker: riftburn-arena", data)
        self.assertNotIn(b"secrets:", data)
        self.assertNotIn(b"runs-on:", data)


if __name__ == "__main__":
    unittest.main()
