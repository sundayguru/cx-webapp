// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UnitLessonView } from './UnitLessonView';

afterEach(cleanup);

describe('Unit lesson media', () => {
  it('renders the video, narration, and written lesson in one view', () => {
    const onPlayback = vi.fn();
    render(
      <UnitLessonView
        title='How computers work'
        audioUrl='/example.mp3'
        videoUrl='/example.mp4'
        onPlayback={onPlayback}
      >
        <p>Written lesson</p>
      </UnitLessonView>,
    );
    const audio = screen.getByLabelText('Audio narration: How computers work');
    const video = screen.getByLabelText('Lesson video: How computers work');
    expect(audio.tagName).toBe('AUDIO');
    expect(video.tagName).toBe('VIDEO');
    expect(audio.hasAttribute('controls')).toBe(true);
    expect(video.hasAttribute('controls')).toBe(true);
    expect(screen.getByText('Written lesson')).toBeTruthy();
    fireEvent.play(audio);
    fireEvent.play(video);
    expect(onPlayback.mock.calls).toEqual([['listen'], ['watch']]);
  });

  it('retains the embedded YouTube player alongside narration', () => {
    render(
      <UnitLessonView
        title='A short lesson'
        audioUrl='/example.mp3'
        videoUrl='https://youtu.be/r420aEU0V5k'
      >
        <p>Read along</p>
      </UnitLessonView>,
    );
    expect(
      screen.getByTitle('Lesson video: A short lesson').getAttribute('src'),
    ).toContain('youtube.com/embed/r420aEU0V5k');
    expect(
      screen.getByLabelText('Audio narration: A short lesson'),
    ).toBeTruthy();
    expect(screen.getByText('Read along')).toBeTruthy();
  });

  it('shows the notes without empty player sections when there is no media', () => {
    const { container } = render(
      <UnitLessonView title='Draft lesson'>
        <p>There is only text for this unit.</p>
      </UnitLessonView>,
    );
    expect(container.querySelector('audio,video,iframe')).toBeNull();
    expect(screen.getByText('There is only text for this unit.')).toBeTruthy();
  });
});
