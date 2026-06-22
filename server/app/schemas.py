from typing import Literal

from pydantic import BaseModel, Field

ConfidenceLevel = Literal["low", "medium", "high"]


class ImageSize(BaseModel):
    width: int
    height: int


class ImagePair(BaseModel):
    previous_image_path: str
    current_image_path: str
    previous_size: ImageSize
    current_size: ImageSize


class ViewAlignment(BaseModel):
    method: str
    confidence_score: float = Field(ge=0, le=1)
    mean_abs_diff: float = Field(ge=0)
    normalized_diff: float = Field(ge=0, le=1)
    resized_to: ImageSize


class ChangeEvent(BaseModel):
    part: str
    type: str
    direction: str | None = None
    amount_px: float | None = Field(default=None, ge=0)
    confidence: ConfidenceLevel
    description_ja: str


class ChangedRegion(BaseModel):
    x: int = Field(ge=0)
    y: int = Field(ge=0)
    width: int = Field(gt=0)
    height: int = Field(gt=0)
    area_px: float = Field(ge=0)


class ChangeVisualization(BaseModel):
    image_path: str
    image_url: str
    regions: list[ChangedRegion]


class ObservationNote(BaseModel):
    language: Literal["ja"] = "ja"
    text_ja: str
    source: str = "template"


class ObservationSession(BaseModel):
    session_id: str
    observed_target_type: str = "deformable_object"
    image_pair: ImagePair
    view_alignment: ViewAlignment
    changes: list[ChangeEvent]
    visualization: ChangeVisualization | None = None
    note: ObservationNote
    note_ja: str
