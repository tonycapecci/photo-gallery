"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchContentRef,
} from "react-zoom-pan-pinch";

export type GalleryImage = {
  src: string;
  alt: string;
};

type GalleryProps = {
  images: GalleryImage[];
};

type ViewMode = "grid" | "cinematic";

const swipeThreshold = 50;
const minScale = 1;
const maxScale = 10;
const subscribeToMount = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export default function Gallery({ images }: GalleryProps) {
  const isMounted = useSyncExternalStore(
    subscribeToMount,
    getClientSnapshot,
    getServerSnapshot
  );
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [index, setIndex] = useState<number | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const imageCountRef = useRef(images.length);
  const zoomRef = useRef<ReactZoomPanPinchContentRef | null>(null);
  const isZoomedRef = useRef(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTouchEndRef = useRef(0);
  const touchRef = useRef({
    startX: 0,
    startY: 0,
    moved: false,
    multiTouch: false,
  });

  const resetTransform = () => {
    isZoomedRef.current = false;
    zoomRef.current?.resetTransform(0);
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

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    touchRef.current = {
      startX: event.touches[0]?.clientX ?? 0,
      startY: event.touches[0]?.clientY ?? 0,
      moved: false,
      multiTouch: event.touches.length > 1,
    };
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length > 1) {
      touchRef.current.multiTouch = true;
      return;
    }

    const touch = event.touches[0];
    if (!touch) return;

    const deltaX = touch.clientX - touchRef.current.startX;
    const deltaY = touch.clientY - touchRef.current.startY;

    if (Math.abs(deltaX) > 8 || Math.abs(deltaY) > 8) {
      touchRef.current.moved = true;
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
      if (deltaX < 0) showNext();
      else showPrevious();
      return;
    }

    if (touchRef.current.moved) return;
  };

  const handleViewerClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.timeStamp - lastTouchEndRef.current < 500) return;
    closeImage();
  };

  useEffect(() => {
    imageCountRef.current = images.length;
  }, [images.length]);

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
    if (index === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const resetKeyboardTransform = () => {
        isZoomedRef.current = false;
        zoomRef.current?.resetTransform(0);
      };

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        resetKeyboardTransform();
        setIndex((prev) =>
          prev !== null
            ? (prev - 1 + imageCountRef.current) % imageCountRef.current
            : 0
        );
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        resetKeyboardTransform();
        setIndex((prev) =>
          prev !== null ? (prev + 1) % imageCountRef.current : 0
        );
      }

      if (event.key === "Escape") {
        event.preventDefault();
        resetKeyboardTransform();
        setIsViewerOpen(false);

        closeTimerRef.current = setTimeout(() => {
          setIndex(null);
          closeTimerRef.current = null;
        }, 200);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [index]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  if (images.length === 0) {
    return <p className="p-4 text-sm text-foreground/70">No images found.</p>;
  }

  return (
    <>
      <div
        className="fixed left-0 right-0 top-0 z-40 flex justify-center px-4 py-2 sm:justify-end"
        style={{
          background: "rgb(0 0 0 / 0.18)",
          backdropFilter: "blur(10px)",
        }}
      >
        <div
          className="view-mode-toggle"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: 4,
            border: "1px solid color-mix(in oklab, var(--foreground) 10%, transparent)",
            borderRadius: 9999,
            background: "color-mix(in oklab, var(--foreground) 10%, transparent)",
            boxShadow: "0 1px 2px rgb(0 0 0 / 0.08)",
          }}
        >
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={`view-mode-toggle__button ${
              viewMode === "grid" ? "view-mode-toggle__button--active" : ""
            }`}
            style={{
              border: 0,
              borderRadius: 9999,
              padding: "8px 16px",
              background: viewMode === "grid" ? "var(--foreground)" : "transparent",
              color: viewMode === "grid" ? "var(--background)" : "color-mix(in oklab, var(--foreground) 55%, transparent)",
              font: "inherit",
              fontSize: "0.875rem",
              fontWeight: 500,
              lineHeight: "1.25rem",
              boxShadow: viewMode === "grid" ? "0 1px 3px rgb(0 0 0 / 0.16)" : "none",
            }}
          >
            Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode("cinematic")}
            className={`view-mode-toggle__button ${
              viewMode === "cinematic"
                ? "view-mode-toggle__button--active"
                : ""
            }`}
            style={{
              border: 0,
              borderRadius: 9999,
              padding: "8px 16px",
              background: viewMode === "cinematic" ? "var(--foreground)" : "transparent",
              color: viewMode === "cinematic" ? "var(--background)" : "color-mix(in oklab, var(--foreground) 55%, transparent)",
              font: "inherit",
              fontSize: "0.875rem",
              fontWeight: 500,
              lineHeight: "1.25rem",
              boxShadow: viewMode === "cinematic" ? "0 1px 3px rgb(0 0 0 / 0.16)" : "none",
            }}
          >
            Cinematic
          </button>
        </div>
      </div>

      <div className="px-4 pb-4 pt-16">
        <div
          className={
            viewMode === "grid"
              ? "grid grid-cols-2 gap-[2px] bg-black"
              : "grid grid-cols-2 gap-[5px] bg-black"
          }
          style={
            viewMode === "cinematic"
              ? {
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: 5,
                  background: "black",
                }
              : {
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: 2,
                  background: "black",
                }
          }
        >
          {images.map((image, i) => (
            <button
              key={image.src}
              type="button"
              onClick={() => openImage(i)}
              className={`block overflow-hidden bg-black p-[2px] ${
                viewMode === "grid"
                  ? "rounded-lg"
                  : "rounded-[4px] leading-none"
              }`}
              style={
                viewMode === "cinematic"
                  ? getCinematicLayoutStyle(i)
                  : {
                      background: "black",
                      padding: 2,
                      boxSizing: "border-box",
                    }
              }
            >
              <img
                src={image.src}
                alt={image.alt}
                className={
                  viewMode === "grid"
                    ? "block h-auto w-full"
                    : "block h-full w-full object-cover"
                }
                style={{
                  width: "100%",
                  display: "block",
                  ...(viewMode === "cinematic"
                    ? {
                        height: "100%",
                        objectFit: "cover",
                        borderRadius: 2,
                      }
                    : {
                        height: "auto",
                        borderRadius: 6,
                      }),
                }}
              />
            </button>
          ))}
        </div>
      </div>

      {isMounted && index !== null && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black transition-opacity duration-200 ease-out will-change-[opacity] ${
            isViewerOpen ? "opacity-100" : "opacity-0"
          }`}
          onClick={handleViewerClick}
          onTouchStartCapture={handleTouchStart}
          onTouchMoveCapture={handleTouchMove}
          onTouchEndCapture={handleTouchEnd}
        >
          <div
            className={`flex h-screen w-screen scale-100 items-center justify-center bg-black sm:transition-transform sm:duration-200 sm:ease-out sm:will-change-transform ${
              isViewerOpen ? "sm:scale-100" : "sm:scale-[0.98]"
            }`}
            onClick={(event) => event.stopPropagation()}
          >
            <TransformWrapper
              key={images[index].src}
              ref={zoomRef}
              minScale={minScale}
              maxScale={maxScale}
              centerOnInit
              centerZoomedOut
              limitToBounds
              doubleClick={{
                mode: "toggle",
                step: 2,
                animationTime: 180,
              }}
              wheel={{ disabled: true }}
              panning={{ velocityDisabled: true }}
              pinch={{ step: 8 }}
              onInit={() => {
                isZoomedRef.current = false;
              }}
              onTransform={(_, state) => {
                isZoomedRef.current = state.scale > 1.01;
              }}
            >
              <TransformComponent
                wrapperClass="!flex !h-screen !w-screen !items-center !justify-center !bg-black"
                contentClass="!flex !h-screen !w-screen !items-center !justify-center !bg-black"
                wrapperStyle={{
                  width: "100vw",
                  height: "100vh",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "black",
                }}
                contentStyle={{
                  width: "100vw",
                  height: "100vh",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "black",
                }}
              >
                <img
                  src={images[index].src}
                  alt={images[index].alt}
                  className="block select-none object-contain"
                  draggable={false}
                  style={{
                    maxWidth: "100vw",
                    maxHeight: "100vh",
                  }}
                />
              </TransformComponent>
            </TransformWrapper>
          </div>

          <button
            type="button"
            aria-label="Close gallery viewer"
            onClick={(e) => {
              e.stopPropagation();
              closeImage();
            }}
            className={`fixed right-4 top-4 z-[80] flex h-14 w-14 items-center justify-center rounded-full bg-black/75 text-4xl font-medium leading-none text-white shadow-2xl ring-1 ring-white/25 backdrop-blur-sm transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100 md:right-6 md:top-6 ${
              isViewerOpen ? "opacity-80" : "opacity-0"
            }`}
            style={{
              position: "fixed",
              top: "max(1rem, env(safe-area-inset-top))",
              right: "max(1rem, env(safe-area-inset-right))",
              zIndex: 80,
              width: 56,
              height: 56,
              borderRadius: 9999,
              background: "rgb(0 0 0 / 0.75)",
              color: "white",
              border: "1px solid rgb(255 255 255 / 0.25)",
              boxShadow: "0 16px 40px rgb(0 0 0 / 0.35)",
              fontSize: "2.25rem",
              lineHeight: 1,
            }}
          >
            ×
          </button>

          <button
            type="button"
            aria-label="Show previous image"
            onClick={(e) => {
              e.stopPropagation();
              showPrevious();
            }}
            className="fullscreen-viewer-arrow fixed left-4 top-1/2 z-[75] h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-4xl leading-none text-white shadow-xl ring-1 ring-white/20 hover:bg-black/75 focus-visible:bg-black/75"
            style={{
              position: "fixed",
              display: "flex",
              left: "1rem",
              top: "50%",
              transform: "translateY(-50%)",
              zIndex: 75,
              width: 48,
              height: 48,
              borderRadius: 9999,
              background: "rgb(0 0 0 / 0.6)",
              color: "white",
              border: "1px solid rgb(255 255 255 / 0.2)",
              boxShadow: "0 12px 32px rgb(0 0 0 / 0.3)",
              fontSize: "2.25rem",
              lineHeight: 1,
            }}
          >
            ‹
          </button>

          <button
            type="button"
            aria-label="Show next image"
            onClick={(e) => {
              e.stopPropagation();
              showNext();
            }}
            className="fullscreen-viewer-arrow fixed right-4 top-1/2 z-[75] h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-4xl leading-none text-white shadow-xl ring-1 ring-white/20 hover:bg-black/75 focus-visible:bg-black/75"
            style={{
              position: "fixed",
              display: "flex",
              right: "1rem",
              top: "50%",
              transform: "translateY(-50%)",
              zIndex: 75,
              width: 48,
              height: 48,
              borderRadius: 9999,
              background: "rgb(0 0 0 / 0.6)",
              color: "white",
              border: "1px solid rgb(255 255 255 / 0.2)",
              boxShadow: "0 12px 32px rgb(0 0 0 / 0.3)",
              fontSize: "2.25rem",
              lineHeight: 1,
            }}
          >
            ›
          </button>

          <style>
            {`
              @media (max-width: 639px) {
                .fullscreen-viewer-arrow {
                  display: none !important;
                }
              }
            `}
          </style>
        </div>
      )}
    </>
  );
}

function getCinematicLayoutStyle(index: number): CSSProperties {
  if (isCinematicPair(index)) {
    return {
      gridColumn: "span 1",
      height: "34vh",
      margin: 0,
      padding: 0,
      lineHeight: 0,
      background: "black",
      boxSizing: "border-box",
    };
  }

  if (isCinematicHero(index)) {
    return {
      gridColumn: "1 / -1",
      height: "58vh",
      margin: 0,
      padding: 0,
      lineHeight: 0,
      background: "black",
      boxSizing: "border-box",
    };
  }

  const heights = [
    "42vh",
    "48vh",
    "38vh",
  ];

  return {
    gridColumn: "1 / -1",
    height: heights[index % heights.length],
    margin: 0,
    padding: 0,
    lineHeight: 0,
    background: "black",
    boxSizing: "border-box",
  };
}

function isCinematicHero(index: number) {
  return index % 6 === 0;
}

function isCinematicPair(index: number) {
  const position = index % 6;

  return position === 2 || position === 3;
}
