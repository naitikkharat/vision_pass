import json
import os
import threading
import urllib.request


class LCDDisplayService:
    def __init__(self, esp32_ip: str | None = None):
        ip = esp32_ip or os.getenv("ESP32_LCD_IP", "10.243.94.202")
        self.esp32_url = f"http://{ip}/display"

    def send_notification_async(self, employee_name: str, event_type: str, timestamp_str: str):
        """Send employee attendance info to ESP32 in a background thread."""
        threading.Thread(
            target=self._send_payload,
            args=(employee_name, event_type, timestamp_str),
            daemon=True,
        ).start()

    def _send_payload(self, employee_name: str, event_type: str, timestamp_str: str):
        payload = json.dumps({
            "name": employee_name,
            "status": event_type,
            "time": timestamp_str,
        }).encode("utf-8")

        req = urllib.request.Request(
            self.esp32_url,
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=1.5):
                pass
        except Exception as e:
            print(f"[LCD] Could not reach ESP32 at {self.esp32_url}: {e}")


lcd_service = LCDDisplayService()

