"""Read validated controller snapshots from the PlayLink host over stdin."""
import json
import sys
import time
import vgamepad as vg

BUTTONS = {
    "a": "A", "b": "B", "x": "X", "y": "Y",
    "up": "DPAD_UP", "down": "DPAD_DOWN",
    "left": "DPAD_LEFT", "right": "DPAD_RIGHT",
    "lb": "LEFT_SHOULDER", "rb": "RIGHT_SHOULDER",
    "ls": "LEFT_THUMB", "rs": "RIGHT_THUMB",
    "start": "START", "select": "BACK",
}

def create_gamepad():
    """Retry the transient attach failure reported by vgamepad on Windows."""
    delays = (0.25, 0.5, 1, 2, 4)
    for delay in delays:
        try:
            return vg.VX360Gamepad()
        except AssertionError as error:
            if str(error) != "The virtual device could not connect to ViGEmBus.":
                raise
            print(f"ViGEmBus did not attach the controller. Retrying in {delay:g}s.", file=sys.stderr, flush=True)
        time.sleep(delay)
    return vg.VX360Gamepad()


# Reuse the device created by the startup check for Player 1.
pads = {1: create_gamepad()}
print("READY", flush=True)

try:
    for line in sys.stdin:
        message = json.loads(line)
        slot = message["slot"]
        operation = message["op"]
        if operation == "add":
            if slot != 1:
                pads[slot] = vg.VX360Gamepad()
        elif operation == "remove":
            pad = pads[slot]
            pad.reset()
            pad.update()
            if slot != 1:
                del pads[slot]
            del pad
        elif operation == "state":
            pad = pads[slot]
            pad.reset()
            pressed = message["buttons"]
            for name in pressed:
                if name in BUTTONS:
                    pad.press_button(button=getattr(vg.XUSB_BUTTON, "XUSB_GAMEPAD_" + BUTTONS[name]))
            lx, ly, rx, ry = message["axes"]
            pad.left_joystick_float(x_value_float=lx, y_value_float=-ly)
            pad.right_joystick_float(x_value_float=rx, y_value_float=-ry)
            pad.left_trigger(value=255 if "lt" in pressed else 0)
            pad.right_trigger(value=255 if "rt" in pressed else 0)
            pad.update()
            del pad
finally:
    for pad in pads.values():
        pad.reset()
        pad.update()
