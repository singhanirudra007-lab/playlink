# PlayLink

Use a phone as an Xbox 360-style controller for compatible Windows PC games. A browser sends touch inputs over local Wi-Fi. The host creates one virtual gamepad per connected phone, up to four.

## Run on Windows 10 or 11

1. Install Node.js 22 or newer and Python 3 with the `python` command on PATH. Download and extract the PlayLink ZIP.
2. Open PowerShell in the extracted project folder and run:

   ```powershell
   npm ci
   python -m pip install -r requirements.txt
   npm start
   ```

   On Windows, the pinned `vgamepad` package uses the ViGEmBus driver and starts its installer when needed. Finish the driver's setup before starting PlayLink. Driver availability and Windows security settings can affect installation. The host checks that it can create a virtual device before it starts listening.
3. Open the dashboard URL printed in PowerShell, including its private fragment. If Windows Firewall prompts you, allow Node.js only on private networks. Use PlayLink on Wi-Fi you trust and keep port 3000 off the public internet.
4. Connect the phone and PC to the same Wi-Fi, then scan the dashboard QR code. To pair manually, open the host address followed by `/controller` on the phone and enter the six-digit code. Repeat for each player.
5. On the PC, open `joy.cpl` from the Run dialog. Select an Xbox 360 controller and open its properties. Move both on-screen sticks and press a few buttons. Then launch a game with Xbox-style controller and local multiplayer support. Some games detect controllers only at launch.

Use **Pause session** to disconnect players and close pairing. **Start session** generates fresh pairing credentials. Press Ctrl+C in PowerShell to shut down the host process.

If the dashboard shows the wrong Wi-Fi address, check `ipconfig`, set `$env:PLAYLINK_IP` to the private IPv4 address of the Wi-Fi adapter, and start PlayLink again. If the phone cannot reach the address, check the firewall and whether the Wi-Fi network isolates devices.

## Browser simulation

Run `npm ci` followed by `npm run demo` and open `http://127.0.0.1:3000/`. Open the controller in a second tab or window and connect. Observe button and stick activity under **Input monitor**. The simulation has no access to your operating system's input devices.

## Compatibility

Games must accept an Xbox-style XInput controller. Keyboard/mouse-only games, consoles, and game-specific controller requirements are outside this build. A four-phone session on the physical Windows host, Android/iOS device coverage, and latency under normal Wi-Fi conditions still require hardware validation.
