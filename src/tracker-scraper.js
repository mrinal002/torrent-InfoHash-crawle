import TrackerClient from 'bittorrent-tracker';
import { PUBLIC_TRACKERS } from './utils.js';

export class TrackerScraper {
  constructor(options = {}) {
    this.timeout = options.timeout || 15000;
    this.peerId = Buffer.from('-WC0001-' + Math.random().toString(36).substring(2, 14));
    this.port = 6881;
  }

  async scrapeTrackers(infoHash) {
    const infoHashBuffer = Buffer.from(infoHash, 'hex');
    const results = {
      seeders: 0,
      leechers: 0,
      downloads: 0,
      trackers: []
    };

    const scrapePromises = PUBLIC_TRACKERS.map(async (tracker) => {
      try {
        const stats = await this._scrapeTracker(tracker, infoHashBuffer);
        if (stats) {
          results.seeders = Math.max(results.seeders, stats.complete || 0);
          results.leechers = Math.max(results.leechers, stats.incomplete || 0);
          results.downloads = Math.max(results.downloads, stats.downloaded || 0);
          results.trackers.push({
            url: tracker,
            seeders: stats.complete || 0,
            leechers: stats.incomplete || 0,
            downloads: stats.downloaded || 0
          });
        }
      } catch (err) {
        // Tracker failed, continue with others
      }
    });

    await Promise.allSettled(scrapePromises);
    return results;
  }

  _scrapeTracker(trackerUrl, infoHash) {
    return new Promise((resolve, reject) => {
      const client = new TrackerClient({
        infoHash: infoHash,
        peerId: this.peerId,
        announce: [trackerUrl],
        port: this.port
      });

      const timeout = setTimeout(() => {
        client.destroy();
        reject(new Error('Scrape timeout'));
      }, this.timeout);

      client.on('scrape', (data) => {
        clearTimeout(timeout);
        client.destroy();
        resolve(data);
      });

      client.on('error', (err) => {
        clearTimeout(timeout);
        client.destroy();
        reject(err);
      });

      client.scrape();
    });
  }

  destroy() {
    // Cleanup if needed
  }
}
