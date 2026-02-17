const { App } = require('@slack/bolt');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
require('dotenv').config();

// Initialize Slack app
const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  signingSecret: process.env.SLACK_SIGNING_SECRET,
  socketMode: true,
  appToken: process.env.SLACK_APP_TOKEN,
});

// Regex patterns for social media video URLs
const VIDEO_PATTERNS = {
  facebook: /https?:\/\/(www\.|m\.)?facebook\.com\/(watch\/?\?v=\d+|reel\/\d+|.*\/videos\/\d+|.*\/posts\/[^\/\s]+)/i,
  instagram: /https?:\/\/(www\.)?instagram\.com\/(reel|p)\/[A-Za-z0-9_-]+/i,
  tiktok: /https?:\/\/(www\.|vm\.)?tiktok\.com\/(@[^\/]+\/video\/\d+|[A-Za-z0-9]+)/i,
};

// Temp directory for downloads
const TEMP_DIR = path.join(__dirname, 'temp');
if (!fs.existsSync(TEMP_DIR)) {
  fs.mkdirSync(TEMP_DIR, { recursive: true });
}

// Extract video URL from message
function findVideoUrl(text) {
  for (const [platform, pattern] of Object.entries(VIDEO_PATTERNS)) {
    const match = text.match(pattern);
    if (match) {
      return { platform, url: match[0] };
    }
  }
  return null;
}

// Download video using yt-dlp
function downloadVideo(url) {
  return new Promise((resolve, reject) => {
    const outputPath = path.join(TEMP_DIR, `video_${Date.now()}.mp4`);
    const cmd = `yt-dlp -f "best[ext=mp4]/best" --no-playlist -o "${outputPath}" "${url}"`;
    
    console.log(`Downloading: ${url}`);
    
    exec(cmd, { timeout: 120000 }, (error, stdout, stderr) => {
      if (error) {
        console.error('Download error:', stderr);
        reject(new Error(`Download failed: ${stderr}`));
        return;
      }
      
      // Check if file exists
      if (fs.existsSync(outputPath)) {
        resolve(outputPath);
      } else {
        // Sometimes yt-dlp adds extension
        const files = fs.readdirSync(TEMP_DIR).filter(f => f.startsWith('video_'));
        if (files.length > 0) {
          resolve(path.join(TEMP_DIR, files[files.length - 1]));
        } else {
          reject(new Error('Downloaded file not found'));
        }
      }
    });
  });
}

// Clean up old temp files
function cleanupTempFiles() {
  const files = fs.readdirSync(TEMP_DIR);
  const now = Date.now();
  
  files.forEach(file => {
    const filePath = path.join(TEMP_DIR, file);
    const stats = fs.statSync(filePath);
    // Delete files older than 1 hour
    if (now - stats.mtimeMs > 3600000) {
      fs.unlinkSync(filePath);
      console.log(`Cleaned up: ${file}`);
    }
  });
}

// Run cleanup every 30 minutes
setInterval(cleanupTempFiles, 1800000);

// Listen for messages with video links
app.message(async ({ message, client, logger }) => {
  try {
    // Skip bot messages and edited messages
    if (message.subtype || message.bot_id) return;
    
    const videoInfo = findVideoUrl(message.text || '');
    if (!videoInfo) return;
    
    console.log(`Found ${videoInfo.platform} video in channel ${message.channel}`);
    
    // React to show we're processing
    await client.reactions.add({
      channel: message.channel,
      timestamp: message.ts,
      name: 'hourglass_flowing_sand',
    });
    
    try {
      // Download the video
      const videoPath = await downloadVideo(videoInfo.url);
      const fileSize = fs.statSync(videoPath).size;
      
      console.log(`Downloaded: ${videoPath} (${(fileSize / 1024 / 1024).toFixed(2)} MB)`);
      
      // Upload to Slack
      const result = await client.files.uploadV2({
        channel_id: message.channel,
        thread_ts: message.ts, // Reply in thread to keep channel clean
        file: fs.createReadStream(videoPath),
        filename: `${videoInfo.platform}_video.mp4`,
        initial_comment: `📹 *ReelDrop* embedded this ${videoInfo.platform} video`,
      });
      
      console.log(`Uploaded to Slack: ${result.file?.id}`);
      
      // Remove processing reaction, add success
      await client.reactions.remove({
        channel: message.channel,
        timestamp: message.ts,
        name: 'hourglass_flowing_sand',
      });
      await client.reactions.add({
        channel: message.channel,
        timestamp: message.ts,
        name: 'white_check_mark',
      });
      
      // Clean up downloaded file
      fs.unlinkSync(videoPath);
      
    } catch (downloadError) {
      console.error('Failed to process video:', downloadError);
      
      // Remove processing reaction, add error
      await client.reactions.remove({
        channel: message.channel,
        timestamp: message.ts,
        name: 'hourglass_flowing_sand',
      });
      await client.reactions.add({
        channel: message.channel,
        timestamp: message.ts,
        name: 'x',
      });
      
      // Post error in thread
      await client.chat.postMessage({
        channel: message.channel,
        thread_ts: message.ts,
        text: `❌ ReelDrop couldn't embed this video. The link might be private or the video was removed.`,
      });
    }
    
  } catch (error) {
    logger.error('Message handler error:', error);
  }
});

// Handle app home opened
app.event('app_home_opened', async ({ event, client }) => {
  try {
    await client.views.publish({
      user_id: event.user,
      view: {
        type: 'home',
        blocks: [
          {
            type: 'header',
            text: {
              type: 'plain_text',
              text: '📹 ReelDrop',
              emoji: true,
            },
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: '*Drop any social video into Slack*\n\nReelDrop automatically embeds Facebook Reels, Instagram Reels, and TikToks when you paste a link.',
            },
          },
          {
            type: 'divider',
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: '*How it works:*\n1. Paste a Facebook, Instagram, or TikTok video link\n2. ReelDrop detects the link and downloads the video\n3. Video is uploaded and plays inline in Slack\n\n*Supported platforms:*\n• Facebook Reels & Videos\n• Instagram Reels & Posts\n• TikTok Videos',
            },
          },
          {
            type: 'divider',
          },
          {
            type: 'context',
            elements: [
              {
                type: 'mrkdwn',
                text: 'Built by Team Hooks | <https://teamhooks.com|teamhooks.com>',
              },
            ],
          },
        ],
      },
    });
  } catch (error) {
    console.error('App home error:', error);
  }
});

// Start the app
(async () => {
  const port = process.env.PORT || 3000;
  await app.start(port);
  console.log(`⚡️ ReelDrop is running on port ${port}`);
})();
