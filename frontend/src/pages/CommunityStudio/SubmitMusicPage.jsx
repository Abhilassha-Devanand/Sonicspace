import { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  UploadCloud,
  Music,
  Image as ImageIcon,
  ShieldAlert,
  ArrowLeft,
  Loader2,
  XCircle,
} from 'lucide-react';
import { communityService } from '../../services/domain.services.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { getErrorMessage } from '../../utils/errors.js';
import { formatDuration } from '../../utils/formatTime.js';

const GENRES = [
  'electronic',
  'synthwave',
  'lo-fi',
  'hip-hop',
  'indie',
  'pop',
  'rock',
  'ambient',
  'house',
  'jazz',
  'classical',
  'r&b',
  'chill',
  'acoustic',
];

const LICENSE_OPTIONS = [
  { value: 'original_copyright', label: 'I am the original creator & copyright holder' },
  { value: 'cc_by_4', label: 'Creative Commons Attribution 4.0 (CC BY 4.0)' },
  { value: 'cc_by_nc_4', label: 'Creative Commons Non-Commercial 4.0 (CC BY-NC 4.0)' },
  { value: 'royalty_free_licensed', label: 'Licensed royalty-free with redistribution rights' },
  { value: 'other_permission', label: 'Written permission from rights holder' },
];

