import { useEffect, useState } from "react";
import type { WorkerApiClient } from "@/core/api/workerClient";

interface PrivateGarmentImageProps {
  imagePath: string;
  alt: string;
  client: WorkerApiClient;
}

// @sdd BR-WARDROBE-03
export function PrivateGarmentImage({ imagePath, alt, client }: PrivateGarmentImageProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    void client.fetchBlob(imagePath).then((res) => {
      if (!active) return;
      if (!res.ok) {
        setFailed(true);
        return;
      }
      createdUrl = URL.createObjectURL(res.value);
      setObjectUrl(createdUrl);
    });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [client, imagePath]);

  return (
    <div className="aspect-square w-full bg-surface-garment rounded-md border border-border-subtle overflow-hidden flex items-center justify-center">
      {objectUrl ? (
        <img src={objectUrl} alt={alt} className="w-full h-full object-contain p-2" loading="lazy" />
      ) : (
        <span className="text-xs text-ink-disabled">
          {failed ? "Sin imagen" : "Cargando…"}
        </span>
      )}
    </div>
  );
}
