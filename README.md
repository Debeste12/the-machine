<div align="center">

# THE MACHINE

**A local fan recreation of "The Machine" from *Person of Interest*.**

*"You are being watched."*

![Version](https://img.shields.io/badge/version-3.0-f5d90a)
![Platform](https://img.shields.io/badge/platform-Windows-0078D6)
![AI](https://img.shields.io/badge/AI-Ollama%20gemma3%3A12b-black)
![Local AI](https://img.shields.io/badge/AI-runs%20locally-33ff66)
![License](https://img.shields.io/badge/license-AGPL--3.0-blue)
![Stars](https://img.shields.io/github/stars/Debeste12/the-machine?style=social)

<img src="GIT-Picture/v3.0/demo.gif" alt="The Machine recognizing its ADMIN, watching a busy station, guarding a bag, building an evidence board and recognizing people through a phone" width="800">

**[What's new](#whats-new-in-v30)** · **[Quick start](#quick-start)** · **[Features](#what-it-can-do)** · **[Screenshots](#screenshots)** · **[Commands](#all-commands)** · **[Privacy](#privacy)**

</div>

---

## What is it?

The Machine is a surveillance-style terminal that runs on your own PC, in the browser. It watches your own cameras, recognizes faces and voices, gives everybody a role from the show (ADMIN, ASSET, THREAT and so on) and talks back through a local language model. It remembers who it saw, where and when, and uses that to answer your questions, look ahead and warn you.

> **Why it's different:** no cloud AI. Face recognition, speech, object detection and the language model all run on your own hardware, without an account or API key. Only the optional public cameras need a (free) Windy API key to work well. The few parts that do use the internet are listed under [Privacy](#privacy).

## Quick start

```
git clone https://github.com/Debeste12/the-machine.git
```

Double-click **`start.bat`**, sit in front of your webcam and type `/admin`. That's it. The first start downloads Ollama, `gemma3:12b` and whisper.cpp for you (see [Installation](#installation)).

After that, just say what you want:

```
i'm going to bed, watch my bag
remind me to eat at 17:00
where is my phone?
who was here yesterday?
i'm going to study math for 45 minutes
```

## What's new in v3.0

The biggest update so far. **Version 2.5 could watch. Version 3.0 also remembers, looks ahead and tells you about it, even when you are not there.**

| New | What it means for you |
|---|---|
| **Just say it** | No commands needed. Type "i'm going to bed, watch my bag" and it picks the commands itself, and shows which ones it used |
| **It contacts you** | Something happens while you are away? You get a message on your phone. One tap and you watch along live and type back |
| **God Mode** | Point your phone at somebody and it says who it is, when it last saw them and what it knows |
| **Predictions** | Every day it says who it expects and at what time, checks itself afterwards and gives itself a grade |
| **Evidence board and rewind** | Photos, red threads and theories around one person, and any day played back on the floor plan |
| **Your own rules** | `IF viktor AT garage AFTER 22:00 THEN ALERT`, and you can test a rule on the last two weeks first |
| **Secrets** | Sealed letters, messages hidden in a photo or in sound, vaults that need two people, and a trap that shows who leaked your text |
| **An assistant for every day** | Reminders, a focus timer, "where is my phone?", and one search box for everything |
| **Sees better** | Recognizes you with a bright window behind you, in a dark room or far away, and warns when a camera is covered or turned |
| **Nothing gets lost** | It asks before something is erased, and "undo that" brings it back |

### It keeps watch while you sleep

<table>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/night.jpg" alt="Going to bed"></td>
<td width="50%"><img src="GIT-Picture/v3.0/morning.png" alt="The next morning"></td>
</tr>
<tr>
<td width="50%"><b>"i'm going to bed, watch my bag"</b>: it finds the commands by itself and starts guarding</td>
<td width="50%"><b>The next morning</b>: your bag was moved at 03:11, what is on today and who it expects</td>
</tr>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/guard.jpg" alt="Guard log"></td>
<td width="50%"><img src="GIT-Picture/v3.0/defense.jpg" alt="Defense mode"></td>
</tr>
<tr>
<td width="50%"><b>Guard log</b> (<code>/guard log</code>): the photo before and after, side by side</td>
<td width="50%"><b>Defense mode</b>: a stranger who tries <code>/admin</code> becomes THREAT TO SYSTEM</td>
</tr>
</table>

### It finds you on your phone

<table>
<tr>
<td width="33%"><img src="GIT-Picture/v3.0/phone-contact.png" alt="Contact"></td>
<td width="33%"><img src="GIT-Picture/v3.0/phone-godmode.png" alt="God Mode"></td>
<td width="33%"><img src="GIT-Picture/v3.0/phone-calculator.png" alt="Calculator"></td>
</tr>
<tr>
<td width="33%"><b>Contact</b>: somebody sits at your desk. Watch along live and ask a question</td>
<td width="33%"><b>God Mode</b>: who is that, when did it last see them, what does it know?</td>
<td width="33%"><b>A calculator?</b> It really works, and hides a secret line to The Machine</td>
</tr>
</table>

### It thinks ahead

<table>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/board.png" alt="Evidence board"></td>
<td width="50%"><img src="GIT-Picture/v3.0/expect.jpg" alt="Predictions"></td>
</tr>
<tr>
<td width="50%"><b>Evidence board</b> (<code>/board</code>): photos, red threads and theories, with what speaks for and against</td>
<td width="50%"><b>Predictions</b> (<code>/expect</code>): who comes today and at what time, and a grade for how often it was right</td>
</tr>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/protocols.png" alt="Protocols"></td>
<td width="50%"><img src="GIT-Picture/v3.0/rewind.png" alt="Rewind"></td>
</tr>
<tr>
<td width="50%"><b>Protocols</b> (<code>/protocol</code>): your own rules, tested on the last 14 days</td>
<td width="50%"><b>Rewind</b> (<code>/rewind</code>): play a day back and see who walked where</td>
</tr>
</table>

### It keeps a secret

<table>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/canary.png" alt="Canary trap"></td>
<td width="50%"><img src="GIT-Picture/v3.0/declassify.png" alt="Declassified file"></td>
</tr>
<tr>
<td width="50%"><b>Canary trap</b> (<code>/canary</code>): everybody gets a slightly different text, so a leak shows who it was</td>
<td width="50%"><b>Declassified</b> (<code>/declassify</code>): a file as an official document with black bars</td>
</tr>
</table>

## What it can do

**It looks like the show**

- **The boxes from the show.** Everybody in view gets a box in the color of their role: thick rounded corners, a dashed line and the role below it. Prefer something calmer? `/style` switches to thin classic corners, and back again. [See both](#two-box-styles).
- **Machine view.** `/pov` fills the screen with the world as The Machine sees it, without names.

**It sees**

- **Faces and roles.** Register yourself as ADMIN and tag others as ANALOG INTERFACE, ASSET, FRIENDLY, INDIGO, IRRELEVANT or THREAT. The role of the face at the desk decides which commands and answers somebody gets. It also estimates age and mood.
- **Voices.** Speech input through whisper.cpp, and voiceprints so it knows who is talking.
- **Far away and look-alikes.** It zooms in on small faces in the distance. When a new face looks a lot like somebody it knows, it asks first and takes extra scans to tell them apart.
- **Faces that change.** New glasses, a beard or another haircut: it slowly learns along, but only when it is sure who it is.
- **People, objects and weapons.** One model finds people and things, a separate one looks for weapons. When somebody turns around, the name stays with the body for a while.
- **More cameras.** Phones work as extra cameras, at home or from outside, and so do public webcams near you. A camera that is unplugged or in use elsewhere is reported, and picked up again by itself.
- **Difficult light.** In a dark room, or with a bright window behind you, it looks for faces in a brightened copy of the picture.
- **Tampering.** It warns when a camera is covered, turned away or frozen.

**It remembers**

- **Subject files** with notes, visits and photos per person. Say "remember ..." in the chat to store something.
- **Timeline, network, cases and floor plan:** who was where and when, who knows who, and every threat as a numbered case.
- **Answers to plain questions:** "where is my phone?", "who was here yesterday?", "when did someone bring a package?", with what it really saw.
- **Everything on disk too,** with daily snapshots, backup, restore, export and import. "undo that" brings back a note, a person, a message or a whole file. Damaged data is repaired at the start, and it keeps a copy of the original.

**It thinks**

- **Threat assessment.** Everybody gets a threat and a risk score, with the reasons behind it.
- **Numbers.** It issues a number by itself when somebody is in danger or is dangerous, and weighs the explanations first.
- **Patterns.** It learns who usually shows up where and when. It notices who follows or avoids someone, who comes later than usual and who meets in secret.
- **Predictions.** Who it expects today and at what time. The list is sealed in the log, so it cannot be changed afterwards.
- **Next camera.** When somebody walks out of view, it says at which camera it expects them, how sure it is and in how many seconds. It also keeps track of how often that was right.

**It helps**

- **Plain English or Dutch.** Say what you want, or press **F1** for a page with eight things in plain language and a few switches.
- **Reminders and focus.** On a time, or when somebody walks in. The focus timer only runs while you are really working.
- **Search everything.** **Ctrl+K** finds people, notes, reminders, cases, events and commands.
- **Local AI.** Chat with The Machine through Ollama (`gemma3:12b`). It can also look at the camera image and uses facts from its own memory.

**It keeps watch**

- **Vigil.** When nobody is around the screen goes black, but it keeps watching and tells you who was there.
- **Guards and tripwires.** Watch an object on your desk, or draw a line in the picture and see who crosses it.
- **Your phone.** Messages, live view, God Mode and a remote control.
- **While you are away.** A quiet report of who sat at your PC, what they tried, and when the PC was used while The Machine was off.
- **Modes.** Monitoring, surveillance (visitor log), defense, standby and debug.

**It keeps secrets**

- **Dead drops and video messages** that only open when the right person sits alone at the desk, with proof that they were read.
- **Hidden messages** in a sealed letter, a photo, a sound or on paper, and secret sentences, head tilts and knocks that run a command.
- **Vaults and keys.** A secret that only opens with two people, a password and 2FA vault, and a secret cut into pieces.
- **Out of sight.** A working calculator with a secret line behind it, a boring spreadsheet over the whole screen, and a window that goes blank as soon as somebody joins you.

## Screenshots

![Main screen](GIT-Picture/v3.0/live.jpg)

**Main screen**: everybody in view gets a box like in the show, your desk stays visible in the corner, and "show me the platform camera" just works.

<table>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/machine-view.jpg" alt="Machine view"></td>
<td width="50%"><img src="GIT-Picture/v3.0/feeds.jpg" alt="Feeds"></td>
</tr>
<tr>
<td width="50%"><b>Machine view</b> (<code>/pov</code>): the world as The Machine sees it. Nobody is called by name here</td>
<td width="50%"><b>Feeds</b>: all cameras side by side</td>
</tr>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/overview.png" alt="Overview"></td>
<td width="50%"><img src="GIT-Picture/v3.0/start.png" alt="Start page"></td>
</tr>
<tr>
<td width="50%"><b>Overview</b>: threat level, numbers, cases and who it expects today</td>
<td width="50%"><b>Start page</b> (F1): eight things in plain language, the rest per topic</td>
</tr>
</table>

### Two box styles

Type `/style` to switch. The small camera pictures, Machine view and a phone that you use as a camera follow along.

<table>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/style-series.jpg" alt="Series style"></td>
<td width="50%"><img src="GIT-Picture/v3.0/style-classic.jpg" alt="Classic style"></td>
</tr>
<tr>
<td width="50%"><b>Series</b>: the boxes from the show, with the role below. This is the default</td>
<td width="50%"><b>Classic</b>: thin corners, with the role in a label on top</td>
</tr>
</table>

<details>
<summary><b>The console, page by page</b></summary>

<br>

<table>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/subjects.png" alt="Subjects"></td>
<td width="50%"><img src="GIT-Picture/v3.0/numbers.png" alt="Numbers"></td>
</tr>
<tr>
<td width="50%"><b>Subjects</b>: every known person and their role</td>
<td width="50%"><b>Numbers</b>: who is in danger or dangerous</td>
</tr>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/timeline.png" alt="Timeline"></td>
<td width="50%"><img src="GIT-Picture/v3.0/network.png" alt="Network"></td>
</tr>
<tr>
<td width="50%"><b>Timeline</b>: who was at which camera and when</td>
<td width="50%"><b>Network</b>: who knows who</td>
</tr>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/cases.png" alt="Cases"></td>
<td width="50%"><img src="GIT-Picture/v3.0/log.png" alt="Log"></td>
</tr>
<tr>
<td width="50%"><b>Cases</b>: threats become numbered cases</td>
<td width="50%"><b>Log</b>: everything The Machine notices</td>
</tr>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/map.png" alt="Map"></td>
<td width="50%"><img src="GIT-Picture/v3.0/dossier.jpg" alt="Subject file"></td>
</tr>
<tr>
<td width="50%"><b>Map</b>: floor plan with cameras, people in view and walking routes</td>
<td width="50%"><b>Subject file</b> with threat and risk score, and the reasons</td>
</tr>
</table>

</details>

<details>
<summary><b>More screenshots</b></summary>

<br>

<table>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/search.png" alt="Search"></td>
<td width="50%"><img src="GIT-Picture/v3.0/week.png" alt="Your week"></td>
</tr>
<tr>
<td width="50%"><b>Search</b> (Ctrl+K): one box for everything</td>
<td width="50%"><b>Your week</b> (<code>/week</code>): desk time, focus and who was here</td>
</tr>
<tr>
<td width="50%"><img src="GIT-Picture/v3.0/nightvision.jpg" alt="Night vision"></td>
<td width="50%"><img src="GIT-Picture/v3.0/startup.png" alt="Startup"></td>
</tr>
<tr>
<td width="50%"><b>Night vision</b> (<code>/night</code>): it brightens the picture by itself</td>
<td width="50%"><b>System startup</b></td>
</tr>
</table>

</details>

> **About these screenshots:** they were made with v3.0 in a separate test browser without a webcam, graphics card or language model, so the status block was filled in the way it looks on a normal installation. The person at the desk, the hooded visitor, the people on the phone and all portraits are drawings, and The Machine was told where their faces are. The night was played with a clock that jumps ahead. The busy places are free stock videos from Pexels: [New York subway station](https://www.pexels.com/video/34573860/), [Kamakura station stairs](https://www.pexels.com/video/34654547/), [Train station](https://www.pexels.com/video/12102022/) and [Grand Central Terminal](https://www.pexels.com/video/19415219/) (all under the [Pexels license](https://www.pexels.com/license/)). The boxes around those people were really found by The Machine, and they only appear as IRRELEVANT or UNKNOWN. Names, files, numbers and scores come from a made-up memory and are not linked to anyone in the videos; the patterns, predictions and grade were calculated by The Machine itself.

## Requirements

- Windows 10 or 11
- Chrome, Edge or Firefox
- A webcam
- About 10 GB of free disk space and an internet connection for the first start
- Optional: an NVIDIA GPU for fast speech recognition with whisper

Ollama, the `gemma3:12b` model and whisper.cpp are installed automatically by `start.bat`.

## Installation

1. Download this repository (**Code > Download ZIP**) and unzip it, or clone it:
   ```
   git clone https://github.com/Debeste12/the-machine.git
   ```
2. Double-click **`start.bat`**. That's it.

On the first start, `start.bat` (through `setup.ps1`) installs everything that is not in this repository by itself:

- **whisper.cpp** for speech input: the CUDA build if an NVIDIA GPU is found, otherwise the CPU build, in `whisper/bin/Release/`, plus the model `whisper/ggml-small.bin` (about 470 MB)
- **Ollama** via `winget` (or the official installer if winget is missing), followed by `ollama pull gemma3:12b` (about 8 GB)
- **cloudflared.exe** for the phone camera tunnel

The first start takes a while because of these downloads. After that, each start only does a quick check. If a step fails, The Machine starts without that part and tries again next time.

`start.bat` starts everything in its own minimized window: the web server, the camera server, the Cloudflare tunnel (`cloudflared.exe` is downloaded automatically the first time), Ollama and whisper. Then it opens The Machine in your browser.

**Updating from v2.5?** Put the new files over the old ones, or use `git pull`. Your memory, in the browser and in `data/`, stays where it is.

<details>
<summary><b>Using your GPU (optional)</b></summary>

<br>

The Machine runs a lot of AI at the same time, so a GPU makes a big difference. Three parts can use it:

| Part | Runs on | How |
|---|---|---|
| Face recognition (face-api) | GPU through the browser | WebGL |
| Language model (Ollama, `gemma3:12b`) | GPU through Ollama | outside the browser |
| Speech input (whisper.cpp) | GPU with an NVIDIA card | CUDA build, chosen by `setup.ps1` |

Person tracking (YOLOX), the weapon net and voice ID run on the CPU (ONNX Runtime with WebAssembly), whatever your settings are.

**Check first.** After the boot screen, look at **AI BACKEND** at the top. `GPU // RTX 3080` (or the name of your card) means face recognition runs on the GPU. `CPU // ...` or `CPU // SOFTWARE` means the browser is not using your GPU. Yellow means it runs on a weak GPU, such as built-in Intel graphics.

**1. Turn on hardware acceleration in the browser**

- **Chrome:** go to `chrome://settings/system` and turn on **Use graphics acceleration when available**. Click **Relaunch**.
- **Edge:** go to `edge://settings/system` and turn on **Use graphics acceleration when available**. Restart Edge.
- **Firefox:** go to **Settings > General > Performance**, uncheck **Use recommended performance settings** and check **Use hardware acceleration when available**. Restart Firefox.

**2. Check that the browser sees your GPU**

Open `chrome://gpu` (Chrome) or `edge://gpu` (Edge). Under **Graphics Feature Status**, **WebGL** should say **Hardware accelerated**. If it says *Software only* or *Disabled*, update your graphics driver (NVIDIA, AMD or Intel website) and restart the browser. In Firefox, open `about:support` and look at **Graphics > Compositing** and **WebGL 1 Driver Renderer**.

**3. Pick the fast GPU in Windows (laptops with two GPUs)**

Many laptops have a built-in Intel or AMD GPU next to a fast NVIDIA or AMD card, and Windows often gives the browser the slow one.

1. Open **Settings > System > Display > Graphics**.
2. Find your browser in the list (or add it with **Browse**, for example `C:\Program Files\Google\Chrome\Application\chrome.exe`).
3. Click it, choose **Options** (Windows 10) or the dropdown (Windows 11), and select **High performance**.
4. Close the browser completely and start The Machine again.

On NVIDIA cards you can also do this in the **NVIDIA Control Panel > Manage 3D settings > Program Settings**: pick your browser and set **High-performance NVIDIA processor**.

**4. Check Ollama**

Ollama uses your NVIDIA or AMD GPU by itself, as long as your graphics driver is up to date. To check, open a command prompt while The Machine is running and type:

```
ollama ps
```

The **PROCESSOR** column should say `100% GPU`. If it says something like `40%/60% CPU/GPU`, the model does not fit in your video memory. `gemma3:12b` needs about 8 GB or more; with less VRAM it still works, but answers are slower.

No good GPU? `/performance lite` switches to a lighter mode.

</details>

## First steps

1. Sit alone in front of the camera and type `/admin` to register your face as ADMIN.
2. Change the default sudo password (`admin`) right away with `/password`.
3. Press **F1**, or just say what you want.

| Key | What it does |
|---|---|
| **F1** | Start page: eight things in plain language, switches and everything per topic |
| **F2** | The console, see below |
| **Ctrl+K** | Search everything: people, notes, reminders, cases, events and commands |
| **Ctrl+Space** or **MIC** | Talk instead of type |
| **Tab** | Finish a command, also names, times and options |
| **Esc** | Close a window. What you had typed in it is back when you open it again within 30 minutes (kept in memory only, never passwords) |

When somebody joins you, a secret window goes blank and ignores the keyboard (except Esc) until you are alone again.

## The console

Press **F2** (or type `/console`) for a second screen with everything The Machine has seen. Press F2 or Esc to close it again. Switch pages with a click, with **PgUp** and **PgDn** or with `/console <page>`. A subject file opens on top of the console, so closing it brings you back to where you were.

| Page | What you see |
|---|---|
| **START** | Eight things in plain language, the switches you need most, and everything else per topic |
| **OVERVIEW** | Threat level over 24 hours, numbers, cases, who is where, who it expects today and the latest events |
| **FEEDS** | All camera feeds; click one to make it the main view |
| **SUBJECTS** | Everyone The Machine knows, with their role; FILE opens the subject file |
| **NUMBERS** | Active and resolved numbers: who is in danger or dangerous |
| **TIMELINE** | Who was at which camera and when; RANGE and GROUP buttons on top |
| **NETWORK** | Who knows who and who was seen together; click a person to see their connections |
| **CASES** | Threats and weapons as numbered cases, OPEN or ALL |
| **LOG** | One log for everything The Machine notices, filterable by category, severity and text |
| **MAP** | Floor plan with your cameras, who is where and walking routes |
| **REWIND** | Go back in time on the floor plan |
| **BOARD** | Evidence board: photos, connections and theories around one person |
| **PROTOCOLS** | Your own rules, such as `IF unknown AT entrance 2 MIN THEN CASE` |

**Map editing (ADMIN only):** on the MAP page, EDIT lets you drag and rotate cameras. **AUTO LAYOUT** lets gemma3 look at each camera, name the room (KITCHEN, HALLWAY ...) and place the cameras using the walking routes from the timeline. UNDO AUTO restores the previous map and CLEAR ROOMS removes the room boxes. You can also load a picture of your own floor plan (LOAD FLOORPLAN). To make the map more exact, click the same spot in two camera images (LINK POINTS), type a real distance (SET SCALE), stand where two cameras see you (STAND ON A SPOT) or let a phone turn around once (SCAN ROOM).

The console only shows what your role is allowed to see (ADMIN, ANALOG INTERFACE and ASSET can open it). Did you leave the console or a file open and does somebody else sit down? Then it closes after a few seconds. Back within ten minutes? Then it is open again, on the same page.

## All commands

Click a topic to open its list. You do not have to learn these: just say what you want, or press **F1**. `/help` is short, `/help 1` to `/help 7` shows one topic and `/help all` lists everything. Most commands need the right clearance, and the secret ones only work when you are alone.

<details>
<summary><b>Every day</b>: reminders, focus, questions, messages</summary>

| Command | What it does |
|---|---|
| `/remind <when> <what>` | Reminder on a time, after a while, or when somebody arrives. It stays on screen until you have seen it |
| `/focus <minutes> [what]` | Work timer that stops when you walk away or grab your phone. `/focus` = this week |
| `/briefing` | Situation report: threat level, numbers, cases, who was seen |
| `/briefing today` | Your day: reminders and what happened last night |
| `/briefing missed [hours]` | What happened while you were away |
| `/week` | Your last seven days: when you were at your desk, focus and who was here |
| `/where <thing>` | Where it last saw your phone, bag, cup, bottle or book, with a photo |
| `/recall [words]` | Search what the cameras saw, with photos: "red jacket", "package", a name, "yesterday" |
| `/screen [name]` | Watch a part of your screen: it tells you when that changes or stops moving |
| `/capsule <when>` | A message to yourself with a photo of now, for example `/capsule 1 year` |
| `/video <name>` | Record a video message that only plays when that person sits alone at the desk |
| `/note [name] [text]` | Read the notes in a file, or add one |
| `/qr [text]` | QR code for a link, some text or your wifi (`/qr wifi <network>`) |
| `/nod on` | Answer a reminder with your head: nod = done, shake = again in ten minutes |
| `/cards on` | A card with who just came in, and how long ago it last saw them |
| `/talk` | How it understands plain sentences: on, off, and what it learned from you |

</details>

<details>
<summary><b>Who is who</b>: faces, files and photos</summary>

| Command | What it does |
|---|---|
| `/admin` | Register your face as ADMIN |
| `/tag <type> [name]` | Give the nearest unknown face a role (ask the person first!) |
| `/people` | List all profiles |
| `/dossier [name]` | Open a subject file |
| `/identify` | Who is in this photo? You can also drop a photo on the screen |
| `/album` | Choose a pile of photos: who is in which one, and who was together |
| `/rename <name> <new name>` | Change the name of a profile |
| `/changetag <name> <type>` | Change a role |
| `/rescan <name>` | Six extra face scans, for example when somebody looks like a brother or sister |
| `/train` | Extra scans of the person in view, for better recognition |
| `/review` | Check recent recognitions and correct them (ADMIN only) |
| `/watch <name>` | Alert as soon as that person comes into view. `/watch` = list |
| `/follow [me\|name\|off]` | The main view follows a person from camera to camera |
| `/link <a> + <b> [relation]` | Store a relation between two people. `/link <name>` shows connections |
| `/unlink <a> + <b>` | Remove a stored relation |
| `/voiceprint [name]` | Record a voiceprint, so it knows who is talking |
| `/scan` | Let The Machine look at the camera image |
| `/forget <name>` | Erase somebody everywhere: file, log, map, messages and predictions |

</details>

<details>
<summary><b>Find out</b>: predictions, evidence and time travel</summary>

| Command | What it does |
|---|---|
| `/expect [name]` | Who it expects today and at what time, whether yesterday was right, and a grade |
| `/board [name]` | Evidence board: photos, red threads and theories about one person |
| `/rewind [yesterday] [14:30]` | Play a day back on the floor plan |
| `/alibi <name\|all> <camera> <time>` | Who can have been there at that moment? |
| `/shadow` | Who acts differently: follows or avoids someone, comes later, meets in secret |
| `/trace on` | Remember unknown faces that keep coming back (off by default, forgotten after 14 days) |
| `/declassify <name>` | Turn a file into an official document with black bars, and save it as an image |
| `/threat [name]` | Threat assessment of a subject, with the reasons |
| `/numbers` | Who is in danger or dangerous |
| `/number <nr> [close\|right\|wrong]` | Show or close a number, or say whether it was right |
| `/cases` | All cases, open or closed |
| `/case <nr> [close\|open\|note] [text]` | Show, close, reopen or add a note to a case |
| `/pov` | The world as The Machine sees it, full screen. `/pov auto 10` = by itself after ten minutes |

</details>

<details>
<summary><b>Watch the room</b>: cameras, objects and your own rules</summary>

| Command | What it does |
|---|---|
| `/cams [nr]` | Camera feeds and how to add a phone. With a number: make that camera the main view |
| `/nearby on` | Public cameras near you as extra feeds, see [Public cameras](#public-cameras-windy-api-key) |
| `/guard add <object>` | Watch an object on your desk. `/guard log` shows the photo before and after |
| `/wire add <name>` | Draw a line in the picture and see who crosses it |
| `/noise on` | Remembers when it was loud while you were away. Only the volume, nothing is recorded |
| `/approach on` | A thin line fills up when somebody is on their way to you |
| `/tamper [on\|off\|log]` | Alarm when a camera is covered, turned away or frozen |
| `/night [on\|off\|auto]` | Night vision: brighter images for recognition |
| `/autodefense [on\|off]` | Go to DEFENSE mode by itself, or not |
| `/protocol add IF ... THEN ...` | Your own rules. `/protocol examples` helps you start, `/protocol test` tries a rule on the last 14 days |

</details>

<details>
<summary><b>Keep it secret</b>: messages, vaults and hiding</summary>

| Command | What it does |
|---|---|
| `/drop <name> <message>` | Dead drop: a message that only opens when that person sits alone at the desk. `/drop proof` shows who read it |
| `/secret <name> <text>` | A classified note in a file, only visible when you are alone |
| `/cipher` | Secret messages: a sealed `letter`, hidden in a `photo`, as `sound`, or with a code book on `paper` |
| `/signal` | Secret signs: a `sentence`, a head `tilt` or a `knock` runs a command |
| `/vault add <name> <title>` | A secret that only opens when you are both there, each with your own code |
| `/keys` | Passwords and 2FA codes, encrypted and only visible when you are alone |
| `/split` | Cut a secret into pieces, for example 3 of 5 needed |
| `/eyes` | A text that is only readable while you are alone and looking at it |
| `/canary` | Give everyone a slightly different text, and find out who leaked it |
| `/sign new <name>` | A word of the day against fake voices on the phone |
| `/scrub` | What does this photo give away? Black out faces and save a clean copy |
| `/burner new` | Your phone becomes a calculator with a secret line behind it |
| `/covert on` | Somebody next to you? Warnings hide in the first letters of boring system lines. `/decode` explains them |
| `/cover` | A boring spreadsheet over the whole screen |
| `/inquiries` | What it is looking into by itself, with the evidence |

</details>

<details>
<summary><b>While you are away</b>: watching, reports and locks</summary>

| Command | What it does |
|---|---|
| `/vigil on` | Keep watch while nobody is here: black screen, calm watching, laptop stays awake |
| `/contact on` | Message on your phone when something happens, see [Contact on your phone](#contact-on-your-phone) |
| `/witness` | Who sat at your PC while you were away |
| `/offline` | When the PC was used while The Machine was off |
| `/typist on` | Recognize by the rhythm of typing that somebody else is at the keyboard. What is typed is never kept |
| `/bait add <name>` | A fake file that takes a photo of whoever opens it |
| `/contingency 48h <name> <message>` | If it does not see you for that long, it locks everything and leaves a message |
| `/pass <name> <role> <2h>` | Temporary extra clearance |
| `/seal` | Encrypt everything and stop. It only opens again with your password |
| `/lock` | End TEMP ADMIN right away |

</details>

<details>
<summary><b>The Machine itself</b>: settings, memory and checks</summary>

| Command | What it does |
|---|---|
| `/console [page]` | Open the console (F2). `/overview`, `/timeline`, `/network` and `/map` open that page right away |
| `/mode [name]` | Switch between monitoring, surveillance, defense, standby and debug |
| `/log` | Visitor log from surveillance mode |
| `/remote` | Use your phone as a remote control |
| `/status` | What the camera sees right now |
| `/systemcheck` | Check AI, voice, cameras, models, server and tunnel. `faces` = how well are faces recognized, `laptop` = guided test |
| `/fieldtest` | Guided test of everything your phone can do |
| `/memory` | What is stored in the browser and on disk |
| `/backup` / `/restore [date]` | Write a snapshot to disk, or load one |
| `/export` / `/import` | Save everything to one file, or load such a file |
| `/verify` | Check that nobody changed the log |
| `/tune` | What it learned from your corrections |
| `/performance [auto\|full\|lite]` | Lighter mode for a PC without a good GPU |
| `/lang en\|nl` | Language of The Machine |
| `/voice en\|nl\|auto` | Language for voice input |
| `/style` | Switch between the thick boxes from the show and the thin classic ones ([see both](#two-box-styles)) |
| `/connect` | Reconnect to Ollama |
| `/password` | Change the sudo password |
| `/sudo_admin` | Become TEMP ADMIN for ten seconds, with the sudo password |
| `/clear` | Clear the terminal |
| `/reboot` / `/exit` | Restart or shut down everything |

Older names such as `/recap`, `/diagnostics` and `/knock` still work.

</details>

## Good to know

### Contact on your phone

When something happens while you are away, The Machine sends your phone a message. One tap and you watch along. No app, no account and free.

1. Press **F1**, switch CONTACT ON MY PHONE on and scan the code with your phone.
2. On an iPhone (iOS 16.4 or newer): tap Share, then Add to Home Screen.
3. Open the new icon and allow messages.

Your PC has to be on and connected to the internet, and started with `start.bat` (that opens the Cloudflare tunnel).

<details>
<summary><b>When it sends a message, and what you can do on your phone</b></summary>

- **Always when you are away:** a weapon, a camera that is covered or gone and a guarded object that was moved. It keeps trying for twelve hours if there is no internet.
- **At most one message every ten minutes:** somebody it does not know, or a new number.
- **Only if you asked:** somebody it knows ("warn me when kade is here"). Never while you are there yourself.
- The lock screen only shows a number. On the same page you can choose to see who and where.
- RELEVANT and IRRELEVANT under a message teach it when it may disturb you. Three times IRRELEVANT in a row and it keeps quiet about that. Or type it: "no more messages about strangers". Weapons, cameras and guarded objects always get through.
- Type something back: ask a question ("who is there?", "what is he doing?"), show a text on the screen of your PC ("say I am almost there") or ask for a warning. Nothing of this shows on the PC, except the text you send. Commands never work from the phone.
- LISTEN reads messages and answers out loud. It only speaks on the phone, never on the PC.
- There is no website behind it: the phone keeps the page itself. The address of your PC changes at every start, and every message brings the new one along.
- No internet for a moment? What you type and open is sent later by itself, and messages your phone missed appear as soon as the line is open.
- SEND A TEST and the trial of ten messages show how many arrived, and how fast. TEST EVERYTHING STEP BY STEP (or `/fieldtest`, or just say "test my phone") walks you past all of it in about ten minutes and ends with a report without names, photos or addresses.
- Forget somebody with `/forget` and your phone also erases its messages and questions from before that moment, as soon as the line is open.

</details>

### God Mode

Tap GOD MODE on that page on your phone and point it at somebody. The Machine says who it is, when it last saw that person, what it knows, and what its other cameras see right now.

- It only recognizes people you added. Everybody else stays UNKNOWN.
- Nothing your phone sees is kept: no photo, no face, no line in the log.
- It stops by itself after an hour. Close the page and your camera goes off; come back and it continues with the time that was left.
- You can type "who is this?" or "what do you see?", and with LISTEN on it says who is in front of you.
- Your phone sends small pictures to your PC all the time. Outside wifi that uses mobile data, up to a few hundred MB for a whole hour.

### The calculator

`/burner new` shows a QR code. Scan it and your phone gets a calculator that really calculates. Type your own code and **=**, and a line to The Machine opens: live cameras, who is there, messages, and buttons to cover the screen, go to standby or lock everything. The page tells you the rest when you pair it.

### How the grade works

`/expect` shows today's list, whether yesterday was right and a grade over the last 30 days. You can also just ask: "who is coming today?" or "is Lena coming today?". Only you see it, and only when you are alone at your desk.

- It only counts what its own cameras saw: who was there on which day, and in which half hour. It needs at least five days before it says anything about a person.
- The list is made once, the first time it starts on a day (a day runs from 04:00 to 04:00). A fingerprint of every line goes into the sealed log. If a line is changed later, it says so and does not count it.
- Things anyone could guess are left out ("you will be at your laptop today").
- Hours in which it was off, or had no camera, do not count as right or wrong.
- The grade runs from 1 to 10 and appears after 30 predictions. A 5.5 means: as good as a simple guess.
- `/forget` also erases somebody's predictions.

### Adding a phone as a camera

Type `/cams` in The Machine. It shows the address and the pairing code. Open that address on your phone. On the local network you install the certificate once first; via the Cloudflare tunnel this is not needed.

### Public cameras (Windy API key)

Without a key, `/nearby` only searches OpenStreetMap and finds very few cameras. A Windy key is free:

1. Log in on [api.windy.com/keys](https://api.windy.com/keys) and make a key for **Webcams**.
2. Type `/nearby key` in The Machine and paste the key in the window.
3. Type `/nearby on`.

The key is kept with the rest of the memory, in your browser and in `data/`, so it does not end up in Git. `/nearby clear` erases it.

### Memory core

The Machine keeps its memory in the browser and also on disk, in the `data/` folder next to `index.html` (`data/state.json` plus snapshots in `data/snapshots/`). This folder is never uploaded to Git. `/memory` shows what is stored, `/backup` writes a snapshot, `/restore` brings one back, and `/export` and `/import` move everything to another PC in one file. Your sudo password is never part of a copy, so set it again with `/password` on a new PC.

### Clearance levels

Commands are only allowed for the role of the face in front of the desk camera. The same goes for plain questions: somebody who may not open files gets no answer to "who was here today?" either.

| Role | May do |
|---|---|
| **ADMIN** | Everything |
| **ANALOG INTERFACE**, **ASSET** | Most things, but not your settings and private functions |
| **FRIENDLY**, **INDIGO** | Leave a message, a few harmless commands |
| **IRRELEVANT** | Almost nothing |
| **THREAT** | Nothing. Trying a command anyway makes them THREAT TO SYSTEM |

## Project structure

```
index.html          the whole app (UI, recognition, chat)
zender.html         camera page for phones, also the remote control
calc.html           working calculator with a secret line behind it
contact.html        page your phone keeps for messages and watching along (with contact-sw.js)
start.bat           starts everything
server.ps1          local web server (port 8080)
camserver.ps1       HTTPS camera server for phones
public.ps1          looks up public cameras near you (only when you turn it on)
signal.ps1          signalling for the camera connections
pcuse.ps1           reads when the PC was used while The Machine was off
push.ps1            passes an encrypted message on to your phone (only when you turn it on)
setup.ps1           first-run installer (whisper, Ollama, gemma3:12b)
ollama.ps1          starts Ollama
weapon-worker.js    weapon detection in a background worker
core/               analysis: threat score, numbers, patterns of life, predictions, events, memory
ui/                 console pages, windows and the phone parts
data/               memory on disk (created on first start, not in Git)
lib/                face-api.js and ONNX Runtime
models/             face, voice, person and weapon models
```

## Privacy

- Recognition, speech and the AI run on your own PC. Face profiles, voiceprints and your files are never uploaded.
- `start.bat` opens a Cloudflare tunnel, so a phone can connect from outside your home. The address changes at every start and a phone needs the pairing code. Close the TUNNEL window if you do not want this.
- A phone camera sends its picture to your PC over an encrypted WebRTC connection. Google's public STUN server is used to set that connection up and sees your IP address, not the picture.
- The page loads two fonts from Google Fonts, and the first start downloads the programs and models listed under [Installation](#installation).
- `/offline` reads the times of events such as sleep, wake and sign-in from the Windows event log. No user names are passed on, and the result stays on your PC.
- Public cameras are off by default. If you turn them on, your approximate location is sent to OpenStreetMap and, with a key, to Windy.
- Contact on your phone is off by default. If you turn it on, messages go to your phone through Apple (Android: Google). They are encrypted on your PC first, so only your phone can read them. When you watch along, the image goes encrypted to your own phone and nowhere else. In God Mode the pictures of your phone go encrypted to your own PC, and it keeps none of them.
- Face and voice profiles, dossiers and settings are stored in your browser (localStorage) and in the local `data/` folder, never in this repository. The files in `data/` are not encrypted unless you use `/seal`, so do not share that folder.
- The pairing code, certificates, signalling files and logs, backups and the `data/` folder are excluded through `.gitignore`.
- Only use it on people who know about it and agree. Recording or identifying people without their consent may be illegal where you live (for example under the GDPR in the EU).

## Contributing

Contributions are welcome. Open an [issue](https://github.com/Debeste12/the-machine/issues) with a bug or idea, or send a pull request.

If you like the project, a ⭐ helps other fans of the show find it.

## License

Copyright (C) 2026 Debeste12

The Machine is free software: you can redistribute it and/or modify it under the terms of the [GNU Affero General Public License v3.0](LICENSE) as published by the Free Software Foundation. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY. Third-party components keep their own licenses, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Disclaimer

This is a non-commercial fan project. *Person of Interest* and "The Machine" belong to their respective owners.
