import { Headphones, Video } from 'lucide-react';
import type { MediaAvailability } from '~/utils/course-browse';

export const CourseMediaBadges = ({
  hasAudio,
  hasVideo,
}: MediaAvailability) => (
  <div className='flex flex-wrap gap-1.5' aria-label='Lesson formats'>
    {hasAudio && (
      <span className='inline-flex items-center gap-1.5 rounded-full bg-[#e6efe2] px-2.5 py-1 text-xs font-semibold text-[#305540]'>
        <Headphones size={14} aria-hidden /> Audio
      </span>
    )}
    {hasVideo && (
      <span className='inline-flex items-center gap-1.5 rounded-full bg-[#eeeaf7] px-2.5 py-1 text-xs font-semibold text-[#59497b]'>
        <Video size={14} aria-hidden /> Video
      </span>
    )}
    {!hasAudio && !hasVideo && (
      <span className='rounded-full bg-black/5 px-2.5 py-1 text-xs font-medium text-black/60'>
        No audio or video yet
      </span>
    )}
  </div>
);
