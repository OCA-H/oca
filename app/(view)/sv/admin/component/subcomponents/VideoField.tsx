'use client';

import React, { useRef, useState } from 'react';
import { adminContent } from '../../content';
import type { MediaKind } from '../../services';
import { AdminIcon } from './AdminIcon';

interface VideoFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Holds the chosen file until the section is saved; the address to show it by comes back. */
  onChoose: (file: File, kind?: MediaKind) => string;
  /** Told how long a newly chosen video runs, e.g. "2:14", so its length can be filled in. */
  onLength?: (length: string) => void;
  /** Given a cover picture taken from a newly chosen video (held like any chosen file, by onChoose's address). */
  onPoster?: (address: string) => void;
  describedBy?: string;
  invalid?: boolean;
}

/** 134.2 → "2:14"; an hour or more → "1:02:05". */
const formatLength = (seconds: number) => {
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};

/** How long a local video file runs, read from its metadata; null if the browser cannot tell. */
const readLength = (file: File) =>
  new Promise<string | null>((resolve) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = (length: string | null) => {
      URL.revokeObjectURL(url);
      resolve(length);
    };
    video.preload = 'metadata';
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) ? formatLength(video.duration) : null);
    video.onerror = () => done(null);
    video.src = url;
  });

/** Longest side of a cover picture taken from a video: plenty for a post card. */
const POSTER_EDGE = 1280;

/**
 * A still from a local video file, as a JPEG, to show as its cover until it is played; taken a
 * second in (or halfway through a shorter clip), so it is not a black first frame. Read from the
 * file itself, so nothing is downloaded. Null if the browser cannot decode the video.
 */
const readPoster = (file: File) =>
  new Promise<File | null>((resolve) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = (poster: File | null) => {
      URL.revokeObjectURL(url);
      resolve(poster);
    };
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    video.onloadedmetadata = () => {
      video.currentTime = Number.isFinite(video.duration) ? Math.min(1, video.duration / 2) : 0;
    };
    video.onseeked = () => {
      const scale = Math.min(1, POSTER_EDGE / Math.max(video.videoWidth, video.videoHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const context = canvas.getContext('2d');
      if (!context || !canvas.width || !canvas.height) return done(null);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => done(blob ? new File([blob], 'cover.jpg', { type: 'image/jpeg' }) : null),
        'image/jpeg',
        0.85
      );
    };
    video.onerror = () => done(null);
    video.src = url;
  });

/**
 * A preview of the video and an upload button. Videos can only be uploaded, not linked, so the
 * server can hold every one to its size limit. A chosen video is only previewed here; it is
 * uploaded when the section is saved.
 */
export const VideoField: React.FC<VideoFieldProps> = ({ id, value, onChange, onChoose, onLength, onPoster, describedBy, invalid }) => {
  const { video } = adminContent;
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!video.types.test(file.type)) return setMessage(video.badType);
    if (file.size > video.maxBytes) return setMessage(video.tooBig);

    setMessage(null);
    onChange(onChoose(file, 'video'));
    readLength(file).then((length) => length && onLength?.(length));
    // The cover is uploaded with the video when the section is saved, like any chosen picture.
    if (onPoster) readPoster(file).then((poster) => poster && onPoster(onChoose(poster, 'image')));
  };

  return (
    <div className={`ad-image${invalid ? ' is-invalid' : ''}`}>
      <div className="ad-image-preview">
        {value ? (
          <video key={value} src={value} controls preload="metadata" playsInline />
        ) : (
          <span className="ad-image-empty">
            <AdminIcon name="upload" />
            {video.none}
          </span>
        )}
      </div>
      <div className="ad-image-side">
        <button
          id={id}
          className="mp-photo-btn ad-image-btn"
          type="button"
          onClick={() => fileInput.current?.click()}
          aria-describedby={describedBy}
        >
          <AdminIcon name="upload" />
          {value ? video.replace : video.upload}
        </button>
        {value.startsWith('blob:') && <p className="mp-hint">{video.pending}</p>}
        <input ref={fileInput} type="file" accept={video.accept} hidden onChange={handleFile} />
        {message && (
          <p className="mp-hint mp-hint--bad" role="alert">
            {message}
          </p>
        )}
      </div>
    </div>
  );
};

export default VideoField;
