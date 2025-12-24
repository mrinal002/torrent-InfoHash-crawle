import torrentStream from 'torrent-stream';
import { generateMagnet, PUBLIC_TRACKERS } from './utils.js';

export class MetadataFetcher {
  constructor(options = {}) {
    this.timeout = options.timeout || 30000;
  }

  async fetchMetadata(infoHash, peers = []) {
    return new Promise((resolve, reject) => {
      const magnet = generateMagnet(infoHash);

      const engine = torrentStream(magnet, {
        trackers: PUBLIC_TRACKERS,
        dht: true
      });

      // Add discovered peers immediately to speed up metadata fetch
      if (peers && peers.length > 0) {
        peers.forEach(p => {
          const [host, port] = p.split(':');
          engine.connect(host, parseInt(port));
        });
      }

      const timer = setTimeout(() => {
        engine.destroy();
        reject(new Error('Timeout'));
      }, peers.length > 0 ? Math.min(this.timeout, 15000) : this.timeout);

      engine.on('ready', () => {
        clearTimeout(timer);

        const metadata = {
          infoHash: engine.infoHash,
          name: engine.torrent.name,
          size: engine.torrent.length,
          files: engine.files.map(f => ({
            name: f.name,
            path: f.path,
            length: f.length
          })),
          magnet: generateMagnet(engine.infoHash, engine.torrent.name)
        };

        engine.destroy();
        resolve(metadata);
      });

      engine.on('error', (err) => {
        clearTimeout(timer);
        engine.destroy();
        reject(err);
      });
    });
  }

  destroy() { }
}
