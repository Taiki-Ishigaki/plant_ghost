from pathlib import Path

import cv2

from .schemas import ChangedRegion, ChangeVisualization


def create_change_visualization(
    previous_image_path: Path,
    current_image_path: Path,
    output_image_path: Path,
    repo_root: Path,
) -> ChangeVisualization:
    previous = cv2.imread(str(previous_image_path))
    current = cv2.imread(str(current_image_path))

    if previous is None or current is None:
        raise ValueError("Could not load images for visualization.")

    previous_height, previous_width = previous.shape[:2]
    if current.shape[:2] != previous.shape[:2]:
        current = cv2.resize(current, (previous_width, previous_height))

    previous_gray = cv2.cvtColor(previous, cv2.COLOR_BGR2GRAY)
    current_gray = cv2.cvtColor(current, cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(previous_gray, current_gray)
    blurred = cv2.GaussianBlur(diff, (7, 7), 0)

    otsu_threshold, _ = cv2.threshold(
        blurred,
        0,
        255,
        cv2.THRESH_BINARY + cv2.THRESH_OTSU,
    )
    _, thresholded = cv2.threshold(
        blurred,
        max(18, otsu_threshold),
        255,
        cv2.THRESH_BINARY,
    )

    contours, _ = cv2.findContours(thresholded, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    min_area = max(80, int(previous_width * previous_height * 0.001))
    regions = []

    for contour in contours:
        area = float(cv2.contourArea(contour))
        if area < min_area:
            continue

        x, y, width, height = cv2.boundingRect(contour)
        regions.append(
            ChangedRegion(
                x=x,
                y=y,
                width=width,
                height=height,
                area_px=round(area, 1),
            )
        )

    regions.sort(key=lambda region: region.area_px, reverse=True)
    regions = regions[:8]

    visualization = current.copy()
    overlay = visualization.copy()
    overlay[thresholded > 0] = (0, 180, 255)
    visualization = cv2.addWeighted(overlay, 0.35, visualization, 0.65, 0)

    for region in regions:
        start = (region.x, region.y)
        end = (region.x + region.width, region.y + region.height)
        cv2.rectangle(visualization, start, end, (0, 0, 255), 3)

    output_image_path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(output_image_path), visualization)

    relative_path = output_image_path.relative_to(repo_root)
    image_path = str(relative_path)
    return ChangeVisualization(
        image_path=image_path,
        image_url=f"/{image_path}",
        regions=regions,
    )
