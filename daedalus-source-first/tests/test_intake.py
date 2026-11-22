import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import intake


class IntakeReleaseTests(unittest.TestCase):
    def test_two_versions_reproduce_and_review(self):
        for slug, scope in (("product-detail", "persistence"), ("send-button", "presentation")):
            with self.subTest(slug=slug):
                existing = intake.verify(slug, "1.0.0")
                before = intake.inventory(existing)
                self.assertEqual(intake.release(slug), existing)
                self.assertEqual(intake.inventory(existing), before)
                # Re-reviewing the CURRENT evidence must be idempotent and must not change the pointer.
                pointer_path = intake.REG / "active" / f"block.{slug}.json"
                if pointer_path.is_file():
                    pointer = json.loads(pointer_path.read_text())
                    intake.review(slug, "1.0.0", ROOT / pointer["visualReport"]["path"], pointer["acceptanceScope"])
                    self.assertEqual(json.loads(pointer_path.read_text()), pointer)

    def test_exact_contract_and_invalid_import_or_prop(self):
        desc = json.loads((intake.REG / "incoming/block.send-button/intake.json").read_text())
        with tempfile.TemporaryDirectory() as temp:
            example = Path(temp) / "example.tsx"
            example.write_text('import { SendButton } from "@/components/blocks/send-button/send-button";\n'
                               'export const view = <SendButton state="draft" />;')
            with self.assertRaises(subprocess.CalledProcessError):
                intake.contract("send-button", desc, example)
            example.write_text('import { SushiConveyor } from "@/components/blocks/send-button/send-button";\n'
                               'export const view = <SushiConveyor />;')
            with self.assertRaises(subprocess.CalledProcessError):
                intake.contract("send-button", desc, example)
        detail = json.loads((intake.verify("product-detail", "1.0.0") / "contract.json").read_text())
        props = {prop["name"]: prop for prop in detail["signatures"][0]["props"]}
        self.assertEqual(props["item"]["type"], "DetailItem | null")
        self.assertFalse(props["action"]["required"])
        self.assertIn("onActivate: (item: DetailItem) => void", props["action"]["type"])

    def test_documentation_only_receipt_and_immutable_release(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp).resolve()
            incoming = root / "incoming/gallery"
            incoming.mkdir(parents=True)
            (incoming / "README.md").write_text("# Gallery instructions")
            with patch.object(intake, "REG", root):
                received = intake.receive("gallery", incoming)
                self.assertEqual(intake.inventory(received), intake.inventory(incoming))
                self.assertEqual(intake.receive("gallery", incoming), received)
                with self.assertRaisesRegex(ValueError, "Documentation or assets only"):
                    intake.release("gallery")
                (incoming / "README.md").write_text("new material")
                with self.assertRaisesRegex(ValueError, "Existing files differ"):
                    intake.receive("gallery", incoming)
                release = root / "releases/block.send-button/1.0.0"
                shutil.copytree(ROOT / "registry/releases/block.send-button/1.0.0", release)
                (release / "canonical/motion.css").write_text("different")
                with self.assertRaisesRegex(ValueError, "inventory mismatch"):
                    intake.verify("send-button", "1.0.0")

    def test_instance_binding_and_preservation(self):
        generated = ROOT / "generated-projects"
        generated.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=generated) as temp:
            project = Path(temp)
            shutil.copytree(intake.WEB / "src", project / "src",
                            ignore=shutil.ignore_patterns("blocks", "pages", "generated"))
            for name in ("tsconfig.json", "package-lock.json"):
                shutil.copyfile(intake.WEB / name, project / name)
            (project / "node_modules").symlink_to(intake.WEB / "node_modules", target_is_directory=True)
            copies = {slug: intake.instance(slug, "1.0.0", project) for slug in ("send-button", "product-detail")}
            self.assertEqual(intake.inventory(copies["product-detail"]),
                             intake.inventory(intake.verify("product-detail", "1.0.0") / "canonical"))
            result = intake.brief("send-button", "1.0.0", project)
            self.assertIn("type SendState", result["binding"]["statement"])
            self.assertEqual(intake.instance("send-button", "1.0.0", project), copies["send-button"])
            detail_brief = intake.brief("product-detail", "1.0.0", project)
            self.assertEqual(detail_brief["component"], "ProductDetail")
            (copies["send-button"] / "motion.css").write_text("/* permitted instance customization */")
            with self.assertRaisesRegex(ValueError, "Existing files differ"):
                intake.instance("send-button", "1.0.0", project)
            intake.verify("send-button", "1.0.0")
            lock = json.loads((project / "package-lock.json").read_text())
            lock["packages"]["node_modules/lucide-react"]["version"] = "0"
            (project / "package-lock.json").write_text(json.dumps(lock))
            with self.assertRaisesRegex(ValueError, "Incompatible project dependency"):
                intake.instance("send-button", "1.0.0", project)

    def test_protected_paths(self):
        with self.assertRaisesRegex(ValueError, "generated-projects"):
            intake.instance("send-button", "1.0.0", intake.WEB)
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp).resolve()
            (root / "link").symlink_to(intake.WEB, target_is_directory=True)
            with self.assertRaisesRegex(ValueError, "Unsupported file type"):
                intake.inventory(root)
            with self.assertRaisesRegex(ValueError, "escapes"):
                intake.rooted(root, "link/src/components/ui")