export default function SubmitMusicPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const abortRef = useRef(null);

  const [form, setForm] = useState({
    songTitle: '',
    artistName: user?.displayName || '',
    albumName: '',
    genre: 'electronic',
    releaseDate: '',
    description: '',
    artistBio: user?.bio || '',
    licenseType: 'original_copyright',
    rightsHolder: user?.displayName || '',
    attribution: '',
    confirmedOriginalOrLicensed: false,
  });

  const [audioFile, setAudioFile] = useState(null);
  const [artworkFile, setArtworkFile] = useState(null);
  const [artworkPreview, setArtworkPreview] = useState('');
  const [durationSec, setDurationSec] = useState(0);
  const [storageInfo, setStorageInfo] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    communityService.getStorageStatus().then(setStorageInfo).catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      if (artworkPreview) URL.revokeObjectURL(artworkPreview);
    };
  }, [artworkPreview]);

  const handleAudioChange = (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['mp3', 'wav', 'flac'].includes(ext)) {
      setError('Unsupported audio format. Please select an MP3, WAV, or FLAC file.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('Audio file exceeds the 25 MB upload limit.');
      return;
    }

    setAudioFile(file);

    // Detect track duration client-side using HTML5 Audio metadata
    const tempUrl = URL.createObjectURL(file);
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.src = tempUrl;
    probe.onloadedmetadata = () => {
      const secs = Math.round(probe.duration || 0);
      setDurationSec(secs);
      URL.revokeObjectURL(tempUrl);
    };
    probe.onerror = () => {
      setDurationSec(0);
      URL.revokeObjectURL(tempUrl);
    };
  };

  const handleArtworkChange = (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
      setError('Unsupported artwork format. Please select a JPG, JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Cover artwork exceeds the 5 MB upload limit.');
      return;
    }

    if (artworkPreview) URL.revokeObjectURL(artworkPreview);
    setArtworkFile(file);
    setArtworkPreview(URL.createObjectURL(file));
  };

  const handleCancelUpload = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setUploading(false);
    setProgress(0);
    setError('Upload cancelled.');
  };

  const submitForm = async (action) => {
    setError('');
    if (!form.songTitle.trim() || !form.artistName.trim()) {
      setError('Song title and artist name are required.');
      return;
    }
    if (action === 'submit') {
      if (!audioFile) {
        setError('Please upload an MP3, WAV, or FLAC audio file.');
        return;
      }
      if (!artworkFile) {
        setError('Please upload cover artwork (JPG, JPEG, PNG, or WebP).');
        return;
      }
      if (durationSec > 0 && (durationSec < 10 || durationSec > 900)) {
        setError('Audio duration must be between 10 seconds and 15 minutes.');
        return;
      }
      if (!form.confirmedOriginalOrLicensed) {
        setError('Please confirm that you own or hold valid distribution rights for this track.');
        return;
      }
    }

    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
    fd.append('duration', String(durationSec));
    fd.append('action', action);
    if (audioFile) fd.append('audio', audioFile);
    if (artworkFile) fd.append('artwork', artworkFile);

    const controller = new AbortController();
    abortRef.current = controller;
    setUploading(true);
    setProgress(0);

    try {
      const submission = await communityService.createSubmission(fd, {
        signal: controller.signal,
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        },
      });
      navigate(`/studio/submissions/${submission._id}`);
    } catch (err) {
      if (err?.code === 'ERR_CANCELED') {
        return;
      }
      setError(getErrorMessage(err, 'Upload failed. Please check your files and try again.'));
    } finally {
      abortRef.current = null;
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-10">
      <div>
        <Link
          to="/studio"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Community Studio
        </Link>
        <h1 className="mt-3 font-display text-3xl font-bold text-white">Submit Music</h1>
        <p className="mt-1 text-sm text-slate-400">
          Files are validated and streamed securely to cloud storage. Administrators review every
          track before it enters the public SonicSpace catalogue.
        </p>
      </div>

      {storageInfo && !storageInfo.configured && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          Cloud storage (<code className="font-mono">{storageInfo.provider}</code>) credentials are
          not configured in <code className="font-mono">backend/.env</code>. You can still save
          metadata drafts, or add Cloudinary credentials to upload audio and artwork files.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitForm('submit');
        }}
        className="glass-panel space-y-6 rounded-3xl p-6 sm:p-8"
      >
        {/* Metadata */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-300">Song Title *</label>
            <input
              type="text"
              required
              value={form.songTitle}
              onChange={(e) => setForm((p) => ({ ...p, songTitle: e.target.value }))}
              placeholder="e.g., Starlight Odyssey"
              className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300">Artist Name *</label>
            <input
              type="text"
              required
              value={form.artistName}
              onChange={(e) => setForm((p) => ({ ...p, artistName: e.target.value }))}
              placeholder="Your stage or band name"
              className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300">Album Name (optional)</label>
            <input
              type="text"
              value={form.albumName}
              onChange={(e) => setForm((p) => ({ ...p, albumName: e.target.value }))}
              placeholder="Leave blank to publish as a single"
              className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300">Genre *</label>
            <select
              value={form.genre}
              onChange={(e) => setForm((p) => ({ ...p, genre: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm capitalize text-white outline-none focus:border-violet-400/60"
            >
              {GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300">Release Date (optional)</label>
            <input
              type="date"
              value={form.releaseDate}
              onChange={(e) => setForm((p) => ({ ...p, releaseDate: e.target.value }))}
              className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300">Rights Holder</label>
            <input
              type="text"
              value={form.rightsHolder}
              onChange={(e) => setForm((p) => ({ ...p, rightsHolder: e.target.value }))}
              placeholder="Creator or label name"
              className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300">Song Description</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Share the story behind this track, production notes, or credits…"
            className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300">
            Artist Profile Bio (shown on your Community Artist page)
          </label>
          <textarea
            rows={2}
            value={form.artistBio}
            onChange={(e) => setForm((p) => ({ ...p, artistBio: e.target.value }))}
            placeholder="Tell listeners about your musical style…"
            className="mt-1.5 w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-400/60"
          />
        </div>

        {/* Media Uploads */}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-violet-400/25 bg-elevated/50 p-5 text-center transition hover:border-violet-400/55">
            <Music className="h-7 w-7 text-violet-300" />
            <p className="mt-2 text-xs font-semibold text-white">
              {audioFile ? audioFile.name : 'Upload Audio File *'}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              {audioFile
                ? `${(audioFile.size / (1024 * 1024)).toFixed(2)} MB${durationSec ? ` · ${formatDuration(durationSec)}` : ''}`
                : 'MP3, WAV, or FLAC (max 25 MB)'}
            </p>
            <input
              type="file"
              accept=".mp3,.wav,.flac,audio/mpeg,audio/wav,audio/flac"
              onChange={handleAudioChange}
              className="hidden"
            />
          </label>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-violet-400/25 bg-elevated/50 p-5 text-center transition hover:border-violet-400/55">
            {artworkPreview ? (
              <img
                src={artworkPreview}
                alt="Cover preview"
                className="h-20 w-20 rounded-xl object-cover ring-1 ring-violet-400/30"
              />
            ) : (
              <ImageIcon className="h-7 w-7 text-fuchsia-300" />
            )}
            <p className="mt-2 text-xs font-semibold text-white">
              {artworkFile ? artworkFile.name : 'Upload Cover Artwork *'}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              JPG, JPEG, PNG, or WebP (max 5 MB)
            </p>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={handleArtworkChange}
              className="hidden"
            />
          </label>
        </div>

        {/* Licensing & Copyright Declaration */}
        <div className="space-y-4 rounded-2xl border border-violet-400/20 bg-void/50 p-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div>
              <h3 className="text-xs font-semibold text-white">Copyright &amp; Licensing Declaration</h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                Do not upload copyrighted commercial recordings without explicit authorization.
                Confirming this declaration does not replace moderation review or constitute legal proof of ownership.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-300">License Type</label>
              <select
                value={form.licenseType}
                onChange={(e) => setForm((p) => ({ ...p, licenseType: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-border bg-elevated px-3 py-2 text-xs text-white outline-none"
              >
                {LICENSE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-300">
                Attribution Text (optional)
              </label>
              <input
                type="text"
                value={form.attribution}
                onChange={(e) => setForm((p) => ({ ...p, attribution: e.target.value }))}
                placeholder="Required credit text if CC-licensed"
                className="mt-1 w-full rounded-xl border border-border bg-elevated px-3 py-2 text-xs text-white outline-none"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={form.confirmedOriginalOrLicensed}
              onChange={(e) =>
                setForm((p) => ({ ...p, confirmedOriginalOrLicensed: e.target.checked }))
              }
              className="mt-0.5 accent-violet-500"
            />
            <span>
              I confirm that I created this recording or hold valid permission/licensing to
              distribute it on SonicSpace, and I agree to moderation review and takedown policies.
            </span>
          </label>
        </div>

        {/* Upload Progress */}
        {uploading && (
          <div className="space-y-2 rounded-2xl border border-violet-400/25 bg-violet-500/10 p-4">
            <div className="flex items-center justify-between text-xs text-violet-100">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Uploading to cloud storage…
              </span>
              <span className="font-mono">{progress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-sonic-gradient transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <button
              type="button"
              onClick={handleCancelUpload}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-300 hover:text-rose-200"
            >
              <XCircle className="h-3.5 w-3.5" /> Cancel Upload
            </button>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            disabled={uploading}
            onClick={() => submitForm('draft')}
            className="rounded-xl border border-border bg-white/5 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10 disabled:opacity-50"
          >
            Save as Draft
          </button>
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-sonic-gradient px-6 py-2.5 text-sm font-semibold text-white shadow-glow hover:brightness-110 disabled:opacity-50"
          >
            <UploadCloud className="h-4 w-4" />
            Submit for Review
          </button>
        </div>
      </form>
    </div>
  );
}
