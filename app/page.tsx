"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const images = [
  "/images/photo1.jpg",
  "/images/photo2.jpg",
  "/images/photo3.jpg",
];

const tapDelay = 240;
const swipeThreshold = 50;
const minScale = 1;
const maxScale = 4;
const subscribeToMount = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

type Transform = {
  scale: number;
  x: number;
  y: number;
};

export default function Home() {
  const isMounted = useSyncExternalStore(
    subscribeToMount,
    getClientSnapshot,
    getServerSnapshot
  );
  const [index, setIndex] = useState<number | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [transform, setTransform] = useState<Transform>({
    scale: 1,
    x: 0,
    y: 0,
  });
  const transformRef = useRef(transform);
  const isZoomedRef = useRef(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef(0);
  const lastTouchEndRef = useRef(0);
  const touchRef = useRef({
    startX: 0,
    startY: 0,
    startDistance: 0,
    startScale: 1,
    startXOffset: 0,
    startYOffset: 0,
    moved: false,
    multiTouch: false,
  });

  const updateTransform = (nextTransform: Transform) => {
    transformRef.current = nextTransform;
    isZoomedRef.current = nextTransform.scale > 1.01;
    setTransform(nextTransform);
  };

  const resetTransform = () => {
    updateTransform({ scale: 1, x: 0, y: 0 });
  };

  const openImage = (nextIndex: number) => {
    if (!isMounted) return;

    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    resetTransform();
    setIndex(nextIndex);
    requestAnimationFrame(() => setIsViewerOpen(true));
  };

  const closeImage = () => {
    resetTransform();
    setIsViewerOpen(false);
    clearTapTimer();

    closeTimerRef.current = setTimeout(() => {
      setIndex(null);
      closeTimerRef.current = null;
    }, 200);
  };

  const showPrevious = () => {
    resetTransform();
    setIndex((prev) =>
      prev !== null ? (prev - 1 + images.length) % images.length : 0
    );
  };

  const showNext = () => {
    resetTransform();
    setIndex((prev) => (prev !== null ? (prev + 1) % images.length : 0));
  };

  const clearTapTimer = () => {
    if (tapTimerRef.current) {
      clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
    }
  };

  const getTouchDistance = (touches: React.TouchList) => {
    const first = touches[0];
    const second = touches[1];

    if (!first || !second) return 0;

    return Math.hypot(
      second.clientX - first.clientX,
      second.clientY - first.clientY
    );
  };

  const clampScale = (scale: number) =>
    Math.min(maxScale, Math.max(minScale, scale));

  const toggleZoom = () => {
    if (transformRef.current.scale > 1.01) {
      resetTransform();
      return;
    }

    updateTransform({ scale: 2, x: 0, y: 0 });
  };

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    clearTapTimer();

    if (event.touches.length > 1) {
      touchRef.current = {
        startX: 0,
        startY: 0,
        startDistance: getTouchDistance(event.touches),
        startScale: transformRef.current.scale,
        startXOffset: transformRef.current.x,
        startYOffset: transformRef.current.y,
        moved: false,
        multiTouch: true,
      };
      return;
    }

    touchRef.current = {
      startX: event.touches[0]?.clientX ?? 0,
      startY: event.touches[0]?.clientY ?? 0,
      startDistance: 0,
      startScale: transformRef.current.scale,
      startXOffset: transformRef.current.x,
      startYOffset: transformRef.current.y,
      moved: false,
      multiTouch: false,
    };
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length > 1) {
      touchRef.current.multiTouch = true;
      touchRef.current.moved = true;

      const distance = getTouchDistance(event.touches);
      if (!distance || !touchRef.current.startDistance) return;

      const nextScale = clampScale(
        touchRef.current.startScale *
          (distance / touchRef.current.startDistance)
      );

      updateTransform({
        scale: nextScale,
        x: nextScale === 1 ? 0 : transformRef.current.x,
        y: nextScale === 1 ? 0 : transformRef.current.y,
      });
      return;
    }

    const touch = event.touches[0];
    if (!touch) return;

    const deltaX = touch.clientX - touchRef.current.startX;
    const deltaY = touch.clientY - touchRef.current.startY;

    if (Math.abs(deltaX) > 8 || Math.abs(deltaY) > 8) {
      touchRef.current.moved = true;
    }

    if (transformRef.current.scale > 1.01) {
      updateTransform({
        scale: transformRef.current.scale,
        x: touchRef.current.startXOffset + deltaX,
        y: touchRef.current.startYOffset + deltaY,
      });
    }
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    lastTouchEndRef.current = event.timeStamp;

    if (!isViewerOpen || touchRef.current.multiTouch) return;

    const touch = event.changedTouches[0];
    if (!touch) return;

    const deltaX = touch.clientX - touchRef.current.startX;
    const deltaY = touch.clientY - touchRef.current.startY;
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);
    const isSwipe = absX > swipeThreshold && absX > absY * 1.3;

    if (isSwipe && !isZoomedRef.current) {
      clearTapTimer();
      if (deltaX < 0) showNext();
      else showPrevious();
      return;
    }

    if (touchRef.current.moved) return;

    const now = event.timeStamp;
    if (now - lastTapRef.current < 300) {
      clearTapTimer();
      lastTapRef.current = 0;
      toggleZoom();
      return;
    }

    lastTapRef.current = now;
    tapTimerRef.current = setTimeout(closeImage, tapDelay);
  };

  const handleViewerClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.timeStamp - lastTouchEndRef.current < 500) return;
    closeImage();
  };

  useEffect(() => {
    if (index === null) return;

    const scrollY = window.scrollY;
    const originalPosition = document.body.style.position;
    const originalTop = document.body.style.top;
    const originalWidth = document.body.style.width;
    const originalOverflow = document.body.style.overflow;

    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.position = originalPosition;
      document.body.style.top = originalTop;
      document.body.style.width = originalWidth;
      document.body.style.overflow = originalOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [index]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      clearTapTimer();
    };
  }, []);

  return (
    <main className="p-4">
      <div className="grid grid-cols-2 gap-2">
        {images.map((src, i) => (
          <button
            key={i}
            type="button"
            onClick={() => openImage(i)}
            className="block overflow-hidden rounded-lg bg-transparent p-0"
          >
            <img
              src={src}
              alt={`Gallery photo ${i + 1}`}
              className="block h-auto w-full"
            />
          </button>
        ))}
      </div>

      {isMounted && index !== null && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black transition-opacity duration-200 ease-out ${
            isViewerOpen ? "opacity-100" : "opacity-0"
          }`}
          onClick={handleViewerClick}
          onTouchStartCapture={handleTouchStart}
          onTouchMoveCapture={handleTouchMove}
          onTouchEndCapture={handleTouchEnd}
        >
          <div
            className={`h-full w-full bg-black transition-transform duration-200 ease-out ${
              isViewerOpen ? "scale-100" : "scale-95"
            }`}
          >
            <div className="flex h-full w-full items-center justify-center bg-black [touch-action:none]">
              <img
                src={images[index]}
                alt={`Gallery photo ${index + 1}`}
                className="block max-h-full max-w-full select-none object-contain transition-transform duration-100 ease-out"
                draggable={false}
                style={{
                  transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
                }}
              />
            </div>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              showPrevious();
            }}
            className="absolute left-4 hidden text-3xl text-white opacity-60 transition-opacity hover:opacity-100 md:block"
          >
            ‹
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              showNext();
            }}
            className="absolute right-4 hidden text-3xl text-white opacity-60 transition-opacity hover:opacity-100 md:block"
          >
            ›
          </button>
        </div>
      )}
    </main>
  );
}
