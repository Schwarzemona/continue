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

// src 変更で state をリセットするため key を付けて内部コンポーネントを再マウントする
// （render 中の localStorage 読み取りと state 調整を不要にする React 公式パターン）
const SafeImg: React.FC<SafeImg> = (props) => (
  <SafeImgInner key={props.src} {...props} />
);

const SafeImgInner: React.FC<SafeImg> = ({
  src,
  height,
  width,
  className,
  fallback,
}) => {
  const [hasError, setHasError] = useState(false);

  // キャッシュ値は state 初期化子でのみ読む（render 中の読み取りを避ける）
  const [cachedSrc, setCachedSrc] = useState<string | null>(() =>
    localStorage.getItem(src),
  );

  // キャッシュ未登録の画像のみ非同期で fetch する（非同期コールバック内の setState は許容）
  useEffect(() => {
    const cached = localStorage.getItem(src);
    if (cached !== null && cached !== "") {
      return;
    }
    const controller = new AbortController();
    fetch(src, { signal: controller.signal })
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
    return () => {
      controller.abort();
    };
  }, [src]);

  const handleError = () => {
    setHasError(true);
    setCachedSrc(null);
  };

  return (
    <>
      {!hasError ? (
        <img
          src={cachedSrc !== null && cachedSrc !== "" ? cachedSrc : src}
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
