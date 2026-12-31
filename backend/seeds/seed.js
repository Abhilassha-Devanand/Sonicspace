/**
 * Development & testing seed script for MongoDB Atlas (database: sonicspace).
 * Uses royalty-free / Creative Commons audio tracks (SoundHelix sample library)
 * so HTML5 streaming, seeking, and room sync work out of the box without copyright risk.
 *
 * Usage: npm --prefix backend run seed
 */
import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/db.js';
import Artist from '../models/Artist.js';
import Album from '../models/Album.js';
import Song from '../models/Song.js';

dotenv.config();

const ARTISTS = [
  {
    name: 'Nova Pulse',
    slug: 'nova-pulse',
    bio: 'Electronic producer blending atmospheric synthwave with crisp club percussion.',
    imageUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
    genres: ['electronic', 'synthwave'],
    monthlyListeners: 148200,
    verified: true,
  },
  {
    name: 'Midnight Drift',
    slug: 'midnight-drift',
    bio: 'Warm analog lo-fi textures designed for late-night study sessions and shared rooms.',
    imageUrl: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=600&q=80',
    genres: ['lo-fi', 'chill'],
    monthlyListeners: 96400,
    verified: true,
  },
  {
    name: 'Aurora Echo',
    slug: 'aurora-echo',
    bio: 'Ambient soundscapes inspired by northern skies and minimalist piano motifs.',
    imageUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=600&q=80',
    genres: ['ambient', 'indie'],
    monthlyListeners: 72150,
    verified: true,
  },
  {
    name: 'Kinetix',
    slug: 'kinetix',
    bio: 'High-energy instrumental beats crafted for focus sprints and group listening parties.',
    imageUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=600&q=80',
    genres: ['house', 'electronic'],
    monthlyListeners: 121800,
    verified: false,
  },
];

const ALBUMS = [
  {
    title: 'Neon Horizon',
    slug: 'neon-horizon',
    artistSlug: 'nova-pulse',
    coverImageUrl: 'https://images.unsplash.com/photo-1614149162883-504ce4d13909?auto=format&fit=crop&w=600&q=80',
    releaseDate: new Date('2025-11-12'),
    genre: 'synthwave',
    type: 'album',
  },
  {
    title: 'After Hours Tape',
    slug: 'after-hours-tape',
    artistSlug: 'midnight-drift',
    coverImageUrl: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=600&q=80',
    releaseDate: new Date('2025-09-20'),
    genre: 'lo-fi',
    type: 'ep',
  },
  {
    title: 'Glass Frequencies',
    slug: 'glass-frequencies',
    artistSlug: 'aurora-echo',
    coverImageUrl: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=600&q=80',
    releaseDate: new Date('2026-01-08'),
    genre: 'ambient',
    type: 'album',
  },
  {
    title: 'Velocity Club',
    slug: 'velocity-club',
    artistSlug: 'kinetix',
    coverImageUrl: 'https://images.unsplash.com/photo-1571330735066-03aaa9429d89?auto=format&fit=crop&w=600&q=80',
    releaseDate: new Date('2026-02-14'),
    genre: 'house',
    type: 'ep',
  },
];

