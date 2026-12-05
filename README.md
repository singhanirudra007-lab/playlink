# PlayLink

PlayLink turns your phone into a wireless game controller for a Windows PC. Connect over Wi-Fi, scan a QR code, and play using on-screen buttons and analog sticks. In racing games, you can also tilt your phone to steer.

## What you need

- A Windows 10 or 11 PC running the game
- An Android or iPhone with a modern browser
- Both devices on the same Wi-Fi network
- A PC game that supports Xbox-style controllers (XInput)

Touch controls are the quickest way to start. Tilt steering requires the HTTPS setup below. The tilt setup was tested on Android Chrome.

## 1. Download and set up PlayLink

1. Open [PlayLink v0.1.0](https://github.com/singhanirudra007-lab/playlink/releases/tag/v0.1.0). Under **Assets**, download **Source code (zip)**.
2. Right-click the downloaded ZIP and select **Extract All**.
3. Install [Node.js LTS for Windows](https://nodejs.org/en/download) and [Python 3 for Windows](https://www.python.org/downloads/windows/). If the Python installer offers **Add Python to PATH**, select it.
4. In File Explorer, open the extracted folder that contains `package.json`. Press **Ctrl + L**, type `powershell`, and press **Enter**. This opens PowerShell in the PlayLink folder.
5. Run each command below separately. Press **Enter** after each line and wait for it to finish.

   ```powershell
   npm.cmd ci
   python -m pip install -r requirements.txt
   npm.cmd start
   ```

   If a **ViGEmBus** driver installer appears during the Python step, complete it. That driver lets Windows see PlayLink as a gamepad. If it asks you to restart, reopen PowerShell in the same folder after restarting and run `npm.cmd start`. If Windows Firewall asks about Node.js, allow it on **private networks**.

## 2. Connect your phone and play

1. In PowerShell, find the line that starts with **PC dashboard**. Open the full address it prints in the browser on your **PC**, including everything after `#`. Keep PowerShell open.
2. Connect your phone to the same Wi-Fi as your PC. Scan the QR code on the dashboard and open the link on your phone. The dashboard should show **Player 1** as connected.
3. On your PC, press **Windows key + R**, type `joy.cpl`, and press **Enter**. Select the controller and choose **Properties → Test**.
4. Press **A** and move the left stick on your phone. A button indicator and the stick position should respond in Windows.
5. Launch your game with your phone already connected. Try moving through the game menu with the D-pad and selecting an option with **A**.

**Pair manually:** Open the dashboard’s **Host address** on your phone with `/controller` added at the end. Enter the six-digit code from the dashboard.

## 3. Optional setup for tilt steering

Your phone browser needs a trusted HTTPS connection to give PlayLink access to motion. Follow these steps on your own PC and phone. Start by checking that the touch controls work.

### Create the HTTPS certificate on Windows

1. Look at **Host address** on the PlayLink dashboard and write down the IP address. For example, if the address is `http://192.168.1.5:3000`, the IP is `192.168.1.5`.
2. In PowerShell, press **Ctrl + C** to stop PlayLink. Then install `mkcert`:

   ```powershell
   winget install --id FiloSottile.mkcert -e --source winget
   ```

3. Close PowerShell and reopen it in the PlayLink folder. Run these commands one at a time. Replace `192.168.1.5` with the IP from your dashboard.

   ```powershell
   mkcert -install
   mkcert -cert-file "$env:USERPROFILE\playlink-cert.pem" -key-file "$env:USERPROFILE\playlink-key.pem" 192.168.1.5 127.0.0.1
   Copy-Item (Join-Path (mkcert -CAROOT) 'rootCA.pem') "$env:USERPROFILE\Downloads\playlink-ca.crt"
   ```

   If Windows asks whether to trust the certificate authority you just created with `mkcert`, confirm the prompt.

### Install the certificate on your Android phone

1. Transfer **`playlink-ca.crt`** from your PC’s **Downloads** folder to your phone. You can use USB file transfer or email the `.crt` file to yourself and download it on the phone. Keep `playlink-key.pem` and `rootCA-key.pem` on your PC and out of GitHub.
2. Open Android **Settings** and search for **CA certificate**. Choose **Install a certificate → CA certificate**, select `playlink-ca.crt`, and confirm with your PIN if asked. Menu names vary by phone.

### Start PlayLink with HTTPS and calibrate

1. In PowerShell, from the PlayLink folder, run:

   ```powershell
   $env:PLAYLINK_TLS_CERT = "$env:USERPROFILE\playlink-cert.pem"
   $env:PLAYLINK_TLS_KEY = "$env:USERPROFILE\playlink-key.pem"
   npm.cmd start
   ```

   Run these three lines again whenever you start HTTPS mode from a fresh PowerShell window.
2. Open the new **`https://`** dashboard address on your PC and scan its new QR code with your phone. The controller page should also start with `https://` and open without a certificate warning.
3. Tap **Enable tilt steering** and allow motion access if prompted. Hold the phone like a steering wheel, with the screen facing you. Hold it steady and tap **Calibrate**.
4. Tilt left and right. Watch the first **LEFT STICK** number in the dashboard’s **Input monitor**. It should go negative to the left and positive to the right. Tap **Reverse** if steering goes the wrong way.
5. In the racing game, use the left stick for steering and the on-screen buttons or triggers for gas and brake, depending on your game’s control settings.

## Troubleshooting

| What you see | What to try |
|---|---|
| `node` or `python` is not recognized | Install the missing tool, then close and reopen PowerShell. Run `node --version` and `python --version` to check. |
| The phone can’t open the controller page | Check that both devices are on the same Wi-Fi, PowerShell is still running, and Windows Firewall allows Node.js on your private network. Some guest networks block devices from reaching each other. |
| PowerShell says the virtual device could not connect to ViGEmBus | Restart Windows after installing the driver, then try `npm.cmd start` again. If it persists, check **Device Manager → System devices → Nefarius Virtual Gamepad Emulation Bus → Device status**. |
| The dashboard responds, but the game doesn’t | Test in `joy.cpl` first. If Windows receives input, reopen the game with PlayLink connected and check that the game supports Xbox-style controllers. |
| The phone says it needs a secure connection for motion | Make sure you launched PlayLink in HTTPS mode, installed `playlink-ca.crt` on the phone, and scanned the new QR code. If the PC’s Wi-Fi IP changed, create a new HTTPS certificate for the current IP. |
| The car steers while you’re holding the phone straight | Hold the phone in your normal driving position and tap **Calibrate** again. |

To stop PlayLink, return to PowerShell and press **Ctrl + C**.
