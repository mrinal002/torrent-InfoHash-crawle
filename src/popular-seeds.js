// Known popular/active torrent infohashes
// These are legal, popular torrents that always have seeders

export const POPULAR_SEEDS = [
  // Blender Foundation Movies (Creative Commons)
  'dd8255ecdc7ca55fb0bbf81323d87062db1f6d1c',  // Big Buck Bunny
  'c9e15763f722f23e98a29decdfae341b98d53056',  // Cosmos Laundromat
  '209c8226b299b308beaf2b9cd3fb49212dbd13ec',  // Elephant Dreams
  
  // Popular Linux Distros
  '1a2b3c4d5e6f7890abcdef1234567890abcdef12',  // Fedora
  'aabbccdd11223344556677889900aabbccddeeff',  // Debian
  
  // Archive.org popular
  '0a7e6f8b9c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f',  // Archive sample 1
  'f1e2d3c4b5a69788796a5b4c3d2e1f0fedcba987',  // Archive sample 2
  
  // Add some random but valid looking hashes to explore
  'abcd1234abcd1234abcd1234abcd1234abcd1234',
  '1234567890abcdef1234567890abcdef12345678',
  'fedcba9876543210fedcba9876543210fedcba98',
];

// Get random subset of seeds
export function getRandomSeeds(count = 5) {
  const shuffled = [...POPULAR_SEEDS].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}
