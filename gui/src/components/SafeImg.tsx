// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type React from "react";
import { useEffect, useState } from "react";

interface SafeImg {
  src: string;
  height?: string;
  width?: string;
  className?: string;
  fallback: React.ReactNode;
}

const SafeImg: React.FC<SafeImg> = ({
  src,
  height,
  width,
  className,
  fallback,
}) => {
  const [hasError, setHasError] = useState(false);

  // キャッシュ値は初期化子と render 中の調整で同期する（effect 内の同期 setState を避ける）
  const [cachedSrc, setCachedSrc] = useState<string | null>(() =>
    localStorage.getItem(src),
  );
  const [prevSrc, setPrevSrc] = useState(src);
  if (src !== prevSrc) {
    // React 公式の「props 変更時に render 中に state を調整する」パターン
    setPrevSrc(src);
    setCachedSrc(localStorage.getItem(src));
  }

  // キャッシュ未登録の画像のみ非同期で fetch する（非同期コールバック内の setState は許容）
  useEffect(() => {
    if (localStorage.getItem(src)) {
      return;
    }
    fetch(src)
      .then((response) => response.blob())
      .then((blob) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          localStorage.setItem(src, reader.result as string);
          setCachedSrc(reader.result as string);
        };
        reader.readAsDataURL(blob);
      })
      .catch((_error) => {
        // console.error("Error fetching image:", error);
      });
  }, [src]);

  const handleError = () => {
    setHasError(true);
    setCachedSrc(null);
  };

  return (
    <>
      {!hasError ? (
        <img
          src={cachedSrc || src}
          height={height}
          width={width}
          className={className}
          onError={handleError}
        />
      ) : (
        fallback
      )}
    </>
  );
};

export default SafeImg;
