# 🤖💕 AI4Luv

Currently not maintained. Working on it :)

> An interactive AI-powered robot companion for Raspberry Pi that creates personalized deepfake images based on voice commands.

![Python](https://img.shields.io/badge/Python-3.11+-blue.svg)
![Platform](https://img.shields.io/badge/Platform-Raspberry%20Pi-red.svg)
![License](https://img.shields.io/badge/License-MIT-green.svg)

---

## 📖 Overview

AI4Luv is a fun, interactive robot application that listens to your voice commands and generates AI-powered images using deep fake technology. Tell it what you want to see, and it will create personalized images featuring you and your partner in various scenarios!

The system uses a multi-threaded architecture with four main components working together:
- 👂 **Ear** - Voice recognition using Vosk
- 🧠 **Brain** - Command processing and AI coordination
- 🗣️ **Voice** - Text-to-speech responses
- 👁️ **Display** - Visual output with animated eyes

---

## ✨ Features

| Mode | Description |
|------|-------------|
| 🎨 **Love Mode** | Describe a scene and watch it come to life with your faces |
| 💬 **Compliment Mode** | Receive AI-generated compliments |
| 📸 **Memory Mode** | View previously generated images |
| 🎵 **Music Mode** | Listen to the robot sing |
| 😴 **Sleep Mode** | Put the robot to rest |

---

## 🏗️ Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│    Ear      │────▶│   Brain     │────▶│   Voice     │
│  (Vosk)     │     │  (Control)  │     │  (pyttsx3)  │
└─────────────┘     └──────┬──────┘     └─────────────┘
                           │
                           ▼
                   ┌─────────────┐
                   │   Display   │
                   │  (Pygame)   │
                   └─────────────┘
```

**Threading Model:**
- Each component runs in its own thread
- Communication via thread-safe queues
- Configuration managed with Hydra

---

## 🚀 Installation

### Prerequisites

- Raspberry Pi (or Linux machine)
- Python 3.11+
- Microphone for voice input
- Display for visual output

### 1. Install Miniconda

```bash
mkdir -p ~/miniconda3
wget https://repo.anaconda.com/miniconda/Miniconda3-latest-Linux-aarch64.sh -O ~/miniconda3/miniconda.sh
bash ~/miniconda3/miniconda.sh -b -u -p ~/miniconda3
rm ~/miniconda3/miniconda.sh
```

### 2. Install System Dependencies

```bash
sudo apt-get update
sudo apt-get install -y portaudio19-dev python-all-dev
```

### 3. Create Conda Environment

```bash
conda env create -f env.yml
conda activate ai4luv
```

Or install dependencies manually:

```bash
conda create -n ai4luv python=3.11
conda activate ai4luv
pip install -r requirements.txt
```

### 4. Set Up Replicate API

This project uses [Replicate](https://replicate.com) for AI image generation with [FLUX](https://replicate.com/black-forest-labs/flux-dev).

```bash
export REPLICATE_API_TOKEN="your_api_token_here"
```

### 5. Configure Base Faces

Place your face images in the `static/base_faces/` directory:
- `D1.jpg`, `D2.jpg` - Partner 1 faces
- `G1.jpg`, `G2.jpg` - Partner 2 faces

---

## 🎮 Usage

### Starting the Robot

```bash
python main.py
```

### Voice Commands

| Command | Action |
|---------|--------|
| *"Mr. Cuddles"* | Wake up the robot |
| *"Love mode"* | Enter image generation mode |
| *"Compliment mode"* | Get a compliment |
| *"Memory mode"* | View saved images |
| *"Music mode"* | Play music |
| *"Sleep mode"* | Put robot to sleep |
| *"That's it"* | Finish description (in love mode) |
| *"Reset"* | Reset current description |

### Example Interaction

1. Say **"Mr. Cuddles"** to wake up
2. Say **"Love mode"**
3. Describe your scene: *"We are on a beach at sunset"*
4. Say **"That's it"** to generate the image
5. Watch the magic happen! ✨

---

## ⚙️ Configuration

Configuration is managed via YAML files in the `config/` directory using [Hydra](https://hydra.cc/).

### Main Config Structure

```
config/
├── main.yaml           # Main configuration
├── brain/
│   └── base.yaml       # Brain settings (local/cloud faceswap)
├── ear/
│   └── base.yaml       # Voice recognition settings
├── voice/
│   └── base.yaml       # Text-to-speech settings
└── display/
    └── base.yaml       # Display settings
```

### Key Configuration Options

| File | Option | Description |
|------|--------|-------------|
| `brain/base.yaml` | `local_faceswap` | Use local or Replicate for face swap |
| `ear/base.yaml` | `vosk_path` | Path to Vosk speech model |

---

## 📁 Project Structure

```
AI4LUV/
├── main.py                 # Entry point
├── resources/
│   ├── brain.py            # Command processing logic
│   ├── ear.py              # Voice recognition
│   ├── voice.py            # Text-to-speech
│   ├── display.py          # Visual display
│   └── tools.py            # AI generation utilities
├── config/                 # Hydra configuration files
├── static/
│   ├── base_faces/         # Source faces for deepfake
│   ├── generated/          # AI-generated images
│   ├── eyes/               # Eye animation assets
│   └── to_display/         # Final output images
├── facefusion/             # Local faceswap module (optional)
└── vosk-model-small-en-us-0.15/  # Speech recognition model
```

---

## 🔧 Dependencies

### Core Libraries

| Package | Purpose |
|---------|---------|
| `vosk` | Offline speech recognition |
| `pyttsx3` | Text-to-speech |
| `pygame` | Display and animations |
| `opencv-python` | Image processing |
| `replicate` | AI model API client |
| `hydra-core` | Configuration management |
| `pillow` | Image manipulation |

---

## 🤝 Contributing

Contributions are welcome! Feel free to:

1. Fork the repository
2. Create a feature branch
3. Submit a pull request

---

## 📝 License

This project is for personal/educational use.

---

## 💡 Tips

- Ensure good lighting when using face detection
- Speak clearly for better voice recognition
- The robot responds to "Mr. Cuddles" (with some phonetic variations)
- Generated images are saved in `static/generated/`

---

<p align="center">
  Made with 💕 for love
</p>