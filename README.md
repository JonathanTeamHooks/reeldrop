# 📹 ReelDrop

**Drop any social video into Slack**

ReelDrop automatically embeds Facebook Reels, Instagram Reels, and TikToks when you paste a link. No more broken previews or having to open external apps.

## Features

- 🔗 Auto-detects Facebook, Instagram, and TikTok video links
- 📥 Downloads and uploads videos to Slack for inline playback
- 💬 Posts in thread to keep channels clean
- ✅ Visual feedback with reactions (processing → done)
- 🧹 Automatic temp file cleanup

## Supported Platforms

| Platform | Supported URLs |
|----------|----------------|
| Facebook | Reels, Videos, Watch |
| Instagram | Reels, Posts with video |
| TikTok | All video URLs |

## Setup

### Prerequisites

- Node.js 18+
- yt-dlp (`brew install yt-dlp` on macOS)

### 1. Create Slack App

1. Go to [api.slack.com/apps](https://api.slack.com/apps)
2. Click "Create New App" → "From scratch"
3. Name it "ReelDrop" and select your workspace

### 2. Configure Slack App

**OAuth & Permissions** - Add these Bot Token Scopes:
- `channels:history` - Read messages in channels
- `chat:write` - Post messages
- `files:write` - Upload files
- `reactions:read` - Read reactions
- `reactions:write` - Add reactions

**Event Subscriptions** - Enable and subscribe to:
- `message.channels` - Messages in public channels
- `message.groups` - Messages in private channels
- `app_home_opened` - App Home tab

**Socket Mode** - Enable Socket Mode and generate an App-Level Token with `connections:write` scope

### 3. Install & Run

```bash
# Clone and install
git clone https://github.com/teamhooks/reeldrop.git
cd reeldrop
npm install

# Configure
cp .env.example .env
# Edit .env with your Slack credentials

# Run
npm start
```

### 4. Install to Workspace

1. Go to "Install App" in your Slack app settings
2. Click "Install to Workspace"
3. Authorize the permissions

## Usage

Just paste a Facebook, Instagram, or TikTok video link in any channel where ReelDrop is present. The bot will:

1. React with ⏳ to show it's processing
2. Download the video
3. Upload it to Slack in a thread
4. React with ✅ when done

## Environment Variables

| Variable | Description |
|----------|-------------|
| `SLACK_BOT_TOKEN` | Bot User OAuth Token (xoxb-...) |
| `SLACK_SIGNING_SECRET` | App Signing Secret |
| `SLACK_APP_TOKEN` | App-Level Token for Socket Mode (xapp-...) |
| `PORT` | Server port (default: 3000) |

## Limitations

- Private/restricted videos cannot be downloaded
- Very long videos may timeout
- Rate limited by Slack's file upload limits

## License

MIT - Built by [Team Hooks](https://teamhooks.com)
