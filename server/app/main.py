from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles
from PIL import UnidentifiedImageError

from .image_compare import compare_images
from .image_processing import create_change_visualization
from .note_generation import generate_observation_note
from .schemas import ChangeEvent, ChangedRegion, ImagePair, ObservationSession

app = FastAPI(title="deformable-observer API")
REPO_ROOT = Path(__file__).resolve().parents[2]
SESSIONS_DIR = REPO_ROOT / "data" / "sessions"
app.mount("/data", StaticFiles(directory=REPO_ROOT / "data"), name="data")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/compare", response_model=ObservationSession)
async def compare(
    previous_image: UploadFile = File(...),
    current_image: UploadFile = File(...),
) -> ObservationSession:
    previous_bytes = await previous_image.read()
    current_bytes = await current_image.read()

    if not previous_bytes or not current_bytes:
        raise HTTPException(status_code=400, detail="Both images are required.")

    session_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    session_dir = SESSIONS_DIR / session_id
    previous_path = session_dir / f"previous_image{image_suffix(previous_image)}"
    current_path = session_dir / f"current_image{image_suffix(current_image)}"
    visualization_path = session_dir / "change_visualization.jpg"
    session_dir.mkdir(parents=True, exist_ok=True)
    previous_path.write_bytes(previous_bytes)
    current_path.write_bytes(current_bytes)

    try:
        previous_size, current_size, view_alignment, changes = compare_images(
            previous_image=previous_bytes,
            current_image=current_bytes,
        )
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Uploaded files must be images.") from exc

    try:
        visualization = create_change_visualization(
            previous_image_path=previous_path,
            current_image_path=current_path,
            output_image_path=visualization_path,
            repo_root=REPO_ROOT,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Uploaded files must be readable images.") from exc

    changes.extend(region_change_events(visualization.regions))
    note = generate_observation_note(view_alignment=view_alignment, changes=changes)

    image_pair = ImagePair(
        previous_image_path=str(previous_path.relative_to(REPO_ROOT)),
        current_image_path=str(current_path.relative_to(REPO_ROOT)),
        previous_size=previous_size,
        current_size=current_size,
    )

    return ObservationSession(
        session_id=session_id,
        image_pair=image_pair,
        view_alignment=view_alignment,
        changes=changes,
        visualization=visualization,
        note=note,
        note_ja=note.text_ja,
    )


def region_change_events(regions: list[ChangedRegion]) -> list[ChangeEvent]:
    events = []

    for index, region in enumerate(regions[:3], start=1):
        events.append(
            ChangeEvent(
                part=f"changed_region_{index}",
                type="localized_appearance_change",
                amount_px=region.area_px,
                confidence=confidence_from_region_area(region.area_px),
                description_ja=(
                    f"変化領域 {index}: x={region.x}, y={region.y}, "
                    f"幅={region.width}px, 高さ={region.height}px, 面積={region.area_px:.1f}px。"
                ),
            )
        )

    return events


def confidence_from_region_area(area_px: float) -> str:
    if area_px < 500:
        return "low"

    if area_px < 5000:
        return "medium"

    return "high"


def image_suffix(upload: UploadFile) -> str:
    content_type_suffixes = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
    }

    if upload.content_type in content_type_suffixes:
        return content_type_suffixes[upload.content_type]

    suffix = Path(upload.filename or "").suffix.lower()
    if suffix in {".jpg", ".jpeg", ".png", ".webp"}:
        return ".jpg" if suffix == ".jpeg" else suffix

    return ".img"
