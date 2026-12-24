// Implements: FR-UI-006 — xúc xắc 3D (CSS transform), 6 mặt là minh hoạ con vật; quay tới mặt đích khi lật.
import { AnimalArt } from "@/components/art/animals";
import { ANIMAL_LABELS, type Animal } from "@/modules/game/animals";

/** Mặt nào nằm ở hướng nào của khối, và góc quay khối để đưa mặt đó ra trước. */
const FACES: Record<Animal, { place: string; rx: number; ry: number }> = {
  nai: { place: "rotateY(0deg)", rx: 0, ry: 0 },
  bau: { place: "rotateY(90deg)", rx: 0, ry: -90 },
  ga: { place: "rotateY(180deg)", rx: 0, ry: -180 },
  ca: { place: "rotateY(-90deg)", rx: 0, ry: 90 },
  cua: { place: "rotateX(90deg)", rx: -90, ry: 0 },
  tom: { place: "rotateX(-90deg)", rx: 90, ry: 0 },
};

const ORDER: Animal[] = ["nai", "bau", "ga", "ca", "cua", "tom"];

export function Die({ face, tumbling, size = 56, index = 0 }: { face: Animal | null; tumbling: boolean; size?: number; index?: number }) {
  const target = face ? FACES[face] : { rx: -25, ry: 35 + index * 40 };
  // Nghiêng nhẹ để thấy khối 3D, khác nhau mỗi viên cho tự nhiên.
  const tilt = [
    [-12, 10],
    [-10, -8],
    [-12, 6],
  ][index % 3];
  return (
    <div className="die-scene" style={{ width: size, height: size }}>
      <div
        className={`die ${tumbling ? "tumbling" : ""}`}
        style={{ "--rx": `${target.rx + tilt[0]}deg`, "--ry": `${target.ry + tilt[1]}deg` } as React.CSSProperties}
        role="img"
        aria-label={face ? ANIMAL_LABELS[face] : "Xúc xắc"}
      >
        {ORDER.map((a) => (
          <div key={a} className="die-face" style={{ transform: `${FACES[a].place} translateZ(${size / 2}px)` }}>
            <AnimalArt animal={a} className="size-[82%]" />
          </div>
        ))}
      </div>
    </div>
  );
}
