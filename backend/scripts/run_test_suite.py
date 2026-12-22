import os
import sys
import unittest
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

def run_tests():
    print("=" * 70)
    print("   VisionPass AI: CCTV Attendance Management Automated Test Suite")
    print("=" * 70)

    loader = unittest.TestLoader()
    suite = loader.discover(str(backend_dir / "tests"), pattern="test_*.py")

    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)

    print("\n" + "=" * 70)
    print(f"Tests Executed: {result.testsRun}")
    print(f"Failures: {len(result.failures)}")
    print(f"Errors: {len(result.errors)}")
    print("=" * 70)

    if result.wasSuccessful():
        print(">>> ALL TEST CASES PASSED SUCCESSFULLY! <<<")
        return 0
    else:
        print(">>> TEST SUITE REPORTED FAILURES <<<")
        return 1

if __name__ == "__main__":
    sys.exit(run_tests())
