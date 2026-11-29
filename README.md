<div align="center">

<img src="assets/banner.svg" alt="Teddy Bear Extension" width="100%">

<img src="assets/typing.svg" alt="Reacts live while Claude thinks · waves a magic wand · naps, eats honey, falls and cries" width="640">

<br>

<img alt="version" src="https://img.shields.io/badge/version-0.1-ff3b30?style=for-the-badge">
<img alt="three.js" src="https://img.shields.io/badge/3D-three.js-1fc8b4?style=for-the-badge&logo=threedotjs&logoColor=white">
<img alt="permissions" src="https://img.shields.io/badge/permissions-storage%20only-ffb347?style=for-the-badge">
<img alt="data" src="https://img.shields.io/badge/data%20collected-none-2ea44f?style=for-the-badge">

<br><br>

**[Features](#-ten-moods)** · **[Install](#-install-in-4-steps)** · **[How it works](#-how-it-works)** · **[Privacy](#-privacy)** · **[FAQ](#-faq)**

<img src="assets/divider.svg" width="100%" alt="">

</div>

## 🐻 What is it?

**Teddy Bear Extension** puts a glassy 3D teddy bear on your AI chat pages. It types, reads, searches and naps with you, and reacts live while **Claude**, **ChatGPT** or **Gemini** think, answer, search or create images.

| Site | Works |
|---|:---:|
| `claude.ai` | ✅ |
| `chatgpt.com` | ✅ |
| `gemini.google.com` | ✅ |

<img src="assets/divider.svg" width="100%" alt="">

## 🎭 Ten moods

<p align="center"><img src="assets/states.svg" alt="Think, Search, Create image, Answer, Type, Analyze, Sleep, Limit over, Feed, Fall" width="100%"></p>

- **Image-creation magic**: the bear waves a magic wand while a picture is being made.
- **Feed it**: apple, cookie or honey jar, four bites, crumbs, then hearts.
- **Naps when you are away**: choose 30 s, 1 min, 2 min or never.
- **Double-click to fall**: it cries, then gets back up by itself.
- **Limit over**: a sad reaction when your chat usage limit is reached.
- **Yours to tweak**: drag to move and rotate, wheel to resize, minimize to a bear-head bubble, flowers and idle activities on/off.

<img src="assets/divider.svg" width="100%" alt="">

## 🚀 Install in 4 steps

<p align="center"><img src="assets/install.svg" alt="Download, enable developer mode, load unpacked, open a chat" width="100%"></p>

<details open>
<summary><b>🟠 Chrome · Edge · Brave</b></summary>

1. **Download** this repo (**Code → Download ZIP**) and unzip it.
2. Open `chrome://extensions` (Edge: `edge://extensions`, Brave: `brave://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped `teddy-bear-extension` folder.
4. Open claude.ai, chatgpt.com or gemini.google.com. Reload the tab if it was already open.

</details>

<details>
<summary><b>🦊 Firefox (temporary add-on)</b></summary>

1. Download and unzip the repo as above.
2. Open `about:debugging` and click **This Firefox**.
3. Click **Load Temporary Add-on…** and select `manifest.json` from the unzipped folder.
4. Open a supported chat site and reload the tab.

> Temporary add-ons are removed when Firefox restarts. Load it again from `about:debugging`.

</details>

<img src="assets/divider.svg" width="100%" alt="">

## ⚙️ How it works

```mermaid
flowchart LR
    A([You chat]) --> B{Page state}
    B -->|typing| C[Bear types]
    B -->|model busy| D[Bear thinks / searches]
    B -->|image request| E[Magic wand]
    B -->|reply done| F[Bear celebrates]
    B -->|limit reached| G[Bear cries]
    B -->|idle| H[Bear naps]
    style A fill:#ff3b30,color:#fff,stroke:none
    style F fill:#1fc8b4,color:#fff,stroke:none
    style G fill:#ffb347,color:#000,stroke:none
```

## 🔒 Privacy

Runs offline, collects no data, and asks only for the `storage` permission to remember your bear settings.

## ❓ FAQ

<details><summary><b>The bear does not show up</b></summary>
Reload the chat tab after loading the extension, and make sure you are on one of the three supported sites.
</details>

<details><summary><b>Firefox forgot the extension</b></summary>
Temporary add-ons are removed when Firefox restarts. Load it again from <code>about:debugging</code>.
</details>

<details><summary><b>Can I change the nap time?</b></summary>
Yes: 30 s, 1 min, 2 min or never.
</details>

## 🌐 Showcase website

Website Link: [Click Here](https://teddy-bear-extension.pages.dev)

## 🙏 Credits

[three.js](https://threejs.org) (MIT) · Font Awesome Free icons (CC BY 4.0) · made by [itzme4](https://github.com/itzme4) · [Instagram](https://www.instagram.com/_itzme_4/)

<img src="assets/footer.svg" width="100%" alt="">
