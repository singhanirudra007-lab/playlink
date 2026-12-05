# PlayLink

Use your phone as a wireless game controller for your Windows PC. Scan a QR code to connect over Wi-Fi, then play with touch controls or tilt your phone to steer in racing games.

[**Download PlayLink for Windows**](https://github.com/singhanirudra007-lab/playlink/releases/download/v0.1.0/PlayLinkSetup.exe)

## What you need

- Windows 10 or 11 on a 64-bit Intel or AMD PC
- A phone with a modern browser
- Your PC and phone on the same Wi-Fi network
- A PC game that supports Xbox-style controllers (XInput)

## Install and play

1. Download and run **PlayLinkSetup.exe**. The installer includes Node.js and Python. If it opens the **ViGEmBus** driver setup, complete it and restart Windows if prompted.
2. Open **PlayLink** from the Windows **Start** menu. Your browser should open the dashboard. Keep the PlayLink window running while you play. If the browser doesn’t open, copy the full **PC dashboard** address from that window into your PC browser.
3. Scan the dashboard’s QR code with your phone and open the link. The dashboard should show **Player 1** connected. Up to four phones can join.
4. Launch your game. Try moving through its menus with the **D-pad** and selecting an option with **A**.

**Want to test the controller first?** Press **Windows key + R**, type `joy.cpl`, and press **Enter**. Select the controller, click **Properties → Test**, and press **A** or move the left stick on your phone. The Windows indicators should respond.

**Pair without the camera:** Open the dashboard’s **Host address** on your phone with `/controller` added at the end, then enter the six-digit pairing code.

## Optional: Tilt steering

Touch controls work with the standard setup. Tilt steering requires a trusted HTTPS connection so your phone’s browser can read motion. The following setup was tested with Android Chrome.

### One-time HTTPS setup

1. On the PlayLink dashboard, find the IP address under **Host address**. For example, if it shows `http://192.168.1.5:3000`, your IP is `192.168.1.5`. Close the PlayLink window.
2. Open PowerShell and install `mkcert`:

   ```powershell
   winget install --id FiloSottile.mkcert -e --source winget
   ```

3. Close and reopen PowerShell. Run these lines one at a time, replacing `192.168.1.5` with your PC’s IP address:

   ```powershell
   mkcert -install
   mkcert -cert-file "$env:USERPROFILE\playlink-cert.pem" -key-file "$env:USERPROFILE\playlink-key.pem" 192.168.1.5 127.0.0.1
   Copy-Item (Join-Path (mkcert -CAROOT) 'rootCA.pem') "$env:USERPROFILE\Downloads\playlink-ca.crt"
   ```

4. Transfer **`playlink-ca.crt`** from your PC’s Downloads folder to your phone. On Android, open **Settings**, search for **CA certificate**, and install the `.crt` file you just created. Keep the private key files on your PC.
5. Open **PlayLink** from Start again. It will use the certificate and key from your Windows user folder. Open the new **`https://`** dashboard and scan its new QR code.

### Calibrate and steer

On your phone, tap **Enable tilt steering** and allow motion access if asked. Hold the phone like a steering wheel, with the screen facing you. Hold it steady and tap **Calibrate** to set your straight-ahead position.

Tilt left and right and watch the first number under **LEFT STICK** on the PC dashboard. If steering goes the wrong way, tap **Reverse**. Use the on-screen buttons or triggers for gas and brake, depending on your game’s settings.

## Troubleshooting

| If this happens | Try this |
|---|---|
| Your phone can’t open the QR link | Confirm both devices are on the same Wi-Fi. Keep PlayLink running and allow it through Windows Firewall on your private network when prompted. Some guest networks block connections between devices. |
| PlayLink says it can’t connect to ViGEmBus | Complete the driver setup, restart Windows, and open PlayLink again. |
| Windows sees your input but the game ignores it | Relaunch the game with your phone already paired and check the game’s controller settings. The game needs Xbox-style controller support. |
| Your phone says it needs a secure connection for motion | Check that the controller page starts with `https://` and that the phone trusts `playlink-ca.crt`. If your PC’s Wi-Fi IP changed, recreate the HTTPS certificate with the current IP. |
| You opened PlayLink twice | Close the extra PlayLink window and use the dashboard from the instance that’s already running. |

The PlayLink installer is unsigned, so Windows may show an unknown-publisher warning. Download it from this repository’s **Releases** page.

To stop PlayLink, close its running window on the PC.

[View the release and source code](https://github.com/singhanirudra007-lab/playlink/releases/tag/v0.1.0)
