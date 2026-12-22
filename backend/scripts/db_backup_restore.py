import os
import sys
import shutil
import argparse
from datetime import datetime
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "attendance.db"
BACKUP_DIR = BASE_DIR / "storage" / "backups"

BACKUP_DIR.mkdir(parents=True, exist_ok=True)

def backup_database():
    if not DB_PATH.exists():
        print(f"[Error] Database file not found at {DB_PATH}")
        return None

    timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    backup_file = BACKUP_DIR / f"attendance_backup_{timestamp}.db"
    shutil.copy2(DB_PATH, backup_file)
    print(f"[Backup] Successfully created database snapshot: {backup_file}")
    return backup_file

def restore_database(backup_filepath: str):
    target = Path(backup_filepath)
    if not target.exists():
        print(f"[Error] Specified backup file does not exist: {target}")
        return False

    # Take safety copy of existing before restoring
    if DB_PATH.exists():
        safety_copy = BACKUP_DIR / f"pre_restore_safety_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.db"
        shutil.copy2(DB_PATH, safety_copy)
        print(f"[Safety] Created pre-restore backup: {safety_copy}")

    shutil.copy2(target, DB_PATH)
    print(f"[Restore] Successfully restored database from: {target}")
    return True

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="VisionPass CCTV Attendance DB Backup & Restore")
    parser.add_argument("--backup", action="store_true", help="Create an immediate database backup")
    parser.add_argument("--restore", type=str, help="Path to backup file to restore from")

    args = parser.parse_args()
    if args.backup:
        backup_database()
    elif args.restore:
        restore_database(args.restore)
    else:
        print("Usage: python db_backup_restore.py --backup | --restore <filepath>")
