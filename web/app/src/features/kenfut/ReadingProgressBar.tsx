'use client';

import { Box } from '@mui/material';
import { useEffect, useRef } from 'react';

interface ReadingProgressBarProps {
  /** 页面没有独立滚动容器时传入 "window" */
  scrollContainerId?: string;
}

export default function ReadingProgressBar({
  scrollContainerId = 'scroll-container',
}: ReadingProgressBarProps) {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    const element =
      scrollContainerId === 'window'
        ? null
        : document.getElementById(scrollContainerId);
    const scrollTarget = element || window;
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const scrollTop = element ? element.scrollTop : window.scrollY;
      const maxScroll = element
        ? element.scrollHeight - element.clientHeight
        : document.documentElement.scrollHeight - window.innerHeight;

      if (maxScroll <= 0 || scrollTop <= 0) {
        bar.style.opacity = '0';
        bar.style.transform = 'scaleX(0)';
        return;
      }

      const progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
      bar.style.opacity = '1';
      bar.style.transform = `scaleX(${progress})`;
    };

    const scheduleUpdate = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(update);
    };

    update();
    scrollTarget.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(scheduleUpdate);
      resizeObserver.observe(element || document.body);
      if (element?.firstElementChild) {
        resizeObserver.observe(element.firstElementChild);
      }
    }

    return () => {
      scrollTarget.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      resizeObserver?.disconnect();
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [scrollContainerId]);

  return (
    <Box
      ref={barRef}
      aria-hidden='true'
      sx={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: 3,
        // 略高于顶部导航栏的 zIndex(101)，低于弹窗遮罩层
        zIndex: 110,
        bgcolor: 'primary.main',
        pointerEvents: 'none',
        transformOrigin: 'left center',
        transform: 'scaleX(0)',
        opacity: 0,
        transition: 'opacity 150ms ease-out',
        willChange: 'transform, opacity',
      }}
    />
  );
}
