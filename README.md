# PlayLink

Turn your phone into a wireless game controller for your Windows PC. Open the PlayLink dashboard, scan the QR code, and play over Wi-Fi with touch controls. You can also use your phone’s tilt to steer or move the in-game camera.

[**Download PlayLink for Windows**](https://github.com/singhanirudra007-lab/playlink/releases/latest/download/PlayLinkSetup.exe) · [View all releases](https://github.com/singhanirudra007-lab/playlink/releases)

## What’s new in v0.1.2

- Black-and-white dashboard and controller.
- **Lock screen** for fullscreen play, with a compact landscape layout when fullscreen is unavailable.
- Lower **L3** and **R3** buttons, with more room between **LT** and the D-pad and between **RT** and the face buttons.
- Separate tilt modes for **Steering** and **Aiming**, with sensitivity, inversion, and clear calibration feedback.

## What you need

- Windows 10 or 11 on a 64-bit Intel or AMD PC
- A phone with a modern web browser
- Your phone and PC on the same Wi-Fi network
- A Windows game that supports Xbox-style controllers (XInput)

## Install and play

1. Download and run **`PlayLinkSetup.exe`**. If you’re updating, close PlayLink first. The installer includes Node.js and Python. If the **ViGEmBus** driver installer opens, complete it and restart Windows if prompted.
2. Open **PlayLink** from the Windows **Start** menu. The dashboard should open in your default browser. If it doesn’t, copy the full **PC dashboard** address from the PlayLink window, including everything after `#`. Leave the PlayLink window open while you play.
3. Scan the dashboard’s **QR code** with your phone. When the dashboard shows **Player 1 · Connected**, you’re ready to test. Up to four phones can pair as separate controllers.
4. Launch your game with the phone already connected. Try moving through the menu with the D-pad and selecting an option with **A**.

**Pair manually** by opening the dashboard’s **Host address** on your phone with `/controller` added at the end. Enter the six-digit pairing code shown on the laptop.

**Test your inputs in Windows** by pressing **Windows key + R**, typing `joy.cpl`, and pressing **Enter**. Select the controller and open **Properties → Test**. Press **A** and move the left stick on your phone. The indicators in Windows should respond.

The Windows installer is unsigned, so Windows may show an unknown-publisher warning. Get your copy from this repository’s [Releases page](https://github.com/singhanirudra007-lab/playlink/releases).

## Play in landscape

Turn your phone sideways and tap **Lock screen**. PlayLink opens fullscreen when the browser allows it. On browsers that keep their address and navigation bars visible, PlayLink uses a compact controller layout. Tap **Unlock screen** to return to the normal page.

## Optional tilt steering and aiming

Tilt needs a trusted **HTTPS** connection so the phone’s browser can read motion. The setup below is for **Android Chrome**. You can use touch controls as soon as your phone is paired.

### Set up HTTPS on your PC and phone

1. Find the IP address in **Host address** on the PlayLink dashboard. For example, if it shows `http://192.168.1.5:3000`, the IP address is `192.168.1.5`. Close PlayLink.
2. On your PC, open PowerShell and install `mkcert`.

   ```powershell
   winget install --id FiloSottile.mkcert -e --source winget
   ```

3. Close and reopen PowerShell. Run these lines one at a time. Replace `192.168.1.5` with the IP address you wrote down. If Windows asks you to trust the local certificate authority that `mkcert` just created, confirm the prompt.

   ```powershell
   mkcert -install
   mkcert -cert-file "$env:USERPROFILE\playlink-cert.pem" -key-file "$env:USERPROFILE\playlink-key.pem" 192.168.1.5 127.0.0.1
   Copy-Item (Join-Path (mkcert -CAROOT) 'rootCA.pem') "$env:USERPROFILE\Downloads\playlink-ca.crt"
   ```

4. Transfer **`playlink-ca.crt`** from your PC’s Downloads folder to your phone. On Android, open **Settings**, search for **CA certificate**, and install that file. Keep the private key files on your PC.
5. Open **PlayLink** from Start again. It will use the certificate and key saved in your Windows user folder. Open the new **`https://`** dashboard and scan its QR code. The controller page should open over HTTPS without a certificate warning.

### Calibrate and use tilt

1. On your phone, tap **Motion → Enable tilt**. Allow motion access if asked.
2. Choose **Steering · Left stick** for racing or **Aiming · Right stick** for two-axis camera movement.
3. Hold the phone upright in your normal playing position. Tap **Calibrate** and hold still until you see **Calibrated**. If PlayLink detects movement during calibration, hold steady and try again.
4. Tilt while watching the dashboard’s **Input monitor**. In Steering mode, the left stick should move horizontally. In Aiming mode, the right stick should move horizontally and vertically. Adjust **Sensitivity** or the inversion options to match your preference.
5. Close the **Motion** panel and play. Recalibrate if you rotate the phone or change how you’re holding it.

Aim mode uses the game’s normal controller camera input. Controller support, camera sensitivity, and dead zones depend on the game.

## Troubleshooting

| What you see | What to try |
| --- | --- |
| The phone can’t open the QR link | Check that both devices are on the same Wi-Fi and PlayLink is still running. If Windows Firewall prompts you, allow the Node.js runtime on **private networks**. Some guest networks block connections between devices. |
| PlayLink can’t connect to ViGEmBus | Complete the driver setup and restart Windows. If the issue persists, check **Device Manager → System devices → Nefarius Virtual Gamepad Emulation Bus**. |
| Windows responds to input but the game ignores it | Relaunch the game with the phone already paired. Check the game’s controller settings and XInput support. |
| The phone says tilt needs a secure connection | Start PlayLink with HTTPS, check that your phone trusts `playlink-ca.crt`, and scan the new QR code. If your PC’s Wi-Fi IP changed, create a new server certificate for that address. |
| Tilt shows no motion or won’t calibrate | Check your browser’s motion permission. Hold the phone upright, move it slightly, then hold it steady and tap **Calibrate**. |

To stop PlayLink, close its running window on your PC.

## Run from source

Download **Source code (zip)** from the [latest release](https://github.com/singhanirudra007-lab/playlink/releases/latest) or clone this repository. Install [Node.js LTS](https://nodejs.org/en/download) and [Python 3](https://www.python.org/downloads/windows/). Open PowerShell in the folder containing `package.json` and run:

```powershell
npm.cmd ci
python -m pip install -r requirements.txt
npm.cmd start
```

Complete ViGEmBus setup if it opens during the Python install. To run from source with HTTPS, create the certificates using the steps above, then run these commands in the same PowerShell window:

```powershell
$env:PLAYLINK_TLS_CERT = "$env:USERPROFILE\playlink-cert.pem"
$env:PLAYLINK_TLS_KEY = "$env:USERPROFILE\playlink-key.pem"
npm.cmd start
```

## License

PlayLink’s source code is available under the [MIT License](LICENSE). Bundled third-party components retain their own licenses.