const SONGS = [
  {
    title: 'Orbital Drive',
    artistSlug: 'nova-pulse',
    albumSlug: 'neon-horizon',
    genre: 'synthwave',
    durationSec: 372,
    trackNumber: 1,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    playCount: 1842,
    likesCount: 312,
  },
  {
    title: 'Violet Skyline',
    artistSlug: 'nova-pulse',
    albumSlug: 'neon-horizon',
    genre: 'electronic',
    durationSec: 425,
    trackNumber: 2,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    playCount: 1420,
    likesCount: 245,
  },
  {
    title: 'Starlight Express',
    artistSlug: 'nova-pulse',
    albumSlug: 'neon-horizon',
    genre: 'synthwave',
    durationSec: 344,
    trackNumber: 3,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    playCount: 980,
    likesCount: 174,
  },
  {
    title: 'Rain on Studio Glass',
    artistSlug: 'midnight-drift',
    albumSlug: 'after-hours-tape',
    genre: 'lo-fi',
    durationSec: 302,
    trackNumber: 1,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
    playCount: 1655,
    likesCount: 298,
  },
  {
    title: 'Cassette Memories',
    artistSlug: 'midnight-drift',
    albumSlug: 'after-hours-tape',
    genre: 'chill',
    durationSec: 353,
    trackNumber: 2,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
    playCount: 1120,
    likesCount: 203,
  },
  {
    title: 'Nightline Coffee',
    artistSlug: 'midnight-drift',
    albumSlug: 'after-hours-tape',
    genre: 'lo-fi',
    durationSec: 279,
    trackNumber: 3,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
    playCount: 840,
    likesCount: 132,
  },
  {
    title: 'Polaris Drift',
    artistSlug: 'aurora-echo',
    albumSlug: 'glass-frequencies',
    genre: 'ambient',
    durationSec: 420,
    trackNumber: 1,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3',
    playCount: 1310,
    likesCount: 276,
  },
  {
    title: 'Indigo Horizon',
    artistSlug: 'aurora-echo',
    albumSlug: 'glass-frequencies',
    genre: 'indie',
    durationSec: 325,
    trackNumber: 2,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3',
    playCount: 745,
    likesCount: 119,
  },
  {
    title: 'Subwave Signal',
    artistSlug: 'kinetix',
    albumSlug: 'velocity-club',
    genre: 'house',
    durationSec: 389,
    trackNumber: 1,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-9.mp3',
    playCount: 1589,
    likesCount: 287,
  },
  {
    title: 'Pulse Generator',
    artistSlug: 'kinetix',
    albumSlug: 'velocity-club',
    genre: 'electronic',
    durationSec: 527,
    trackNumber: 2,
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-10.mp3',
    playCount: 1211,
    likesCount: 190,
  },
];

async function runSeed() {
  await connectDB();
  console.log('[Seed] Seeding SonicSpace catalogue into MongoDB Atlas...');

  const artistMap = new Map();
  for (const data of ARTISTS) {
    const artist = await Artist.findOneAndUpdate(
      { slug: data.slug },
      { $set: data },
      { upsert: true, new: true }
    );
    artistMap.set(data.slug, artist);
  }

  const albumMap = new Map();
  for (const data of ALBUMS) {
    const artist = artistMap.get(data.artistSlug);
    const album = await Album.findOneAndUpdate(
      { slug: data.slug },
      {
        $set: {
          title: data.title,
          slug: data.slug,
          artist: artist._id,
          coverImageUrl: data.coverImageUrl,
          releaseDate: data.releaseDate,
          genre: data.genre,
          type: data.type,
        },
      },
      { upsert: true, new: true }
    );
    albumMap.set(data.slug, album);
  }

  for (const song of SONGS) {
    const artist = artistMap.get(song.artistSlug);
    const album = albumMap.get(song.albumSlug);
    await Song.findOneAndUpdate(
      { title: song.title, album: album._id },
      {
        $set: {
          title: song.title,
          artist: artist._id,
          album: album._id,
          genre: song.genre,
          durationSec: song.durationSec,
          coverImageUrl: album.coverImageUrl,
          audioUrl: song.audioUrl,
          releaseDate: album.releaseDate,
          trackNumber: song.trackNumber,
          license: 'Royalty-Free Sample (SoundHelix)',
        },
        $setOnInsert: {
          playCount: song.playCount,
          likesCount: song.likesCount,
        },
      },
      { upsert: true, new: true }
    );
  }

  // Update album totals
  for (const album of albumMap.values()) {
    const tracks = await Song.find({ album: album._id }).select('durationSec').lean();
    const totalDurationSec = tracks.reduce((sum, t) => sum + t.durationSec, 0);
    await Album.updateOne(
      { _id: album._id },
      { $set: { totalTracks: tracks.length, totalDurationSec } }
    );
  }

  console.log(
    `[Seed] Done! ${artistMap.size} artists, ${albumMap.size} albums, ${SONGS.length} songs ready in Atlas.`
  );
  await disconnectDB();
}

runSeed().catch((err) => {
  console.error('[Seed Failed]', err.message);
  process.exit(1);
});
