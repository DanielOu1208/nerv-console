# NERV console

An unofficial custom frontend that restyles the T3 Code desktop app as the MAGI terminal from Neon Genesis Evangelion.

![A finished turn: the three MAGI units agree and the answer is boxed in green](images/finished.png)

![A file change waiting for approval](images/approval.png)

- The three MAGI units light up with what the agent does: Melchior reads, Balthasar edits, Casper runs.
- Approvals take over the chat with one large button for each choice.
- Finished steps shrink to small plates. Click them for the full list.
- The honeycomb glows blue while the agent works and red after a failed step.
- The context gauge flashes when it is nearly full.

It replaces only the window's contents. Your threads, agents and settings stay as they are.

## Install

You need macOS or Linux, about 6 GB of free space, and the T3 Code desktop app on the version in [t3code-version](t3code-version). Check yours in **About T3 Code**.

> A custom frontend runs with the desktop app's permissions. It can read your conversations and run commands, so install one only if you trust its code.

1. Install [Vite+](https://viteplus.dev/guide/), then open a new terminal.

   ```sh
   curl -fsSL https://vite.plus | bash
   ```

2. Get this repo and run the installer. It downloads T3 Code's source, adds the console and builds it, which takes a few minutes. It asks once for the name to show on your messages.

   ```sh
   git clone https://github.com/DanielOu1208/nerv-console.git
   cd nerv-console
   ./install.sh
   ```

3. In T3 Code, open **View → Use Custom Frontend…**, paste the path the installer printed, and choose **Trust and Use**.

To go back, choose **View → Restore Bundled Frontend**.

To change your name, edit `name.txt` and run `./install.sh` again.

## When T3 Code updates

The console has to match the installed app. Once this repo supports the new version, run `git pull` and `./install.sh`. Until then, go back to the bundled frontend if something looks broken.

## How it works

- [nerv/](nerv) holds the console: its components, styles and fonts.
- [t3code.patch](t3code.patch) holds the small edits that connect it to T3 Code's web app.
- [install.sh](install.sh) puts both on top of T3 Code's source and builds it.

## Credits and licenses

The code is under the [MIT License](LICENSE). The fonts keep their own licenses, which sit next to them in [nerv/fonts](nerv/fonts): Courier Prime and Shippori Mincho B1 (SIL Open Font License), and TeX Gyre Heros Condensed (GUST Font License).

This is a fan project. It is based on the [T3 Code](https://github.com/pingdotgg/t3code) source code but is not affiliated with, endorsed by or maintained by T3 Tools, Inc. It is also not affiliated with khara, inc. or any other owner of Neon Genesis Evangelion.
