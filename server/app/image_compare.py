from io import BytesIO

from PIL import Image, ImageChops, ImageStat

from .schemas import ChangeEvent, ImageSize, ViewAlignment


def compare_images(
    previous_image: bytes,
    current_image: bytes,
) -> tuple[ImageSize, ImageSize, ViewAlignment, list[ChangeEvent]]:
    previous = Image.open(BytesIO(previous_image)).convert("RGB")
    current = Image.open(BytesIO(current_image)).convert("RGB")

    previous_size = ImageSize(width=previous.width, height=previous.height)
    current_size = ImageSize(width=current.width, height=current.height)
    resized_current = current.resize(previous.size)

    diff = ImageChops.difference(previous, resized_current)
    mean_channels = ImageStat.Stat(diff).mean
    mean_abs_diff = sum(mean_channels) / len(mean_channels)
    normalized_diff = mean_abs_diff / 255
    alignment_confidence = max(0.0, min(1.0, 1.0 - normalized_diff))
    confidence = confidence_from_difference(mean_abs_diff)

    changes = [
        ChangeEvent(
            part="scene",
            type="appearance_change",
            amount_px=round(mean_abs_diff, 3),
            confidence=confidence,
            description_ja=f"画像全体の平均画素差は {mean_abs_diff:.1f}px です。",
        )
    ]

    if previous_size != current_size:
        changes.append(
            ChangeEvent(
                part="image_frame",
                type="size_change",
                direction="resized_for_comparison",
                amount_px=float(
                    abs(previous_size.width - current_size.width)
                    + abs(previous_size.height - current_size.height)
                ),
                confidence="high",
                description_ja="前回画像と今回画像のサイズが異なるため、比較前に同じサイズへリサイズしました。",
            )
        )

    view_alignment = ViewAlignment(
        method="resize_current_to_previous_then_mean_absolute_pixel_difference",
        confidence_score=round(alignment_confidence, 3),
        mean_abs_diff=round(mean_abs_diff, 3),
        normalized_diff=round(normalized_diff, 4),
        resized_to=previous_size,
    )
    return previous_size, current_size, view_alignment, changes


def confidence_from_difference(mean_abs_diff: float) -> str:
    if mean_abs_diff < 12:
        return "low"

    if mean_abs_diff < 36:
        return "medium"

    return "high"
