import { FileText, Play, Volume2 } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { getYouTubeEmbedUrl } from '~/utils/video';

type UnitLessonViewProps = {
  title: string;
  audioUrl?: string | null;
  videoUrl?: string | null;
  onPlayback?: (kind: 'listen' | 'watch') => void;
  children: ReactNode;
};

export function UnitLessonView({
  title,
  audioUrl,
  videoUrl,
  onPlayback,
  children,
}: UnitLessonViewProps) {
  const audio = useRef<HTMLAudioElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const embedUrl = videoUrl ? getYouTubeEmbedUrl(videoUrl) : null;

  return (
    <div className='space-y-5 md:space-y-6'>
      {videoUrl && (
        <section
          aria-labelledby='unit-video-heading'
          className='overflow-hidden rounded-[24px] border border-black/5 bg-white shadow-sm'
        >
          <h2
            id='unit-video-heading'
            className='flex items-center gap-2 px-4 py-3.5 text-sm font-semibold text-[#1a1a1a] sm:px-6'
          >
            <Play size={16} aria-hidden='true' className='text-[#5A5A40]' />
            Lesson video
          </h2>
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title={`Lesson video: ${title}`}
              className='block aspect-video w-full bg-black'
              loading='lazy'
              allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
              referrerPolicy='strict-origin-when-cross-origin'
              allowFullScreen
            />
          ) : (
            <video
              ref={video}
              src={videoUrl}
              aria-label={`Lesson video: ${title}`}
              controls
              playsInline
              preload='metadata'
              onPlay={() => {
                if (audio.current && !audio.current.paused)
                  audio.current.pause();
                onPlayback?.('watch');
              }}
              className='block aspect-video w-full bg-black object-contain'
            />
          )}
        </section>
      )}

      {audioUrl && (
        <section
          aria-labelledby='unit-audio-heading'
          className='rounded-[24px] border border-black/5 bg-[#faf9f4] p-4 sm:p-6'
        >
          <h2
            id='unit-audio-heading'
            className='mb-3 flex items-center gap-2 text-sm font-semibold text-[#1a1a1a]'
          >
            <Volume2 size={16} aria-hidden='true' className='text-[#5A5A40]' />
            Audio narration
          </h2>
          <audio
            ref={audio}
            src={audioUrl}
            aria-label={`Audio narration: ${title}`}
            controls
            preload='none'
            onPlay={() => {
              if (video.current && !video.current.paused) video.current.pause();
              onPlayback?.('listen');
            }}
            className='block w-full'
          />
        </section>
      )}

      <article
        aria-labelledby='unit-notes-heading'
        className='rounded-[24px] border border-black/5 bg-white p-4 shadow-sm sm:p-8'
      >
        {(videoUrl || audioUrl) && (
          <h2
            id='unit-notes-heading'
            className='mb-4 flex items-center gap-2 text-sm font-semibold text-[#1a1a1a]'
          >
            <FileText size={16} aria-hidden='true' className='text-[#5A5A40]' />
            Lesson notes
          </h2>
        )}
        {!(videoUrl || audioUrl) && (
          <h2 id='unit-notes-heading' className='sr-only'>
            Lesson notes
          </h2>
        )}
        <div className='lesson-markdown'>{children}</div>
      </article>
    </div>
  );
}
