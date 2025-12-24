import Discovery from 'torrent-discovery';
import crypto from 'crypto';
import { EventEmitter } from 'events';
import { POPULAR_SEEDS } from './popular-seeds.js';
import { PUBLIC_TRACKERS } from './utils.js';

export class EnhancedDiscovery extends EventEmitter {
  constructor() {
    super();
    this.peerId = crypto.randomBytes(20).toString('hex');
    this.port = 6881 + Math.floor(Math.random() * 1000);
    this.discoveries = new Map();
    this.seenHashes = new Set();
    this.isRunning = false;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    
    console.log('[Discovery] Starting with', POPULAR_SEEDS.length, 'seeds...');
    console.log('[Discovery] Port:', this.port);
    
    // Create discovery for each popular torrent
    POPULAR_SEEDS.forEach(hash => {
      this._createDiscovery(hash);
    });

    // Emit popular seeds as infohashes to process
    setTimeout(() => {
      this.emit('ready');
      POPULAR_SEEDS.forEach(hash => {
        if (!this.seenHashes.has(hash)) {
          this.seenHashes.add(hash);
          this.emit('infohash', hash);
        }
      });
    }, 1000);

    // Periodically add more discoveries for found hashes
    setInterval(() => {
      if (!this.isRunning) return;
      // Generate some random nearby hashes
      const baseHash = POPULAR_SEEDS[Math.floor(Math.random() * POPULAR_SEEDS.length)];
      const variant = this._mutateHash(baseHash);
      if (!this.seenHashes.has(variant)) {
        this.seenHashes.add(variant);
        this.emit('infohash', variant);
      }
    }, 2000);
  }

  _createDiscovery(infoHash) {
    if (this.discoveries.has(infoHash)) return;

    try {
      const discovery = new Discovery({
        infoHash: infoHash,
        peerId: this.peerId,
        port: this.port,
        announce: PUBLIC_TRACKERS,
        dht: true,
        tracker: true,
        lsd: true
      });

      discovery.on('peer', (peer, source) => {
        // Found a peer, the torrent is active
        console.log(`[Peer] ${infoHash.substring(0, 12)}... from ${source}`);
      });

      discovery.on('warning', () => {});
      discovery.on('error', () => {});

      this.discoveries.set(infoHash, discovery);
    } catch (err) {
      // Silent fail
    }
  }

  _mutateHash(hash) {
    const buf = Buffer.from(hash, 'hex');
    const idx = Math.floor(Math.random() * 20);
    buf[idx] = Math.floor(Math.random() * 256);
    return buf.toString('hex');
  }

  stop() {
    this.isRunning = false;
    for (const [hash, discovery] of this.discoveries) {
      try {
        discovery.destroy();
      } catch (e) {}
    }
    this.discoveries.clear();
    console.log('[Discovery] Stopped');
  }
}
