# PlayLink

Turn your phone into a wireless game controller for your Windows PC. Open PlayLink, scan the QR code, and use your phone’s touchscreen to play. For racing games, you can also tilt your phone to steer.

[**Download PlayLink for Windows**](https://github.com/singhanirudra007-lab/playlink/releases/latest/download/PlayLinkSetup.exe) · [View releases](https://github.com/singhanirudra007-lab/playlink/releases)

## What you need

- Windows 10 or 11 on a 64-bit Intel or AMD PC
- A phone with a modern web browser
- Your phone and PC connected to the same Wi-Fi network
- A Windows game that supports Xbox-style controllers (XInput)

The Windows installer includes the runtimes PlayLink needs. Your phone runs the controller in its browser.

## Install and play

1. **Download and run `PlayLinkSetup.exe`.** If the installer opens the **ViGEmBus** driver setup, complete it. Restart Windows if prompted. The installer is unsigned, so Windows may display an unknown-publisher warning.
2. **Open PlayLink from the Windows Start menu.** The dashboard should open in your default browser. If it doesn’t, copy the full **PC dashboard** address from the PlayLink window and paste it into your PC browser. Leave the PlayLink window open while you play.
3. **Connect your phone.** Scan the QR code on the dashboard with your phone’s camera. Tap the link that appears. Once the dashboard shows **Player 1 · Connected**, the phone is ready to use. Up to four phones can pair as separate controllers.
4. **Launch your game.** Try navigating the game menu with the D-pad and selecting an option with **A**. If the game was already running, close and reopen it with your phone connected.

**Pair manually:** Open the **Host address** shown on the dashboard in your phone browser, adding `/controller` at the end. Enter the six-digit pairing code from the dashboard.

**Test your controls in Windows:** Press **Windows key + R**, type `joy.cpl`, and press **Enter**. Select the controller and open **Properties → Test**. Press **A** and move the left stick on your phone. The button indicator and stick position should respond.

## Tilt steering for racing games

Touch controls work with the standard setup. To read your phone’s motion, PlayLink needs a trusted HTTPS connection. This setup was tested with Android Chrome.

### Set up HTTPS once

1. Find **Host address** on the PlayLink dashboard and write down its IP address. For example, if it shows `http://192.168.1.5:3000`, the IP address is `192.168.1.5`. Then close the PlayLink window.
2. Open PowerShell and install `mkcert`:

   ```powershell
   winget install --id FiloSottile.mkcert -e --source winget
   ```

3. Close and reopen PowerShell. Run these lines one at a time. Replace `192.168.1.5` with your PC’s IP address from step 1.

   ```powershell
   mkcert -install
   mkcert -cert-file "$env:USERPROFILE\playlink-cert.pem" -key-file "$env:USERPROFILE\playlink-key.pem" 192.168.1.5 127.0.0.1
   Copy-Item (Join-Path (mkcert -CAROOT) 'rootCA.pem') "$env:USERPROFILE\Downloads\playlink-ca.crt"
   ```

4. Copy **`playlink-ca.crt`** from your PC’s Downloads folder to your phone. On Android, open **Settings**, search for **CA certificate**, and install the `.crt` file you just created. You only need to transfer that `.crt` file. Keep the private keys on your PC and out of GitHub.
5. Open **PlayLink** from Start again. It will pick up the certificate and key you saved in your Windows user folder. Open the new **`https://`** dashboard and scan the new QR code. The controller page should open over HTTPS without a certificate warning.

### Calibrate and steer

1. Tap **Enable tilt steering** on your phone. Allow motion access if your browser asks.
2. Hold the phone like a steering wheel, with the screen facing you. Keep it steady in your straight-ahead position and tap **Calibrate**.
3. Tilt left and right. The first value under **LEFT STICK** in the dashboard’s **Input monitor** should move away from `0.00`. If steering goes the wrong way, tap **Reverse**.
4. In your racing game, set steering to the controller’s **left stick** if the game offers that setting. Use the on-screen buttons or triggers for gas and brake according to your game’s controls.

If the car drifts while you hold the phone straight, tap **Calibrate** again in your normal driving position.

## Troubleshooting

| What happens | What to try |
| --- | --- |
| The phone can’t open the QR link | Check that both devices are on the same Wi-Fi and that PlayLink is still running. If Windows Firewall prompts you, allow PlayLink’s Node.js runtime on **private networks**. Guest Wi-Fi may block devices from reaching each other. |
| PlayLink can’t connect to ViGEmBus | Complete the driver setup and restart Windows. If the error continues, check **Device Manager → System devices → Nefarius Virtual Gamepad Emulation Bus** for the device status. |
| The game ignores the controller | Test in `joy.cpl` first. If Windows receives input, reopen the game with the phone already connected and check its controller settings. The game needs XInput support. |
| The phone says motion needs a secure connection | Check that the controller page starts with `https://` and that the phone trusts `playlink-ca.crt`. If your PC’s Wi-Fi IP address has changed, recreate the HTTPS certificate for the current address and scan the new QR code. |

## Run from source

The Windows installer is the quickest way to play. If you want to work on the code, download **Source code (zip)** from the release or clone this repository. Install [Node.js LTS](https://nodejs.org/en/download) and [Python 3](https://www.python.org/downloads/windows/), then open PowerShell in the folder containing `package.json` and run:

```powershell
npm.cmd ci
python -m pip install -r requirements.txt
npm.cmd start
```

For HTTPS when running from source, create the certificates using the steps above, then set these variables in the same PowerShell window before starting:

```powershell
$env:PLAYLINK_TLS_CERT = "$env:USERPROFILE\playlink-cert.pem"
$env:PLAYLINK_TLS_KEY = "$env:USERPROFILE\playlink-key.pem"
npm.cmd start
```

## What’s new in v0.1.1

- More space between **RB/RT and Y** and between **LT/LB and Up** for pressing those controls together.
- Larger left and right analog sticks in portrait and landscape.

LICENSE
https://github.com/singhanirudra007-lab/playlink/blob/22e818404f54ae1147ae1a138797051f7db3e886/LICENSE
